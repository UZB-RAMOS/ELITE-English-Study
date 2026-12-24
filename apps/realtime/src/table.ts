import { randomInt } from 'node:crypto';
import { deckQuestions, finishTable, isStaff, pickBattleQuestions, type Db } from '@voyage/db';
import { economyConfig, type ClientMessage, type TableView } from '@voyage/shared';
import { answerQuiz, leaveQuiz, nextQuiz, QUIZ_MAX, QUIZ_TIME, startQuiz, viewQuiz, type QuizQuestion, type QuizState } from '@voyage/shared/games/quiz';
import { Refusal, type Hub, type Person, type Timing } from './hub';

type Message = Extract<ClientMessage, { t: `table.${string}` }>;
interface Seat {
  person: Person;
  left: boolean;
  grace?: NodeJS.Timeout;
}
interface Table {
  code: string;
  host: Person;
  seats: Map<string, Seat>;
  questions: QuizQuestion[];
  state: QuizState | null;
  endsAt: number | null;
  winners: string[] | null;
  timer?: NodeJS.Timeout;
  closing?: NodeJS.Timeout;
  hostGrace?: NodeJS.Timeout;
}
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const QUIZ_QUESTIONS = 10;
/** A teacher may lose the connection for longer than a player before the quiz is closed. */
const HOST_PATIENCE = 5;

/** Live quiz rooms led by a teacher. Rules live in @voyage/shared; here are rooms, clocks and connections. */
export class Tables {
  private readonly byCode = new Map<string, Table>();
  private readonly tableOf = new Map<string, Table>();
  constructor(
    private readonly db: Db,
    private readonly hub: Hub,
    private readonly timing: Timing,
  ) {}

  close(): void {
    for (const table of this.byCode.values()) this.stopClocks(table);
  }
  connected(person: Person): void {
    const table = this.tableOf.get(person.id);
    if (!table) return;
    if (table.host.id === person.id) clearTimeout(table.hostGrace);
    const seat = table.seats.get(person.id);
    if (seat) {
      clearTimeout(seat.grace);
      seat.person = person;
    }
    this.show(table);
  }
  disconnected(userId: string): void {
    const table = this.tableOf.get(userId);
    if (!table) return;
    const seat = table.seats.get(userId);
    if (seat) seat.grace = setTimeout(() => this.leave(userId), this.timing.grace);
    else table.hostGrace = setTimeout(() => this.shut(table), this.timing.grace * HOST_PATIENCE);
    this.show(table);
  }

  async handle(person: Person, message: Message): Promise<void> {
    switch (message.t) {
      case 'table.create':
        return this.create(person, message);
      case 'table.join':
        return this.join(person, message.code);
      case 'table.start': {
        const table = this.mine(person.id);
        if (table.host.id !== person.id || table.state || !table.seats.size) throw new Refusal('INVALID_STATE');
        return this.advance(table, startQuiz([...table.seats.keys()], table.questions, Date.now()));
      }
      case 'table.act': {
        const table = this.mine(person.id);
        const next = table.state && this.act(table, table.state, person.id, message.action);
        // The page may have shown an old question: the fresh one goes out together with the refusal.
        if (!next) {
          this.show(table);
          throw new Refusal('INVALID_STATE');
        }
        return this.advance(table, next);
      }
      case 'table.leave':
        this.leave(person.id);
        this.hub.send(person.id, { t: 'table', table: null, closed: false });
    }
  }
  private act(table: Table, state: QuizState, userId: string, action: string): QuizState | null {
    if (userId === table.host.id) return action === 'next' ? nextQuiz(state, Date.now()) : null;
    return action === 'next' ? null : answerQuiz(state, userId, Number(action), Date.now());
  }
  private mine(userId: string): Table {
    const table = this.tableOf.get(userId);
    if (!table) throw new Refusal('NOT_FOUND');
    return table;
  }
  /** A finished quiz is left without a word; a running one must be left first. */
  private release(userId: string): void {
    const old = this.tableOf.get(userId);
    if (old && !old.winners) throw new Refusal('INVALID_STATE');
    if (old) this.leave(userId);
  }
  private async create(person: Person, { track, difficulty, deckId }: Extract<Message, { t: 'table.create' }>): Promise<void> {
    if (!isStaff(person.role)) throw new Refusal('NOT_ALLOWED');
    const questions = deckId ? await deckQuestions(this.db, deckId, QUIZ_QUESTIONS) : await pickBattleQuestions(this.db, track, difficulty, QUIZ_QUESTIONS);
    this.release(person.id);
    let code: string;
    do code = Array.from({ length: 5 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
    while (this.byCode.has(code));
    const table: Table = { code, host: person, seats: new Map(), questions, state: null, endsAt: null, winners: null };
    this.byCode.set(code, table);
    this.tableOf.set(person.id, table);
    this.show(table);
  }
  private join(person: Person, code: string): void {
    const table = this.byCode.get(code);
    if (!table) throw new Refusal('NOT_FOUND');
    if (this.tableOf.get(person.id) === table) return this.show(table);
    if (person.role !== 'STUDENT') throw new Refusal('NOT_ALLOWED');
    if (table.state) throw new Refusal('INVALID_STATE');
    if (table.seats.size >= QUIZ_MAX) throw new Refusal('FULL');
    this.release(person.id);
    table.seats.set(person.id, { person, left: false });
    this.tableOf.set(person.id, table);
    this.show(table);
  }

  private advance(table: Table, state: QuizState): void {
    const old = table.state;
    table.state = state;
    // An answer inside one question must not make the question longer.
    if (!old || old.phase !== state.phase || old.index !== state.index) {
      clearTimeout(table.timer);
      table.endsAt = state.phase === 'QUESTION' ? Date.now() + QUIZ_TIME : null;
      if (table.endsAt) table.timer = setTimeout(() => this.advance(table, nextQuiz(table.state!, Date.now())!), QUIZ_TIME);
    }
    if (state.phase === 'OVER') this.finish(table, state);
    this.show(table);
  }
  private finish(table: Table, { scores }: QuizState): void {
    const best = Math.max(0, ...Object.values(scores));
    const winners = best ? Object.keys(scores).filter((id) => scores[id] === best) : [];
    table.winners = winners;
    const players = [...table.seats.values()].filter((seat) => !seat.left).map((seat) => seat.person.id);
    finishTable(this.db, 'live-quiz', players, winners, economyConfig).catch((error: unknown) => console.error('Quiz result was not saved', error));
    table.closing = setTimeout(() => this.shut(table), this.timing.result);
  }

  private leave(userId: string): void {
    const table = this.tableOf.get(userId);
    if (!table) return;
    if (table.host.id === userId) return this.shut(table);
    const seat = table.seats.get(userId)!;
    clearTimeout(seat.grace);
    this.tableOf.delete(userId);
    if (table.state) seat.left = true;
    else table.seats.delete(userId);
    if (table.state && !table.winners) this.advance(table, leaveQuiz(table.state, userId));
    else this.show(table);
  }
  private stopClocks(table: Table): void {
    for (const timer of [table.timer, table.closing, table.hostGrace, ...[...table.seats.values()].map((seat) => seat.grace)]) clearTimeout(timer);
  }
  private shut(table: Table): void {
    this.stopClocks(table);
    this.byCode.delete(table.code);
    for (const id of this.readers(table)) {
      this.tableOf.delete(id);
      this.hub.send(id, { t: 'table', table: null, closed: true });
    }
  }
  private readers(table: Table): string[] {
    return [table.host.id, ...table.seats.keys()].filter((id) => this.tableOf.get(id) === table);
  }
  private show(table: Table): void {
    const base: Omit<TableView, 'state'> = {
      code: table.code,
      phase: table.winners ? 'DONE' : table.state ? 'PLAY' : 'LOBBY',
      hostId: table.host.id,
      hostName: table.host.name,
      max: QUIZ_MAX,
      winners: table.winners,
      leftMs: table.endsAt === null ? null : Math.max(0, table.endsAt - Date.now()),
      players: [...table.seats.values()]
        .filter((seat) => !seat.left)
        .map(({ person }) => ({ id: person.id, name: person.name, online: this.hub.online(person.id) })),
    };
    for (const id of this.readers(table)) this.hub.send(id, { t: 'table', table: { ...base, state: table.state && viewQuiz(table.state, id) }, closed: false });
  }
}
