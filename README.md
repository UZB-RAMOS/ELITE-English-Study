# ELITE English Study Centre

![Bosh sahifa: 3D kitob va HELLO harflari](docs/images/landing.webp)

Ingliz tili o‘quv markazi uchun sayt va ilova: o‘quvchi, ustoz, ota-ona va administratsiya bitta joyda ishlaydi. O‘zbek, rus va ingliz tillarida, telefon, planshet, noutbuk va katta ekranda. Rasmlar Blender’da yasalgan, bosh sahifadagi 3D modellar jonli. Demo loginlar: [docs/DEMO-AKKAUNTLAR.md](docs/DEMO-AKKAUNTLAR.md).

| O‘quvchi sahifasi                       | Mashq bo‘limlari                               |
| --------------------------------------- | ---------------------------------------------- |
| ![O‘quvchi](docs/images/dashboard.webp) | ![Mashq bo‘limlari](docs/images/sections.webp) |

| Reyting                             | Administrator oynasi            |
| ----------------------------------- | ------------------------------- |
| ![Reyting](docs/images/rating.webp) | ![Qabul](docs/images/desk.webp) |

![Kirish sahifasi: rol tanlanadi](docs/images/login.webp)

A gamified English course for students of about 7 to 18, their teachers and the staff of a school. A visitor takes a whole mini-lesson on the front page before signing up. Nine open sections (letters, words, listening, speaking, reading, writing, grammar, dialogue and exam) each hold their own exercises and nothing else; every finished exercise, lesson and homework brings coins and XP, words come back on the right day, and achievements are badges on the student card. Uzbek (default), Russian and English; four designs, each light and dark; phones, tablets, laptops and large screens each have their own layout, and the site can be installed as an app.

The name and the Telegram account of the school live in one place: `packages/shared/brand.ts`. The logo is the school's own (`apps/web/scripts/art/logo/original.jpg`); its drawn parts are in `apps/web/scripts/art/logo.ts`, `components/three/emblem-shape.ts` and `components/brand.tsx`.

## Built with

| Part               | Technology                                                                                             |
| ------------------ | ------------------------------------------------------------------------------------------------------ |
| Language           | TypeScript 6 on Node.js 24 or newer, one pnpm workspace                                                |
| Pages and JSON API | Next.js 16 (App Router), React 19, Tailwind CSS 4, Radix UI, next-intl (uz, ru, en)                    |
| Forms and data     | Zod 4, react-hook-form, TanStack Query 5                                                               |
| Live 3D            | three.js, drawn in a web worker; the still pictures are made in Blender 5.3                            |
| Database           | PostgreSQL 18 with Prisma 7                                                                            |
| Live games         | Socket.IO 4, a service of its own                                                                      |
| Safety             | Argon2id password hashes, `HttpOnly` sessions, Content-Security-Policy, rate limits (Redis when given) |
| Tests              | Vitest, Playwright with axe, ESLint, Prettier; GitHub Actions runs them on every push                  |
| Servers            | Docker Compose: site, realtime service, PostgreSQL, Redis, S3 storage                                  |

Online payment, the AI helper, the pronunciation score and the virus scan are mocks until real providers are connected.

## Run it on your computer

You need Node.js 24 or newer. PostgreSQL comes with the packages, so nothing else has to be installed. Five commands:

```powershell
npm install --global pnpm@12.30.1
```

```powershell
pnpm install
```

```powershell
node scripts/setup-env.mjs
```

```powershell
pnpm db:dev
```

Leave that window open (PostgreSQL on port 54329). In a second window:

```powershell
pnpm db:migrate; pnpm db:seed; pnpm dev
```

Open http://localhost:3100.

### Demo accounts

All people and prices in the demo data are fictional and marked SAMPLE. The password of every account is `voyage-demo-2026`. The seed refuses to run with `NODE_ENV=production`; never use these accounts on a public server.

| Login                     | Role                                                          |
| ------------------------- | ------------------------------------------------------------- |
| `student01` … `student11` | Students                                                      |
| `student12`               | A new student: signs in to the placement test                 |
| `teacher`, `teacher2`     | Teachers                                                      |
| `parent`                  | Parent of `student01` (reads only)                            |
| `manager`                 | Branch administrator: starts at the front desk, `/admin/desk` |
| `admin`                   | Super administrator: starts at the admin panel, `/admin`      |

Everybody signs in at `/login`. New accounts are made by an administrator in the panel, with a login and a password of their choice:
[docs/CONTENT-GUIDE.md](docs/CONTENT-GUIDE.md), last section.

### A full sample school

`pnpm showcase` opens the site on http://localhost:3200 with an invented school of 40 students: six months of payments, attendance, debts,
homework and practice up to today. It keeps its own database (`elite_showcase`), so nothing of yours changes, builds the school again on the
first start of each day (about 25 seconds) and needs no internet. Every page behind the sign-in says that the data is a sample, and the parts
that only pretend (online payment, AI helper, pronunciation score) are switched off. The accounts are the ones above.

## With Docker

```powershell
node scripts/setup-env.mjs; docker compose up --build
```

Starts PostgreSQL, Redis, MinIO, the site and the realtime service. Demo data: `docker compose --profile demo run --rm seed`. The GitHub checks build and start it on every push and ask both services for their health. The demo profile was never run: the development computer has no Docker.

## Commands

| Command                                | What it does                                                       |
| -------------------------------------- | ------------------------------------------------------------------ |
| `pnpm dev`, `pnpm build`               | Site (3100) and realtime service (4100)                            |
| `pnpm typecheck`, `pnpm lint`          | Types and code rules                                               |
| `pnpm test`                            | Rules, database, realtime and web units; starts its own PostgreSQL |
| `pnpm e2e`                             | Browser tests on the production build (`pnpm build` first)         |
| `pnpm i18n:check`, `pnpm contrast`     | Texts in three languages; colours of the four designs              |
| `pnpm db:dev`, `db:migrate`, `db:seed` | Local database, schema, demo data                                  |
| `pnpm --filter @voyage/db admin`       | Creates the first administrator of a real school                   |
| `pnpm art:3d`                          | Builds and photographs all pictures again (Blender 5.3)            |
| `pnpm speech`                          | Records the sample audio (Windows)                                 |
| `pnpm telegram:webhook`                | Connects the Telegram bot, once, after its settings are filled in  |

One browser file: `pnpm e2e play`. Browser tests use a separate database whose name ends in `_e2e`. Lighthouse: `npx @lhci/cli autorun` after `pnpm build`.

## What the tests cover

| Level    | Where                  | What                                                                                                                                                 |
| -------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rules    | `packages/shared/test` | Word repetition, streak, levels, typing judge, `normalizeUz`, dates and numbers, moderation                                                          |
| Database | `packages/db/test`     | Every function that changes data, on a real PostgreSQL: parallel and repeated requests, limits, the rights of each role                              |
| Realtime | `apps/realtime/test`   | Socket clients play whole matches; reconnect, timeouts, flood                                                                                        |
| Browser  | `apps/web/e2e`         | Whole flows of visitors, students and staff; every page at six widths and in four looks with axe; console errors; at most 200 KB of first JavaScript |

## Going live

1. Set `APP_URL`, `DATABASE_URL`, `SESSION_SECRET`, storage and `REALTIME_URL` in the environment. `APP_URL` is fixed at build time.
2. `pnpm db:migrate`, then `pnpm --filter @voyage/db admin`.
3. Replace the samples: terms, privacy text, courses, prices, pictures (docs/ASSETS.md) and audio.
4. Leave `PAYMENT_PROVIDER` empty until a real provider is connected: the test provider refuses to start on a public address.

## Documents

[Architecture](docs/ARCHITECTURE.md), [assumptions](docs/ASSUMPTIONS.md), [pictures and audio](docs/ASSETS.md), [economy](docs/ECONOMY.md), [security and personal data](docs/SECURITY.md), [content guide for teachers (Uzbek)](docs/CONTENT-GUIDE.md), [final report](docs/REPORT.md).
