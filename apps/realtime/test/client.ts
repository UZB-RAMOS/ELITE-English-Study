import { randomBytes } from 'node:crypto';
import { hashSessionToken, type Db, type Role } from '@voyage/db';
import { CLIENT_EVENT, SERVER_EVENT, type ClientMessage, type ServerMessage } from '@voyage/shared';
import { io, type Socket } from 'socket.io-client';
import { factory } from '../../../packages/db/test/world';

export const SECRET = 'test-secret-test-secret-test-secret';
export const ORIGIN = 'http://localhost:3100';
export const createStudent = async (db: Db, role: Role = 'STUDENT') => {
  const user = await factory(db).user(role);
  const token = randomBytes(16).toString('hex');
  await db.session.create({ data: { userId: user.id, tokenHash: hashSessionToken(token, SECRET), expiresAt: new Date(Date.now() + 1e6) } });
  return { id: user.id, token, name: user.publicName };
};

/** A real socket that remembers everything it received. */
export class Client {
  readonly seen: ServerMessage[] = [];
  closed = false;
  private listeners = new Set<() => void>();
  private constructor(private readonly socket: Socket) {
    socket.on(SERVER_EVENT, (message: ServerMessage) => {
      this.seen.push(message);
      this.listeners.forEach((run) => run());
    });
    socket.on('disconnect', () => {
      this.closed = true;
      this.listeners.forEach((run) => run());
    });
  }
  static connect = (port: number, token: string, origin = ORIGIN) =>
    new Promise<Client>((resolve, reject) => {
      const socket = io(`http://127.0.0.1:${port}`, {
        transports: ['websocket'],
        forceNew: true,
        reconnection: false,
        extraHeaders: { cookie: `session=${token}`, origin },
      });
      const client = new Client(socket);
      socket.on('connect', () => resolve(client));
      socket.on('connect_error', (error) => {
        socket.close();
        reject(error);
      });
    });
  say(message: ClientMessage): void {
    this.raw(message);
  }
  raw(message: unknown): void {
    this.socket.emit(CLIENT_EVENT, message);
  }
  /** The network goes away without a goodbye. */
  drop(): void {
    this.socket.io.engine.close();
  }
  last<T extends ServerMessage['t']>(type: T) {
    return this.seen.findLast((message) => message.t === type) as Extract<ServerMessage, { t: T }> | undefined;
  }
  until(check: () => boolean, what: string, ms = 8_000): Promise<void> {
    return new Promise((resolve, reject) => {
      const look = () => {
        if (!check()) return;
        clearTimeout(timer);
        this.listeners.delete(look);
        resolve();
      };
      const timer = setTimeout(() => {
        this.listeners.delete(look);
        reject(new Error(`Timed out: ${what}`));
      }, ms);
      this.listeners.add(look);
      look();
    });
  }
  get room() {
    return this.last('battle')?.room ?? null;
  }
  phase(phase: string) {
    return this.until(() => this.room?.phase === phase, `phase ${phase}`);
  }
}
