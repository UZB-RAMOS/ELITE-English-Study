import { randomUUID } from 'node:crypto';
import { finishRun, prepareRun, type Db, type TypingRun } from '@voyage/db';
import {
  correctCells,
  economyConfig,
  isComplete,
  pressKey,
  startTyping,
  type ClientMessage,
  type Keystroke,
  type RaceView,
  type TypingState,
} from '@voyage/shared';
import { Refusal, type Hub, type Person, type Timing } from './hub';

const MAX_RACERS = 5;
const SHOW_EVERY = 250;
interface Racer {
  person: Person;
  state: TypingState;
  log: Keystroke[];
  wpm: number | null;
  place: number | null;
  left: boolean;
}
interface Race {
  phase: RaceView['phase'];
  text: string | null;
  run: Omit<TypingRun, 'id' | 'startedAt'> | null;
  racers: Map<string, Racer>;
  startedAt: number;
  endsAt: number | null;
  timer?: NodeJS.Timeout;
  showTimer?: NodeJS.Timeout;
  places: number;
}

/** Live typing race. Browsers stream keystrokes; the server replays them, so progress and speed are its own. */
export class Races {
  private waiting: Race | null = null;
  private readonly raceOf = new Map<string, Race>();
  private readonly all = new Set<Race>();
  constructor(
    private readonly db: Db,
    private readonly hub: Hub,
    private readonly timing: Timing,
  ) {}

  close(): void {
    for (const race of this.all) {
      clearTimeout(race.timer);
      clearTimeout(race.showTimer);
    }
  }
  connected(person: Person): void {
    const race = this.raceOf.get(person.id);
    if (race) this.show(race);
  }
  /** A typing race cannot be paused, so a lost connection ends the run of that student. */
  disconnected(userId: string): void {
    this.leave(userId);
  }

  async handle(person: Person, message: Extract<ClientMessage, { t: `race.${string}` }>): Promise<void> {
    if (person.role !== 'STUDENT') throw new Refusal('NOT_ALLOWED');
    if (message.t === 'race.leave') {
      this.leave(person.id);
      this.hub.send(person.id, { t: 'race', race: null });
      return;
    }
    if (message.t === 'race.queue') return this.join(person);
    return this.type(person.id, message.keys);
  }
  private join(person: Person): void {
    const old = this.raceOf.get(person.id);
    if (old && old.phase !== 'DONE') throw new Refusal('INVALID_STATE');
    const race = (this.waiting ??= this.create());
    race.racers.set(person.id, { person, state: startTyping(''), log: [], wpm: null, place: null, left: false });
    this.raceOf.set(person.id, race);
    if (race.racers.size === 1) this.wait(race, this.timing.raceQueue, () => this.giveUp(race));
    else if (race.racers.size === 2) this.wait(race, this.timing.raceGather, () => this.start(race));
    else if (race.racers.size === MAX_RACERS) this.wait(race, 0, () => this.start(race));
    this.show(race);
  }
  private create(): Race {
    const race: Race = { phase: 'WAITING', text: null, run: null, racers: new Map(), startedAt: 0, endsAt: null, places: 0 };
    this.all.add(race);
    return race;
  }
  private wait(race: Race, ms: number, next: () => void | Promise<void>): void {
    clearTimeout(race.timer);
    race.endsAt = Date.now() + ms;
    race.timer = setTimeout(() => {
      void Promise.resolve(next()).catch((error: unknown) => console.error('Race step failed', error));
    }, ms);
  }
  private giveUp(race: Race): void {
    if (this.waiting === race) this.waiting = null;
    for (const id of race.racers.keys()) {
      this.hub.send(id, { t: 'race.timeout' });
      this.hub.send(id, { t: 'race', race: null });
    }
    this.remove(race);
  }
  private async start(race: Race): Promise<void> {
    if (this.waiting === race) this.waiting = null;
    const [first] = race.racers.keys();
    if (!first) return this.remove(race);
    race.run = await prepareRun(this.db, first, { mode: 'RACE' }, economyConfig);
    race.text = race.run.text;
    for (const racer of race.racers.values()) racer.state = startTyping(race.text);
    race.phase = 'COUNTDOWN';
    this.wait(race, this.timing.countdown, () => {
      race.phase = 'RUNNING';
      race.startedAt = Date.now();
      this.wait(race, this.timing.raceLimit, () => this.finish(race));
      this.show(race);
    });
    this.show(race);
  }
  private async type(userId: string, keys: [number, string][]): Promise<void> {
    const race = this.raceOf.get(userId);
    const racer = race?.racers.get(userId);
    if (!race || !racer || race.phase !== 'RUNNING' || racer.place !== null || racer.left) return;
    if (racer.log.length + keys.length > race.text!.length * 4) {
      this.leave(userId);
      return;
    }
    for (const key of keys) {
      racer.log.push(key);
      racer.state = pressKey(racer.state, key[1]);
      if (isComplete(racer.state)) break;
    }
    if (!isComplete(racer.state)) {
      race.showTimer ??= setTimeout(() => {
        race.showTimer = undefined;
        this.show(race);
      }, SHOW_EVERY);
      return;
    }
    racer.place = race.places += 1;
    const report = await finishRun(this.db, { ...race.run!, userId, id: randomUUID(), startedAt: race.startedAt }, racer.log, economyConfig);
    // A suspicious run is stored for staff and keeps no place.
    if (report.flagged) {
      racer.place = 0;
      for (const other of race.racers.values()) if (other.place && other !== racer && other.place > 1) other.place -= 1;
      race.places -= 1;
    }
    racer.wpm = report.wpm;
    if ([...race.racers.values()].every((other) => other.left || other.wpm !== null)) this.finish(race);
    else this.show(race);
  }
  private finish(race: Race): void {
    if (race.phase === 'DONE') return;
    race.phase = 'DONE';
    race.endsAt = null;
    this.show(race);
    this.remove(race);
  }
  private remove(race: Race): void {
    clearTimeout(race.timer);
    clearTimeout(race.showTimer);
    this.all.delete(race);
    for (const id of race.racers.keys()) if (this.raceOf.get(id) === race) this.raceOf.delete(id);
  }
  private leave(userId: string): void {
    const race = this.raceOf.get(userId);
    const racer = race?.racers.get(userId);
    if (!race || !racer) return;
    this.raceOf.delete(userId);
    if (race.phase === 'WAITING') {
      race.racers.delete(userId);
      if (race.racers.size === 0) {
        if (this.waiting === race) this.waiting = null;
        this.remove(race);
        return;
      }
      if (race.racers.size === 1) this.wait(race, this.timing.raceQueue, () => this.giveUp(race));
      return this.show(race);
    }
    racer.left = true;
    const rest = [...race.racers.values()].filter((other) => !other.left);
    if (!rest.length) return this.remove(race);
    if (rest.every((other) => other.wpm !== null)) this.finish(race);
    else this.show(race);
  }
  private show(race: Race): void {
    const racers = [...race.racers.values()].map(({ person, state, wpm, place, left }) => ({
      id: person.id,
      name: person.name,
      share: race.text ? correctCells(state) / state.target.length : 0,
      wpm,
      place: place || null,
      left,
    }));
    for (const racer of race.racers.values())
      if (!racer.left)
        this.hub.send(racer.person.id, {
          t: 'race',
          race: { phase: race.phase, text: race.text, leftMs: race.endsAt === null ? null : Math.max(0, race.endsAt - Date.now()), racers },
        });
  }
}
