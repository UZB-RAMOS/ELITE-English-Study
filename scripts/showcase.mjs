/**
 * Opens the site with a SAMPLE school by one click, also without the internet: starts the local database if it is not running, builds the
 * school of today, starts the site on its own port and opens two browser windows that share nothing with the browser of the owner.
 * The messages are for the owner, so they are in Uzbek. Closing the window of this program stops the site.
 */
import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import net from 'node:net';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const inRoot = (...parts) => path.join(root, ...parts);
if (existsSync(inRoot('.env'))) process.loadEnvFile(inRoot('.env'));
const [SITE, SOCKET] = [3200, 4200];
const home = `http://localhost:${SITE}`;
const base = new URL(process.env.DATABASE_URL ?? 'postgresql://voyage:voyage@127.0.0.1:54329/elite');
const local = ['127.0.0.1', 'localhost'].includes(base.hostname);
if (!local) throw new Error('The sample school is only for a local database');
base.pathname = '/elite_showcase';
const env = {
  ...process.env,
  DATABASE_URL: base.href,
  APP_URL: home,
  REALTIME_URL: `http://localhost:${SOCKET}`,
  REALTIME_PORT: String(SOCKET),
  STORAGE_DRIVER: 'local',
  STORAGE_DIR: inRoot('.data/uploads-showcase'),
  SAMPLE_DATA: '1',
  // Nothing here should look for the internet.
  CHECKPOINT_DISABLE: '1',
  NEXT_TELEMETRY_DISABLED: '1',
  // Parts that only pretend stay switched off, so nobody takes a placeholder for a finished thing.
  PAYMENT_PROVIDER: '',
  LLM_PROVIDER: '',
  SPEECH_PROVIDER: '',
};
mkdirSync(inRoot('logs'), { recursive: true });
mkdirSync(inRoot('.data'), { recursive: true });
const pidFile = inRoot('.data/showcase.pid');
const say = (text) => console.log(`  ${text}`);
const note = (text) => appendFileSync(inRoot('logs/showcase.log'), `${new Date().toISOString()} ${process.pid} ${text}\n`);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** A child in the same console, so closing the window ends it too. Its messages go to a log. */
const start = (name, cwd, args) => {
  const log = openSync(inRoot(`logs/showcase-${name}.log`), 'a');
  return spawn(process.execPath, args, { cwd: inRoot(cwd), env, stdio: ['ignore', log, log] });
};
const isOpen = (port) =>
  new Promise((resolve) => {
    const socket = net.connect(port, '127.0.0.1');
    socket.once('connect', () => resolve(true) || socket.destroy());
    socket.once('error', () => resolve(false));
  });
/** The port opens before the database can work: after a hard stop it first repairs itself and turns every question away. */
const { Client } = createRequire(inRoot('packages/db/package.json'))('pg');
const databaseWorks = async () => {
  const client = new Client({ connectionString: Object.assign(new URL(base), { pathname: '/postgres' }).href, connectionTimeoutMillis: 5000 });
  client.on('error', () => {});
  return client
    .connect()
    .then(() => client.query('SELECT 1'))
    .then(() => true)
    .catch(() => false)
    .finally(() => client.end().catch(() => {}));
};
/**
 * A hard stop can leave a worker of PostgreSQL behind: it holds the port, answers nobody and keeps a new server from starting. Such workers are
 * ended here, only those of this project and only when their server is gone. They are found by the command line: one that was stopped
 * while it was being born has no path yet.
 */
const clearOrphans = () => {
  if (process.platform !== 'win32') return;
  const query = `Get-CimInstance Win32_Process -Filter "Name='postgres.exe'" | Where-Object { "$($_.CommandLine)".Replace('/', '\\').IndexOf($env:PROJECT, [StringComparison]::OrdinalIgnoreCase) -ge 0 } | ForEach-Object { $_.ProcessId }`;
  const { stdout } = spawnSync('powershell', ['-NoProfile', '-Command', query], { env: { ...process.env, PROJECT: root }, encoding: 'utf8' });
  const ours = (stdout ?? '').split(/\s+/).filter(Boolean).map(Number);
  const file = inRoot('.data/pg-voyage/postmaster.pid');
  const server = existsSync(file) ? Number(readFileSync(file, 'utf8').split('\n')[0]) : 0;
  if (!ours.length || ours.includes(server)) return;
  note(`left by a database that is gone: ${ours.join(', ')}`);
  for (const pid of ours) spawnSync('taskkill', ['/PID', String(pid), '/F']);
};
const until = async (what, seconds, ready) => {
  for (let i = 0; i < seconds * 4; i += 1) {
    if (await ready()) return;
    await sleep(250);
  }
  throw new Error(`${what} ${seconds} soniyada tayyor boʻlmadi`);
};
const answers = (url) =>
  fetch(url, { signal: AbortSignal.timeout(20_000) })
    .then(async (response) => (await response.arrayBuffer(), response.ok))
    .catch(() => false);
/** Builds the school of today when it is missing. With `--check` it builds nothing and only says whether the school is of today. */
const school = (...flags) =>
  spawnSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/showcase.ts', ...flags], { cwd: inRoot('packages/db'), env, encoding: 'utf8' });

const PROGRAMS = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean);
const browser = ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe']
  .flatMap((file) => PROGRAMS.map((folder) => path.join(folder, file)))
  .find((file) => existsSync(file));
/** A window without an address bar and with a profile of its own: no bookmarks, no questions about passwords. */
const openWindow = (profile, page) => {
  if (!browser) return say(`Brauzerda oching: ${home}${page}`);
  const folder = inRoot('.data/showcase-browser', profile);
  const settings = path.join(folder, 'Default/Preferences');
  if (!existsSync(settings)) {
    mkdirSync(path.dirname(settings), { recursive: true });
    const quiet = { credentials_enable_service: false, profile: { password_manager_enabled: false, password_manager_leak_detection: false } };
    writeFileSync(settings, JSON.stringify({ ...quiet, translate: { enabled: false } }));
  }
  const flags = ['--no-first-run', '--no-default-browser-check', '--disable-features=Translate', '--start-maximized'];
  spawn(browser, [`--user-data-dir=${folder}`, ...flags, `--app=${home}${page}`], { detached: true, stdio: 'ignore' }).unref();
};
const openWindows = async () => {
  if (process.argv.includes('--no-browser')) return;
  // The window of the student goes behind, the one of the director opens last and stays in front.
  openWindow('student', '/login');
  await sleep(1500);
  openWindow('director', '/');
};

for (const signal of ['SIGHUP', 'SIGINT', 'SIGBREAK', 'SIGTERM'])
  process.once(signal, () => {
    note(signal === 'SIGHUP' ? 'the window was closed' : signal);
    process.exit(0);
  });

console.log('\n  ELITE English Study Centre: namuna markaz\n');
try {
  if (await isOpen(SITE)) {
    if (school('--check').status === 0 && (await answers(`${home}/login`))) {
      say('Sayt allaqachon ishlab turibdi, oynalar ochilyapti.');
      await openWindows();
      process.exit(0);
    }
    // Left running since yesterday: its “today” is over.
    if (existsSync(pidFile)) spawnSync('taskkill', ['/PID', readFileSync(pidFile, 'utf8').trim(), '/T', '/F']);
    await until('Eski oyna', 15, async () => !(await isOpen(SITE)));
    // The database of that window ends with it, a moment later.
    await sleep(3000);
  }
  writeFileSync(pidFile, String(process.pid));
  if (!(await databaseWorks())) {
    say('1/3  Baza ishga tushyapti...');
    clearOrphans();
    if (!(await isOpen(Number(base.port || 5432)))) start('db', 'packages/db', ['node_modules/tsx/dist/cli.mjs', 'scripts/dev-db.ts']);
  }
  await until('Baza', 120, databaseWorks);
  say('2/3  Bugungi maʼlumotlar tayyorlanyapti (kuniga bir marta, yarim daqiqacha)...');
  const built = school();
  writeFileSync(inRoot('logs/showcase-school.log'), `${built.stdout}\n${built.stderr}`);
  if (built.status !== 0) throw new Error('Namuna maʼlumotlar yigʻilmadi: logs/showcase-school.log');

  if (!existsSync(inRoot('apps/web/.next/BUILD_ID'))) {
    say('     Sayt birinchi marta yigʻilyapti, bir daqiqacha...');
    const site = spawnSync(process.execPath, ['node_modules/next/dist/bin/next', 'build'], { cwd: inRoot('apps/web'), env, stdio: 'ignore' });
    if (site.status !== 0) throw new Error('Sayt yigʻilmadi');
  }
  say('3/3  Sayt ochilyapti...');
  // Only this computer can reach it: a sample school has nothing to do in the Wi-Fi of others.
  const PARTS = {
    site: ['apps/web', ['node_modules/next/dist/bin/next', 'start', '-p', String(SITE), '-H', '127.0.0.1']],
    realtime: ['apps/realtime', ['dist/main.js']],
  };
  /** A part that stops by itself comes back, a few times: in front of a visitor nobody should have to look for the icon. */
  const keep = (name, left = 5) =>
    start(name, ...PARTS[name]).once('exit', (code, signal) => {
      note(`${name} stopped: ${signal ?? code}, ${left} more starts`);
      if (left) setTimeout(() => keep(name, left - 1), 1000);
      else say('Sayt toʻxtadi. Bu oynani yopib, belgini qayta bosing.');
    });
  keep('site');
  if (existsSync(inRoot('apps/realtime/dist/main.js'))) keep('realtime');
  await until('Sayt', 60, () => answers(`${home}/login`));
  await answers(home);
  await openWindows();
  console.log(`\n  Tayyor: ${home}`);
  say('Bu oynani yopmang: yopsangiz, sayt ham toʻxtaydi. Kichraytirib qoʻying.\n');
  // The site writes its own name on the window.
  process.title = 'ELITE sayti (bu oynani yopmang)';
  note('ready');
} catch (error) {
  note(`failed: ${error.stack}`);
  console.error(`\n  Xato: ${error.message}\n  Belgini yana bir marta bosib koʻring.`);
  await sleep(120_000);
  process.exit(1);
}
