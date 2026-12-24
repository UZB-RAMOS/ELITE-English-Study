import { createServer, type IncomingMessage } from 'node:http';
import { DomainError, findSessionUser, getFlags, getLoadouts, SESSION_COOKIE, type Db } from '@voyage/db';
import { CLIENT_EVENT, CLOSED_FLOOD, clientMessage, type ClientMessage, type Flag, type Flags } from '@voyage/shared';
import { Server } from 'socket.io';
import { Battles } from './battle';
import { Hub, Refusal, TIMING, type Link, type Person, type SocketTypes, type Timing } from './hub';
import { Races } from './race';
import { Tables } from './table';

export interface RealtimeOptions {
  db: Db;
  secret: string;
  origins: string[];
  timing?: Partial<Timing>;
}
const MAX_MESSAGE = 8 * 1024;
const BURST = 40;
const PER_SECOND = 12;
const HEARTBEAT = 25_000;
const FLAGS_FOR = 30_000;

const readCookie = (request: IncomingMessage, name: string) =>
  request.headers.cookie
    ?.split(';')
    .map((item) => item.trim().split('='))
    .find(([key]) => key === name)?.[1];
const sectionOf = (message: ClientMessage): Flag => (message.t.startsWith('battle.') ? 'battle' : message.t.startsWith('table.') ? 'games' : 'typing');

export const createRealtime = async ({ db, secret, origins, timing }: RealtimeOptions) => {
  const hub = new Hub();
  const times = { ...TIMING, ...timing };
  const battles = new Battles(db, hub, times);
  const races = new Races(db, hub, times);
  const tables = new Tables(db, hub, times);
  await battles.prepare();

  const http = createServer((request, response) => {
    if (request.url?.startsWith('/socket.io/')) return;
    const answer = (status: number, body: object) => response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
    if (request.url !== '/health') return void answer(404, {});
    db.$queryRaw`SELECT 1`.then(
      () => answer(200, { ok: true }),
      () => answer(503, { ok: false }),
    );
  });
  const io = new Server<SocketTypes['in'], SocketTypes['out'], Record<string, never>, SocketTypes['data']>(http, {
    transports: ['websocket'],
    serveClient: false,
    maxHttpBufferSize: MAX_MESSAGE,
    pingInterval: HEARTBEAT,
    cors: { origin: origins, credentials: true },
    // Browsers always send Origin with a WebSocket, so another site cannot use a student's cookie.
    allowRequest: (request, done) => done(null, origins.includes(request.headers.origin ?? '')),
  });

  const identify = async (request: IncomingMessage): Promise<Person | null> => {
    const token = readCookie(request, SESSION_COOKIE);
    const user = token && (await findSessionUser(db, token, secret));
    if (!user || user.mustChangePassword) return null;
    const [groups, loadouts] = await Promise.all([
      db.enrollment.findMany({ where: { userId: user.id, active: true }, select: { groupId: true } }),
      getLoadouts(db, [user.id]),
    ]);
    return {
      id: user.id,
      role: user.role,
      // The only name that other students may see.
      name: user.publicName,
      branchId: user.branchId,
      groupIds: groups.map((row) => row.groupId),
      loadout: loadouts.get(user.id)!,
    };
  };
  io.use((socket, next) => {
    identify(socket.request).then(
      (person) => {
        if (!person) return next(new Error('UNAUTHORIZED'));
        socket.data.person = person;
        next();
      },
      (error: unknown) => {
        console.error('Connection failed', error);
        next(new Error('UNAVAILABLE'));
      },
    );
  });

  let flags: { value: Flags; until: number } | null = null;
  const assertOpen = async (message: ClientMessage) => {
    if (!flags || flags.until < Date.now()) flags = { value: await getFlags(db), until: Date.now() + FLAGS_FOR };
    if (!flags.value[sectionOf(message)]) throw new Refusal('NOT_ALLOWED');
  };
  const dispatch = async (person: Person, message: ClientMessage) => {
    await assertOpen(message);
    const room = { battle: battles, games: tables, typing: races }[sectionOf(message) as 'battle'];
    return room.handle(person, message as never);
  };
  io.on('connection', (socket: Link) => {
    const { person } = socket.data;
    let tokens = BURST;
    let filled = Date.now();
    socket.on('disconnect', () => {
      if (!hub.detach(person.id, socket)) return;
      battles.disconnected(person.id);
      races.disconnected(person.id);
      tables.disconnected(person.id);
    });
    // Messages of one person are handled one after another, as they were sent.
    let turn = Promise.resolve();
    socket.on(CLIENT_EVENT, (data: unknown) => {
      const now = Date.now();
      tokens = Math.min(BURST, tokens + ((now - filled) / 1000) * PER_SECOND) - 1;
      filled = now;
      if (tokens < 0) return hub.close(socket, CLOSED_FLOOD);
      const parsed = clientMessage.safeParse(data);
      if (!parsed.success) return hub.send(person.id, { t: 'error', code: 'INVALID' });
      turn = turn
        .then(() => dispatch(person, parsed.data))
        .catch((error: unknown) => {
          const known = error instanceof Refusal ? error.code : error instanceof DomainError && error.code === 'NOT_FOUND' ? 'NOT_FOUND' : null;
          if (!known) console.error('Message failed', parsed.data.t, error);
          hub.send(person.id, { t: 'error', code: known ?? 'SERVER' });
        });
    });
    hub.attach(person, socket);
    hub.send(person.id, { t: 'hello', userId: person.id });
    battles.connected(person);
    races.connected(person);
    tables.connected(person);
  });

  return {
    listen: (port: number) =>
      new Promise<number>((resolve, reject) => {
        http.once('error', reject);
        http.listen(port, () => {
          const address = http.address();
          resolve(address && typeof address === 'object' ? address.port : port);
        });
      }),
    close: async () => {
      battles.close();
      races.close();
      tables.close();
      await io.close();
    },
  };
};
