import type { Role } from '@voyage/db';
import { CLOSED_ELSEWHERE, SERVER_EVENT, type CLIENT_EVENT, type CLOSED_FLOOD, type Loadout, type ServerMessage } from '@voyage/shared';
import type { Socket } from 'socket.io';

export interface Person {
  id: string;
  role: Role;
  name: string;
  branchId: string | null;
  groupIds: string[];
  loadout: Loadout;
}
export interface SocketTypes {
  in: { [CLIENT_EVENT]: (message: unknown) => void };
  out: { [SERVER_EVENT]: (message: ServerMessage) => void };
  data: { person: Person };
}
export type Link = Socket<SocketTypes['in'], SocketTypes['out'], Record<string, never>, SocketTypes['data']>;

/** One live connection per student: opening another tab moves the game there. */
export class Hub {
  private readonly sockets = new Map<string, Link>();
  readonly people = new Map<string, Person>();

  attach(person: Person, socket: Link): void {
    const previous = this.sockets.get(person.id);
    this.sockets.set(person.id, socket);
    this.people.set(person.id, person);
    if (previous) this.close(previous, CLOSED_ELSEWHERE);
  }
  /** False when a newer connection has already taken over. */
  detach(userId: string, socket: Link): boolean {
    if (this.sockets.get(userId) !== socket) return false;
    this.sockets.delete(userId);
    this.people.delete(userId);
    return true;
  }
  online(userId: string): boolean {
    return this.sockets.has(userId);
  }
  send(userId: string, message: ServerMessage): void {
    this.sockets.get(userId)?.emit(SERVER_EVENT, message);
  }
  /** Tells the page why it is disconnected, so that it does not connect again by itself. */
  close(socket: Link, reason: typeof CLOSED_ELSEWHERE | typeof CLOSED_FLOOD): void {
    socket.emit(SERVER_EVENT, { t: 'closed', reason });
    socket.disconnect(true);
  }
}

export interface Timing {
  countdown: number;
  question: number;
  reveal: number;
  grace: number;
  looking: number;
  result: number;
  raceQueue: number;
  raceGather: number;
  raceLimit: number;
  botMin: number;
  botMax: number;
}
/** Tests pass short values. */
export const TIMING: Timing = {
  countdown: 3_500,
  question: 10_000,
  reveal: 2_500,
  grace: 60_000,
  looking: 15 * 60_000,
  result: 5 * 60_000,
  raceQueue: 20_000,
  raceGather: 4_000,
  raceLimit: 180_000,
  botMin: 2_500,
  botMax: 9_000,
};
/** Ignores the rest of a message handler after a failed async step. */
export class Refusal extends Error {
  constructor(readonly code: 'INVALID_STATE' | 'NOT_FOUND' | 'NOT_ALLOWED' | 'FULL' | 'CLASS_TIME') {
    super(code);
  }
}
