# Architecture

| Part              | What it is                                                                                                 |
| ----------------- | ---------------------------------------------------------------------------------------------------------- |
| `apps/web`        | Next.js App Router: all pages, the JSON API, background jobs. Port 3100                                    |
| `apps/realtime`   | Node and Socket.IO: Battle, live races, live quiz. Owns timers and scores. Port 4100                       |
| `packages/db`     | Prisma schema and every function that changes data. Both applications write only through it                |
| `packages/shared` | Pure rules without a database: brand, economy settings, repetition, typing judge, formats, message schemas |

## A request

`api()` in `apps/web/lib/api.ts` wraps every route handler. In this order: origin of the request, session, role, rate limit, Zod validation, the handler. Who owns the object is decided inside the function of `packages/db`, in the same transaction as the change.

Every answer has one of two shapes: `{ ok: true, data }` or `{ ok: false, error: { code, message, fields? } }`. `message` is already in the reader's language. The typed client (`callRoute<typeof POST>` in `lib/client-api.ts`) takes the body and answer types from the handler itself. Exceptions are files, the assistant's stream and the webhooks of other companies.

Pages are server components that read the database directly. Browser code is limited to what a person operates. TanStack Query keeps notifications and wallet history; the sign-in form uses react-hook-form with Zod, other forms use native validation plus the same server schema.

## Money of the game

`LedgerEntry` is append-only and has a unique idempotency key. `Balance` is a cache of its sum and cannot go below zero. A nightly job compares both. See [ECONOMY.md](ECONOMY.md).

## Realtime

The browser asks the site for nothing secret: the socket carries the same session cookie, and the service checks it against the database. Every message is validated by `packages/shared/src/realtime.ts`. The server sends the whole state after a reconnect. Matches live in the memory of one process, so run **one** instance of the realtime service.

## Adapters

| Adapter                       | Mock                                                                    | Real one                                                        |
| ----------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------- |
| Payments `lib/payments`       | `mock`: a signed webhook of our own; only on a local address            | None. Implement `PaymentProvider` from the merchant's documents |
| Tutor `lib/assistant`         | `mock`: answers marked as demo                                          | `anthropic`, written but not tried with a real key              |
| Speech `lib/providers`        | `mock`: a repeatable score marked “demo”; a teacher's grade always wins | None                                                            |
| Mail `lib/providers`          | `mock`: a log line without the text                                     | None                                                            |
| Virus scan `lib/providers`    | `mock`: refuses only the public EICAR test file                         | None                                                            |
| Telegram `lib/telegram.ts`    | Off without a token; tests use `e2e/fake-telegram.ts`                   | Bot API, not tried with a real bot                              |
| Storage `lib/storage-drivers` | `local` folder                                                          | `s3`, tried only against a small test server                    |

To connect a payment company: implement `checkout` and `verify`, register it in `lib/payments/index.ts`, add its keys to `lib/env.ts`, and give the company `https://<host>/api/payments/webhook/<key>`.

## Background jobs

They run inside the web process and are safe to run twice, because each run is recorded by name and period: season end, nightly comparison of balances, tuition reminders on days 1, 6 and 11 (or the days of the branch), Premium, events, daily words by Telegram, erasing old recordings.

## Design

Four designs (`data-theme`) and light, dark or system (`data-mode`) are CSS variables in `apps/web/styles/themes.css`. No component names a colour or a font. `pnpm contrast` checks 43 colour pairs in each of the eight looks.

**The main design (`ELITE`) is Swiss Design on a bento grid**, since 2026-12-23. The rules:

- **The colours are those of the logo**, measured on the original picture: warm black `#161213` and gold from `#b78e61` to `#efc68c`. Neutrals are mixed from the same two (ivory in light, black in dark), so there is no cold grey. Success, warning and danger keep a green, an amber and a red of the same warmth, because they carry a meaning.
- A page is a grid of flat tiles, 12 px apart, on an ivory or black ground. No shadows and no gradients. `.tile` is a cell, `.card` is a quiet cell inside the application.
- Five posters (`poster-gold`, `-bronze`, `-cream`, `-umber`, `-ink`) turn a tile into one solid colour. Each sets `--tile`, `--on-tile`, `--tile-deep` and `--tile-accent`, and everything inside follows, 3D models included. `posterOf(number)` in `lib/steps.ts` gives every section its colour; `lib/sections.ts` ties a section to its number and address.
- One typeface, Golos Text, very large and tight for titles (`.display-hero`, `.display-2`, `.page-title`). Phonetic signs, ʻ and ʼ come from two small pieces of Noto Sans in `styles/fonts` (`scripts/fonts.py` cuts them; 22 KB instead of 200).
- Signs explain themselves, since 2026-12-25. An outline icon always stands beside its word and has a gold body under its lines (`components/ui/duo.tsx`). Days in a row, coins, points and bolts have one coloured sign each (`glyphs.tsx`), and an amount is always the sign, the number and the word (`coins.tsx`, `counter-chip.tsx`): never a bare number beside a sign.
- The Uzbek texts use everyday words: “ball” and not XP, “ketma-ket kun” and not “seriya”, “bellashuv” and not Battle, “soʻz/daq” and not WPM. The code keeps its own names (`XP`, `battle`, `streak`).
- One gold action per page (`btn-sun`), black buttons for the rest (champagne in dark), `btn-poster` on coloured tiles.

The other designs set text in Noto Sans; headings are Nunito in NEON and Tiny5 in PIXEL. All fonts are served from the site.

**3D.** `components/three` builds an open book whose letters fly together into words, ten models (one for each section of practice and one for the certificate), stairs of books for the levels and the school emblem in gold with three.js; there are no model files. The letters are cut from the outlines of Golos Text (`letters.ts`), Latin and Russian, so the book can write the name of a visitor. The emblem is cut from the outline of the logo (`emblem-shape.ts`). `ModelView` shows one on a tile. A web worker (`worker.ts`, reached through `remote.ts`) loads the library and draws on an `OffscreenCanvas`, so the page itself never waits for a frame. It starts after the page is ready, and only when the tile is near the window. A scene off the screen draws nothing. A device without a graphics card or `OffscreenCanvas`, with data saving on, or too slow even with fewer pixels keeps the picture. Every tile shows its picture first (`public/steps/*.webp`, `public/brand/*.webp`): it is the same model, photographed in Blender with the camera of the live scene (`pnpm art:3d`). The scene opens in exactly that position and fades in above it, so a tile is never empty and nothing jumps.

**Pictures.** Characters, clothes, covers, medals and the moving fox are models built by code in `scripts/blender` and photographed with Cycles; [ASSETS.md](ASSETS.md) describes the way from the model to the file. A hero (`components/hero`) is a stack of transparent pictures in the order of `lib/hero-layers.ts`. The fox (`components/ui/mascot.tsx`) moves for four seconds and stops; with reduced motion only the still picture is loaded.

**Motion.** `components/motion` brings tiles and the words of headlines in from the sides as they come into view, over a short way (at most 11rem) so that words never cross, and two rows of English phrases slide in opposite directions. Only `transform` and `opacity` move. With reduced motion, or without scripts, everything stands in its place from the start.

**Screens.** The layout itself changes, not only its size:

| Screen                | Front page                                                                              | Inside                                                                 |
| --------------------- | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Phone, under 768      | Model above the headline, chips to swipe, menu under the thumb (`public-dock.tsx`)      | One column, menu under the thumb                                       |
| Tablet, 768 to 1023   | Centred headline above the model, two tiles under it, a table of ten formats            | Narrow bar of icons, cells in pairs                                    |
| Laptop, 1024 to 1535  | Headline beside the model, a list of topics beside the task, the formats as a tall list | Full menu, the suggested exercise beside the lesson and the next class |
| Large, 1536 and wider | A third column with the level check and Telegram                                        | Exercise, lesson, class and the daily trio together in one view        |

**Mini-lesson.** `components/landing/taster.tsx` with the content of `packages/shared/src/taster.ts`: listen, choose a meaning, order words, type, speak, reply. It needs no account, sends nothing and saves nothing; the voice stays in the browser (`lib/use-recorder.ts`). The level check on the front page is a ladder of ten gaps that stops at the first miss; it says openly that the full test has 25 questions.

**Telegram.** `lib/contact.ts` builds every link to the account of the school. A draft text is filled in, and nothing is sent until the visitor presses the button in Telegram.

## Staff section

Two windows with different jobs, both filled only with numbers from the database:

| Window                              | Address       | For whom                                                                                              | What it is for                                                                                                                                               |
| ----------------------------------- | ------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Admin panel                         | `/admin`      | Super administrator (whole school), branch administrator (own branch), teacher (own groups, no money) | Waiting work, income, active students, lessons of today, debts, attendance by group, new students, last actions                                              |
| Front desk (“Administrator oynasi”) | `/admin/desk` | Super and branch administrators; a branch administrator lands here after signing in                   | Find a student by name, login or phone; card with the debt, timetable, payments and receipts; take a payment; open an account; give a new login and password |

- `lib/admin/menu.ts` is the only list of screens and roles. The side menu, the phone menu and the numbers of waiting work come from it. Each page checks the role again with `requireUser`, and each API address with `roles`.
- `packages/db/src/office.ts` holds the money and timetable rules: debts, reminders (one a day for a student, with the same key as the automatic ones), income by month, the next free login of each role and moving a lesson (the group and the teacher must be free, marked lessons stay).
- `TableCard` draws a table as a list of sheets when its place is narrower than 40rem. `ColumnChart` shows one measure, is read with the pointer or the arrow keys, and never has two scales.

## Languages

- Texts are in `apps/web/messages/{uz,ru,en}.json`. A missing text falls back to Uzbek and never shows its key. `pnpm i18n:check` fails on a missing, unused or differently filled text and on a wrong apostrophe.
- Content has a column for each language (`titleUz`, `titleRu`, `titleEn`). English learning material is only in English.
- Chrome has no Uzbek dates and numbers, so `packages/shared/src/format.ts` writes them. A day starts at 00:00 in Tashkent.

## Speed

First JavaScript is at most 200 KB per page (tested). The 3D library, the socket library, the tutor panel and the games load when they are needed. Pictures go through `next/image` (AVIF, WebP). Audio supports range requests.

The service worker keeps the shell, today's flashcards and the last lesson for reading without a connection, and forgets the last two at sign-out.

## Decisions that are easy to miss

- A lesson without a quiz never blocks the next one.
- Coins of a lesson follow the best score: a better retry pays only the difference. XP is paid once.
- Practice against the bot pays nothing and does not count for the daily trio.
- A page that refuses a stranger may answer with status 200, because it streams; it then contains only “not found”. API answers have exact status codes.
- Pages under `app/(app)` return `<NotFoundTile />` instead of calling `notFound()`. An error thrown into a page that is already being sent meets a fault of React 19 and, now and then, the answer never ends. ESLint keeps the call out of that folder; `components/ui/not-found-tile.tsx` has the details.
- A section switched off by a super administrator disappears from the menu and its API answers 503. Other processes follow within 15 seconds.
