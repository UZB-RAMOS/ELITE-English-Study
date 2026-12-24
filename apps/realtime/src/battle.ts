import { randomInt } from 'node:crypto';
import {
  abandonMatches,
  countMatchesToday,
  finishMatch,
  getEmoteSlots,
  notifyInvitation,
  pickBattleQuestions,
  startMatch,
  type Db,
  type PlayedQuestion,
} from '@voyage/db';
import {
  economyConfig,
  type BattleDifficulty,
  type BattlePhase,
  type BattleResult,
  type BattleTrack,
  type BattleView,
  type ClientMessage,
  type RoomScope,
} from '@voyage/shared';
import { Refusal, type Hub, type Person, type Timing } from './hub';

const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const BOT = 'bot';
const BOT_SKILL = { EASY: 0.55, MEDIUM: 0.65, HARD: 0.75 };
const RIGHT = 500;
const SPEED = 500;
const INVITE_PAUSE = 30_000;
const EMOTE_PAUSE = 1_500;
interface Player {
  person: Person | null;
  id: string;
  score: number;
  correct: number;
  answers: (number | null)[];
  left: boolean;
  again: boolean;
  grace?: NodeJS.Timeout;
  slots?: (string | null)[];
  lastEmote: number;
}
interface Room {
  code: string;
  hostId: string;
  track: BattleTrack;
  difficulty: BattleDifficulty;
  seats: number;
  scope: RoomScope;
  bot: boolean;
  phase: BattlePhase;
  players: Map<string, Player>;
  questions: PlayedQuestion[];
  index: number;
  startedAt: number;
  endsAt: number | null;
  matchId: string | null;
  results: BattleResult[] | null;
  timer?: NodeJS.Timeout;
  botTimer?: NodeJS.Timeout;
  busy: boolean;
}
interface Waiting {
  person: Person;
  track: BattleTrack;
  difficulty: BattleDifficulty;
  branchOnly: boolean;
  until: number;
  timer: NodeJS.Timeout;
}
type Subject = { track: BattleTrack; difficulty: BattleDifficulty };
type BattleMessage = Extract<ClientMessage, { t: `battle.${string}` }>;

/** The whole match lives here: the browser sends only the chosen option, never a score or a time. */
export class Battles {
  private readonly rooms = new Map<string, Room>();
  private readonly seatOf = new Map<string, Room>();
  private readonly queue = new Map<string, Waiting>();
  private readonly looking = new Map<string, Subject & { person: Person; until: number }>();
  private readonly invited = new Map<string, number>();
  private today = 0;
  private lobbyTimer?: NodeJS.Timeout;

  constructor(
    private readonly db: Db,
    private readonly hub: Hub,
    private readonly timing: Timing,
  ) {}
  async prepare(): Promise<void> {
    await abandonMatches(this.db);
    this.today = await countMatchesToday(this.db);
  }
  close(): void {
    clearTimeout(this.lobbyTimer);
    for (const waiting of this.queue.values()) clearTimeout(waiting.timer);
    for (const room of this.rooms.values()) this.clear(room);
  }
  private clear(room: Room): void {
    clearTimeout(room.timer);
    clearTimeout(room.botTimer);
    for (const player of room.players.values()) clearTimeout(player.grace);
  }

  connected(person: Person): void {
    const room = this.seatOf.get(person.id);
    const player = room?.players.get(person.id);
    if (room && player) {
      clearTimeout(player.grace);
      player.person = person;
      this.show(room);
    } else this.hub.send(person.id, { t: 'battle', room: null });
    this.lobby();
  }
  disconnected(userId: string): void {
    this.unqueue(userId);
    this.looking.delete(userId);
    const room = this.seatOf.get(userId);
    const player = room?.players.get(userId);
    if (room && player) {
      player.grace = setTimeout(() => void this.leave(userId), this.timing.grace);
      this.show(room);
    }
    this.lobby();
  }

  async handle(person: Person, message: BattleMessage): Promise<void> {
    if (person.role !== 'STUDENT') throw new Refusal('NOT_ALLOWED');
    switch (message.t) {
      case 'battle.queue':
        return this.enqueue(person, message);
      case 'battle.unqueue':
        this.unqueue(person.id);
        this.hub.send(person.id, { t: 'battle.queue', leftMs: null, timedOut: false });
        return;
      case 'battle.bot':
        return this.run(this.open(person, message, 1, 'ALL', true));
      case 'battle.room':
        this.show(this.open(person, message, message.seats, message.scope, false));
        return;
      case 'battle.join':
        return this.join(person, message.code);
      case 'battle.start': {
        const room = this.mine(person.id);
        if (room.hostId !== person.id || room.phase !== 'LOBBY' || room.players.size < 2) throw new Refusal('INVALID_STATE');
        return this.run(room);
      }
      case 'battle.leave':
        return this.leave(person.id);
      case 'battle.answer':
        return this.answer(person.id, message.index, message.option);
      case 'battle.emote':
        return this.emote(person.id, message.slot);
      case 'battle.rematch':
        return this.rematch(person.id);
      case 'battle.looking':
        if (message.on) this.looking.set(person.id, { person, track: message.track, difficulty: message.difficulty, until: Date.now() + this.timing.looking });
        else this.looking.delete(person.id);
        return this.lobby(0);
      case 'battle.invite':
        return this.invite(person, message.userId, message);
      case 'battle.decline': {
        const room = this.rooms.get(message.code);
        if (room?.phase === 'LOBBY') this.hub.send(room.hostId, { t: 'battle.declined', name: person.name });
      }
    }
  }
  private mine(userId: string): Room {
    const room = this.seatOf.get(userId);
    if (!room) throw new Refusal('NOT_FOUND');
    return room;
  }
  /** A student sits in one room at a time. A finished one is left silently. */
  private free(userId: string): void {
    const room = this.seatOf.get(userId);
    if (room && room.phase !== 'DONE') throw new Refusal('INVALID_STATE');
    if (room) this.drop(room, userId);
    this.unqueue(userId);
    this.looking.delete(userId);
  }
  private open(person: Person, { track, difficulty }: Subject, seats: number, scope: RoomScope, bot: boolean): Room {
    this.free(person.id);
    let code = '';
    do code = Array.from({ length: 5 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
    while (this.rooms.has(code));
    const room: Room = {
      code,
      hostId: person.id,
      track,
      difficulty,
      seats,
      scope,
      bot,
      phase: 'LOBBY',
      players: new Map(),
      questions: [],
      index: -1,
      startedAt: 0,
      endsAt: null,
      matchId: null,
      results: null,
      busy: false,
    };
    this.rooms.set(code, room);
    this.sit(room, person);
    if (bot) room.players.set(BOT, { person: null, id: BOT, score: 0, correct: 0, answers: [], left: false, again: true, lastEmote: 0 });
    return room;
  }
  private sit(room: Room, person: Person): void {
    room.players.set(person.id, { person, id: person.id, score: 0, correct: 0, answers: [], left: false, again: false, lastEmote: 0 });
    this.seatOf.set(person.id, room);
  }
  private async join(person: Person, code: string): Promise<void> {
    const room = this.rooms.get(code);
    if (!room) throw new Refusal('NOT_FOUND');
    if (room.players.has(person.id) && this.seatOf.get(person.id) === room) return this.show(room);
    if (room.phase !== 'LOBBY' || room.bot) throw new Refusal('INVALID_STATE');
    const host = room.players.get(room.hostId)!.person!;
    if (room.scope === 'BRANCH' && host.branchId !== person.branchId) throw new Refusal('NOT_ALLOWED');
    if (room.scope === 'GROUP' && !host.groupIds.some((id) => person.groupIds.includes(id))) throw new Refusal('NOT_ALLOWED');
    if (room.players.size >= room.seats) throw new Refusal('FULL');
    this.free(person.id);
    this.sit(room, person);
    if (room.players.size === room.seats) return this.run(room);
    this.show(room);
  }

  private async enqueue(person: Person, { track, difficulty, branchOnly }: Subject & { branchOnly: boolean }): Promise<void> {
    this.free(person.id);
    const suits = (other: Waiting) =>
      other.track === track && other.difficulty === difficulty && (!(branchOnly || other.branchOnly) || other.person.branchId === person.branchId);
    const rival = [...this.queue.values()].find(suits);
    if (rival) {
      this.unqueue(rival.person.id);
      const room = this.open(rival.person, rival, 2, 'ALL', false);
      this.sit(room, person);
      return this.run(room);
    }
    const wait = economyConfig.battle.queueSeconds * 1000;
    const timer = setTimeout(() => {
      this.queue.delete(person.id);
      this.hub.send(person.id, { t: 'battle.queue', leftMs: null, timedOut: true });
    }, wait);
    this.queue.set(person.id, { person, track, difficulty, branchOnly, until: Date.now() + wait, timer });
    this.hub.send(person.id, { t: 'battle.queue', leftMs: wait, timedOut: false });
  }
  private unqueue(userId: string): void {
    clearTimeout(this.queue.get(userId)?.timer);
    this.queue.delete(userId);
  }
  private async invite(person: Person, userId: string, subject: Subject): Promise<void> {
    const key = `${person.id}:${userId}`;
    if (userId === person.id || (this.invited.get(key) ?? 0) > Date.now()) throw new Refusal('INVALID_STATE');
    const target = await this.db.user.findFirst({ where: { id: userId, role: 'STUDENT', active: true }, select: { id: true } });
    if (!target) throw new Refusal('NOT_FOUND');
    this.invited.set(key, Date.now() + INVITE_PAUSE);
    if (this.invited.size > 5_000) for (const [old, until] of this.invited) if (until < Date.now()) this.invited.delete(old);
    const room = this.open(person, subject, 2, 'ALL', false);
    this.show(room);
    await notifyInvitation(this.db, userId, person.name, room.code);
    this.hub.send(userId, { t: 'battle.invited', code: room.code, name: person.name, track: room.track, difficulty: room.difficulty });
  }

  private async run(room: Room): Promise<void> {
    if (room.busy) return;
    room.busy = true;
    try {
      room.questions = await pickBattleQuestions(this.db, room.track, room.difficulty, economyConfig.battle.questions);
      const userIds = [...room.players.values()].filter((player) => player.person && !player.left).map((player) => player.id);
      if (userIds.length < (room.bot ? 1 : 2)) throw new Refusal('INVALID_STATE');
      room.matchId = await startMatch(this.db, { track: room.track, difficulty: room.difficulty, seats: room.seats, bot: room.bot, userIds });
      const players = [...room.players.values()];
      await Promise.all(
        players.map(async (player) => {
          if (player.person) player.slots = await getEmoteSlots(this.db, player.id);
        }),
      );
      for (const player of players) Object.assign(player, { score: 0, correct: 0, answers: [], again: !player.person });
    } finally {
      room.busy = false;
    }
    Object.assign(room, { results: null, index: -1, phase: 'COUNTDOWN' });
    this.today += 1;
    this.wait(room, this.timing.countdown, () => this.ask(room));
    this.show(room);
    this.lobby();
  }
  private wait(room: Room, ms: number, next: () => void | Promise<void>): void {
    clearTimeout(room.timer);
    room.endsAt = Date.now() + ms;
    room.timer = setTimeout(() => {
      void Promise.resolve(next()).catch((error: unknown) => console.error('Battle step failed', room.code, error));
    }, ms);
  }
  private ask(room: Room): void {
    const ms = this.timing.question;
    room.index += 1;
    room.phase = 'QUESTION';
    room.startedAt = Date.now();
    this.wait(room, ms, () => this.reveal(room));
    const robot = room.players.get(BOT);
    if (robot) {
      const index = room.index;
      room.botTimer = setTimeout(
        () => {
          const { answer, options } = room.questions[index]!;
          const right = Math.random() < BOT_SKILL[room.difficulty];
          this.mark(room, robot, right ? answer : (answer + 1 + randomInt(options.length - 1)) % options.length);
        },
        Math.min(ms - 100, randomInt(this.timing.botMin, this.timing.botMax)),
      );
    }
    this.show(room);
  }
  private answer(userId: string, index: number, option: number): void {
    const room = this.mine(userId);
    // A late or repeated click is normal and changes nothing.
    if (room.phase !== 'QUESTION' || index !== room.index || option >= room.questions[index]!.options.length) return;
    this.mark(room, room.players.get(userId)!, option);
  }
  private mark(room: Room, player: Player, option: number): void {
    if (room.phase !== 'QUESTION' || player.left || player.answers[room.index] !== undefined) return;
    player.answers[room.index] = option;
    if (option === room.questions[room.index]!.answer) {
      const total = room.endsAt! - room.startedAt;
      player.correct += 1;
      player.score += RIGHT + Math.round((SPEED * Math.max(0, room.endsAt! - Date.now())) / total);
    }
    this.settleQuestion(room);
  }
  private active(room: Room): Player[] {
    return [...room.players.values()].filter((player) => !player.left);
  }
  private settleQuestion(room: Room): void {
    if (this.active(room).every((player) => player.answers[room.index] !== undefined)) this.reveal(room);
    else this.show(room);
  }
  private reveal(room: Room): void {
    clearTimeout(room.botTimer);
    for (const player of room.players.values()) player.answers[room.index] ??= null;
    room.phase = 'REVEAL';
    this.wait(room, this.timing.reveal, () => (room.index + 1 < room.questions.length ? this.ask(room) : this.finish(room)));
    this.show(room);
  }
  private async finish(room: Room): Promise<void> {
    clearTimeout(room.botTimer);
    clearTimeout(room.timer);
    if (!room.matchId || room.phase === 'DONE') return;
    const matchId = room.matchId;
    room.matchId = null;
    room.phase = 'DONE';
    room.endsAt = null;
    const people = [...room.players.values()].filter((player) => player.person);
    const scores = people.map((player) => ({
      userId: player.id,
      score: player.score,
      correct: player.correct,
      answered: player.answers.filter((answer) => answer !== null && answer !== undefined).length,
      left: player.left,
    }));
    room.results = await finishMatch(this.db, matchId, scores, room.players.get(BOT)?.score ?? null, room.questions.length, economyConfig);
    for (const player of people) if (player.left) room.players.delete(player.id);
    room.timer = setTimeout(() => {
      for (const id of [...room.players.keys()]) {
        this.hub.send(id, { t: 'battle', room: null });
        this.drop(room, id);
      }
    }, this.timing.result);
    this.show(room);
  }
  private async rematch(userId: string): Promise<void> {
    const room = this.mine(userId);
    if (room.phase !== 'DONE' || !room.results) throw new Refusal('INVALID_STATE');
    room.players.get(userId)!.again = true;
    const players = [...room.players.values()];
    if (players.length >= 2 && players.every((player) => player.again)) return this.run(room);
    this.show(room);
  }

  /** In the lobby or after the result the seat is simply freed. During a match it is a defeat without bolts. */
  private async leave(userId: string): Promise<void> {
    const room = this.seatOf.get(userId);
    if (!room) return;
    this.hub.send(userId, { t: 'battle', room: null });
    if (room.phase === 'LOBBY' || room.phase === 'DONE') return this.drop(room, userId);
    const player = room.players.get(userId)!;
    player.left = true;
    this.seatOf.delete(userId);
    clearTimeout(player.grace);
    const rest = this.active(room);
    if (!rest.some((other) => other.person) || rest.length < 2) return this.finish(room);
    if (room.phase === 'QUESTION') this.settleQuestion(room);
    else this.show(room);
  }
  private drop(room: Room, userId: string): void {
    clearTimeout(room.players.get(userId)?.grace);
    room.players.delete(userId);
    if (this.seatOf.get(userId) === room) this.seatOf.delete(userId);
    const next = [...room.players.values()].find((player) => player.person);
    if (!next) {
      this.clear(room);
      this.rooms.delete(room.code);
      return;
    }
    if (room.hostId === userId) room.hostId = next.id;
    this.show(room);
  }
  private emote(userId: string, slot: number): void {
    const room = this.mine(userId);
    const player = room.players.get(userId)!;
    const key = player.slots?.[slot];
    if (!key || Date.now() - player.lastEmote < EMOTE_PAUSE) return;
    player.lastEmote = Date.now();
    for (const id of room.players.keys()) this.hub.send(id, { t: 'battle.emote', userId, key });
  }

  private show(room: Room): void {
    const question = room.phase === 'QUESTION' || room.phase === 'REVEAL' ? room.questions[room.index]! : null;
    const players = [...room.players.values()].map((player) => ({
      id: player.id,
      name: player.person?.name ?? '',
      loadout: player.person?.loadout ?? null,
      score: player.score,
      correct: player.correct,
      answered: player.answers[room.index] !== undefined,
      online: !player.person || this.hub.online(player.id),
      left: player.left,
      again: player.again,
    }));
    for (const player of room.players.values()) {
      if (!player.person || player.left) continue;
      const view: BattleView = {
        code: room.code,
        phase: room.phase,
        track: room.track,
        difficulty: room.difficulty,
        seats: room.seats,
        scope: room.scope,
        bot: room.bot,
        hostId: room.hostId,
        players,
        leftMs: room.endsAt === null ? null : Math.max(0, room.endsAt - Date.now()),
        question: question && {
          index: room.index,
          total: room.questions.length,
          prompt: question.prompt,
          options: question.options,
          chosen: player.answers[room.index] ?? null,
          answer: room.phase === 'REVEAL' ? question.answer : null,
        },
        results: room.results,
      };
      this.hub.send(player.id, { t: 'battle', room: view });
    }
  }
  /** Everyone online sees who is looking for a rival. Changes are collected for a moment, so a busy hour stays quiet. */
  private lobby(delay = 400): void {
    if (this.lobbyTimer && delay) return;
    clearTimeout(this.lobbyTimer);
    this.lobbyTimer = setTimeout(() => {
      this.lobbyTimer = undefined;
      const now = Date.now();
      for (const [id, row] of this.looking) if (row.until <= now) this.looking.delete(id);
      const rows = [...this.looking.values()].slice(0, 100);
      for (const person of this.hub.people.values()) {
        const looking = rows
          .filter((row) => row.person.id !== person.id)
          .map(({ person: rival, track, difficulty }) => ({
            id: rival.id,
            name: rival.name,
            loadout: rival.loadout,
            branchId: rival.branchId,
            groupmate: rival.groupIds.some((id) => person.groupIds.includes(id)),
            track,
            difficulty,
          }));
        this.hub.send(person.id, {
          t: 'lobby',
          online: this.hub.people.size,
          today: this.today,
          looking,
          lookingUntil: this.looking.get(person.id)?.until ?? null,
        });
      }
      if (rows.length) this.lobby(Math.max(1_000, Math.min(...rows.map((row) => row.until)) - now));
    }, delay);
  }
}
