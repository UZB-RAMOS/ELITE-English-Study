# Third-party software

Direct dependencies and their licences, as stated in the installed packages. `pnpm licenses list` shows the whole tree.

## Part of the running platform

| Package                              | Licence    | Used for                                                              |
| ------------------------------------ | ---------- | --------------------------------------------------------------------- |
| next, react, react-dom, next-intl    | MIT        | Pages, translations                                                   |
| three                                | MIT        | 3D models, loaded by a worker only when a model comes near the window |
| radix-ui                             | MIT        | Dialogs, tabs and menus: focus and keyboard behaviour                 |
| lucide-react                         | ISC        | Icons                                                                 |
| react-hook-form, @hookform/resolvers | MIT        | Forms                                                                 |
| @tanstack/react-query                | MIT        | Data that changes while a page is open                                |
| socket.io, socket.io-client          | MIT        | Battle, races and the live quiz                                       |
| @prisma/client, @prisma/adapter-pg   | Apache-2.0 | Database access                                                       |
| pg, @node-rs/argon2, zod, redis      | MIT        | PostgreSQL driver, password hashing, validation, rate limits          |
| sharp                                | Apache-2.0 | Images; contains libvips (LGPL-3.0-or-later) as a separate library    |
| @aws-sdk/client-s3                   | Apache-2.0 | Optional file storage                                                 |
| @anthropic-ai/sdk                    | Apache-2.0 | Optional English Tutor                                                |

## Fonts (SIL Open Font License 1.1)

Golos Text, Noto Sans, Noto Sans Mono, Nunito and Tiny5 from the Fontsource packages. `styles/fonts` holds two small pieces of Noto Sans cut by `scripts/fonts.py`. The 3D letters (`components/three/letters.ts`) are outlines of Golos Text, cut by `scripts/letters.py`; they are a shape in a picture, not a font file.

## Development only

@playwright/test, prisma, typescript (Apache-2.0); @axe-core/playwright (MPL-2.0); embedded-postgres, esbuild, eslint, eslint-config-next, prettier, tailwindcss, tsx, vitest (MIT).

## Own work

3D models, the fox, course covers, badges, shop items, lesson texts, questions, stories and sounds were made for this project. The sample recordings were spoken by a Windows voice. The logo belongs to the school. No logos, characters or brand names of other companies are used.
