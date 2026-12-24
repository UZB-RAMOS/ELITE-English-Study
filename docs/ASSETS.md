# Pictures and audio

Every file below exists. The logo is the school's own. Every other picture is **original work made for this site**: models built by code and photographed in Blender. To use another picture, save it under the same name; nothing else changes. `pnpm art` recognises a replaced file by its hash and never draws over it.

Status words: **studio** (our own model, photographed in Blender), **real** (supplied by the school).

## How the pictures are made

`pnpm art:3d` runs three steps. It needs Blender 5.3 (`BLENDER` holds the path of the program when it is not on the PATH) and takes about 25 minutes with a graphics card.

| Step              | What it does                                                                                                                                                                               |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm art:models` | Takes the 3D models of the site (`components/three`) out of a browser as `.glb`, with their cameras, and turns the icons (`scripts/art/icons.ts`) into height maps for the badges          |
| `pnpm art:render` | Photographs everything. `pnpm art:render scenes course-a1` takes a single picture. Sources: `apps/web/scripts/blender/*.py`; the studio with its lamps and materials is `kit.py`           |
| `pnpm art`        | Cuts the clothes of the heroes into layers, makes the moving fox, scales everything and writes it to `public`. Without the photographs in `.data/blender/out` it only draws the logo files |

Because a picture and its live model are the same thing, the picture stands in a 3D tile from the first moment and the model takes over without a jump. After a change raise the number in `images.qualities` (`next.config.ts`) and the names of the stores in `public/sw.js`, or browsers keep showing the old picture.

A hero is a stack of pictures of the same size: background, figure, garments. Blender photographs each garment twice, alone and on the figure; the difference is its shadow (`scripts/art/clothes.ts`). The order of the layers is in `lib/hero-layers.ts`. A new garment needs a model in `heroes.py`, a row in `packages/shared/src/hero.ts` and one run; a test looks for missing files.

The logo came as a picture of 640×640 (`apps/web/scripts/art/logo/original.jpg`). Its outline was traced, so it stays sharp at any size. If the designer still has the vector file, use it instead. Two lighter drawings serve small sizes, where the thin lines would vanish: `logo-mark.svg` in the menu and `app/icon.svg` in the browser tab.

| Path                                                                                        | Purpose                                                            | Size                   | Status |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ---------------------- | ------ |
| `public/brand/logo-full.svg`                                                                | The whole logo on its dark ground                                  | SVG                    | real   |
| `public/brand/logo-words.svg`                                                               | ELITE, the line and English Study Centre; foot of the public pages | SVG                    | real   |
| `public/brand/logo-mark.svg`, `app/icon.svg`                                                | Menu and sign-in page; browser tab                                 | SVG                    | real   |
| `public/brand/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`                        | App icon                                                           | 192, 512               | real   |
| `public/brand/emblem.webp`                                                                  | Emblem in gold                                                     | 1000×1000, transparent | studio |
| `public/brand/og-image.png`                                                                 | Preview in messengers                                              | 1200×630               | studio |
| `public/brand/book.webp`, `book-oops.webp`, `stairs.webp`                                   | Open book with a word; stairs of the levels                        | 1000×1000, transparent | studio |
| `public/steps/step-01.webp` … `step-10.webp`                                                | Ten steps                                                          | 1200×1200, transparent | studio |
| `public/mascot/fox-{happy,thinking,cheer,sad,sleep,wave}.webp`                              | Fox poses                                                          | 720×720, transparent   | studio |
| `public/mascot/fox-{pose}-loop.webp`                                                        | The same poses in motion, two seconds, played twice                | 320×320, transparent   | studio |
| `public/hero/{character}/{plain,garment}.webp`, `-s.webp`                                   | Six heroes and their clothes in layers                             | 600×720 and 240×288    | studio |
| `public/hero/bg/{background}.webp`, `-s.webp`                                               | Seven backgrounds                                                  | 600×720 and 240×288    | studio |
| `public/courses/{kids,a1,a2,b1,b2,c1,speaking,grammar,vocabulary}.webp`                     | Course covers                                                      | 1280×720               | studio |
| `public/games/{word-guess,word-match,spelling-bee,hangman,sentence-builder,live-quiz}.webp` | Game cards                                                         | 800×500                | studio |
| `public/badges/badge-{key}.webp`, 24 files                                                  | Medals for achievements                                            | 512×512, transparent   | studio |
| `public/shop/{sku}.webp`, 7 files                                                           | Stickers, themes, streak shield                                    | 800×800                | studio |
| `public/empty/{no-lessons,no-homework,no-results,offline,404,500}.webp`                     | Empty and error pages                                              | 640×480, transparent   | studio |
| `public/certificates/template.png`                                                          | Certificate background                                             | 3508×2480              | studio |

Badges have one file per key; the keys are in `packages/shared/src/achievements.ts`. The frames around an avatar are line drawings in `apps/web/art/frames.ts`.

## Rules for real pictures

- Only pictures the school owns or has a licence for. No characters from films or games, no brands, no photos of real people, no space-agency logos.
- The same size and a transparent background where the table says so. `next/image` turns them into AVIF and WebP.
- Descriptions for screen readers come from the texts, not from the file.

## Audio

79 WAV files in `public/audio/{landing,lessons,practice,typing,words}` are **SAMPLE** recordings made with a Windows voice (`pnpm speech`). They are only for testing. Before the launch the school records a real speaker under the same names; `pnpm speech` never overwrites an existing file. Without a file the site reads the text with the browser's voice, and every recording has a transcript.
