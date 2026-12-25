# Security and personal data

The platform is used by children. It stores as little as it can, and the server decides everything that matters.

## Accounts

- One sign-in page for every role: a login (for a student it is the ID) or a phone number, and a password. The choice “who is signing in” only explains what will open; the role comes from the account. Passwords are Argon2id hashes. An unknown login takes as long as a wrong password.
- Lockout grows: 5 tries in 5 minutes, 10 in an hour, 20 in a day.
- The session is a random value in an `HttpOnly`, `SameSite=Lax`, `Secure` (on HTTPS) cookie; the database keeps only its hash. Sessions can be ended on all devices.
- Accounts are made by administrators: the head administrator for every role, a branch administrator for students, parents and teachers of the own branch. They choose the login and the password or take the ones offered (`packages/db/src/staff.ts`).
- A handed-out password is shown once, is never written to the log, and must be replaced by a different one at the first sign-in.
- Forgotten password or a new login: an administrator gives a new pair, and every open session of that account ends at once. There is no e-mail.

## Every request

- Origin check on every write (CSRF), Zod on every body, a rate limit for each account and route: tighter for sign-in, uploads, the tutor and purchases.
- Object rules are in `packages/db`, in the same transaction as the change: a student reads only their own work, recordings and ledger; a teacher only their groups; a branch administrator only their branch; a parent only their child, read-only. Tests: `packages/db/test` function by function, `apps/web/e2e/access.spec.ts` over HTTP.
- Content-Security-Policy with a nonce for each request, `frame-ancestors 'none'`, `nosniff`, a strict referrer policy. Private pages are `no-store` and `noindex`.
- Logs are JSON lines with a request id. Passwords, tokens, cookies and payment bodies are never written.
- Every staff action goes to the audit log (who, what, when, before and after). Destructive actions ask for the name to be typed.

## Files

- Size and type allowlist; the type is read from the content, not from the name. Pictures are re-encoded with sharp, which also removes their metadata. 40 MB for homework, 10 MB and 120 s for a voice.
- Virus scan hook: `SCAN_PROVIDER=mock` refuses only the EICAR test file. A real scanner has to be connected before the launch.
- Random storage keys that start with the owner's id. Files are never executed and never public: they are served by our own route, with a signed link that expires, after the owner check. Audio supports range requests.

## Children

- No chat between students. Battle has only ready-made emotions. Blog comments are at most 100 characters.
- Phone numbers, e-mail addresses, @names, links to unknown sites and rude words (Uzbek, Russian, English; the school extends the list) stop a text or send it to a teacher. Posts of the KIDS track always wait for a teacher. Every post has a report button.
- Public pages show only the display name the student chose (initial, initials or a nickname), never contacts.
- Microphone: an explicit consent box before the first recording. Recordings are heard by the student, their teachers and administrators, and are erased after 90 days.
- Parental consent is a mark in the profile that staff set (ASSUMPTION: the policy text comes from the school).
- The tutor refuses topics outside learning, never asks for personal data and is limited per day. Teachers see how often it is used, not the text.

## Personal data

| Data                                 | Why                       | Who sees it                                 | How long                       |
| ------------------------------------ | ------------------------- | ------------------------------------------- | ------------------------------ |
| Surname, name, login                 | Account, attendance       | Staff; other students see the display name  | Until erased                   |
| Phone (optional)                     | Sign-in, contact by staff | Administrators                              | Until erased                   |
| Lessons, tests, homework, attendance | Teaching                  | The student, parents, staff of the group    | Until erased                   |
| Voice recordings                     | Speaking practice         | The student, their teachers, administrators | 90 days                        |
| Coins, purchases, payments           | Accounting                | The student, parents, staff                 | Kept; erasing removes the name |
| Questions to the tutor               | Continuing a conversation | The student                                 | The student can clear them     |
| Telegram number of the account       | Messages, sign-in         | Nobody                                      | Until unlinked                 |

- **Export and erase.** A student downloads everything as JSON on the profile page and can ask to be deleted. A super administrator erases: name, login, phone, Telegram, sessions, texts and files are removed; ledger and payment rows stay without a name. Both are written to the audit log.
- Other companies get data only when the school connects them: the language model (the question, without name or login), Telegram (notification text), a payment company (amount and payment number), the S3 storage (files).
- No analytics, advertising or third-party scripts. Fonts are served from the site.

## Payments

Webhooks check a signature and are idempotent. The amount always comes from the server's catalogue, never from the browser or the message. Card data is never seen or stored. The test provider refuses to start on a public address.

## Secrets

Only in the environment. `.env.example` has empty values; `node scripts/setup-env.mjs` creates random secrets for one computer. Before the launch: a real virus scanner, a real payment provider, the school's privacy policy, a lawyer's review.
