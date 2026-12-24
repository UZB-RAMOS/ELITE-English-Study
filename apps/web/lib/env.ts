import { z } from 'zod';

const optional = z.string().trim().min(1).optional().catch(undefined);

const isLocal = (url: string) => /^(localhost|127\.0\.0\.1|\[::1\]|.+\.(localhost|test))$/.test(new URL(url).hostname);

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    SESSION_SECRET: z.string().min(32),
    APP_URL: z.url({ protocol: /^https?$/ }),
    DEFAULT_LOCALE: z.enum(['uz', 'ru', 'en']).default('uz'),
    REDIS_URL: optional,
    /** Uploaded files. Relative paths start at the folder the server runs in. */
    STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
    STORAGE_DIR: z.string().min(1).default('../../.data/uploads'),
    S3_BUCKET: optional,
    S3_REGION: z
      .string()
      .trim()
      .default('')
      .transform((value) => value || 'us-east-1'),
    /** Empty for Amazon S3 itself. */
    S3_ENDPOINT: z
      .url({ protocol: /^https?$/ })
      .optional()
      .catch(undefined),
    S3_ACCESS_KEY_ID: optional,
    S3_SECRET_ACCESS_KEY: optional,
    TELEGRAM_BOT_TOKEN: optional,
    /** Without the @ sign. */
    TELEGRAM_BOT_USERNAME: optional,
    TELEGRAM_CHANNEL_URL: z
      .string()
      .regex(/^https:\/\/t\.me\/\w{4,32}$/)
      .optional()
      .or(z.literal('').transform(() => undefined)),
    /** Only for a self-hosted Bot API server. */
    TELEGRAM_API_URL: z
      .string()
      .trim()
      .default('')
      .transform((value) => value.replace(/\/$/, '') || 'https://api.telegram.org'),
    /** Address of apps/realtime as the browser sees it. Battle, live races and the live quiz say so when it is missing. */
    REALTIME_URL: z
      .url({ protocol: /^https?$/ })
      .optional()
      .catch(undefined),
    /** Comma separated. `mock` moves no money, so it starts only on a local address. */
    PAYMENT_PROVIDER: z
      .string()
      .default('')
      .transform((value) =>
        value
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
      ),
    /** Language model of the tutor. Empty: the panel says that it is not configured. `mock` answers with a marked test text. */
    LLM_PROVIDER: z.enum(['', 'anthropic', 'mock']).default(''),
    LLM_API_KEY: optional,
    LLM_MODEL: z
      .string()
      .trim()
      .default('')
      .transform((value) => value || 'claude-opus-5-5'),
    /** `mock` gives a repeatable demo score. Empty: only teachers grade speaking. */
    SPEECH_PROVIDER: z.enum(['', 'mock']).default('mock'),
    /** `mock` only writes to the log that a message would be sent. */
    MAIL_PROVIDER: z.enum(['', 'mock']).default('mock'),
    SCAN_PROVIDER: z.enum(['', 'mock']).default('mock'),
    /** 1 when the database holds an invented school (`pnpm showcase`): every page behind the sign-in then says so. */
    SAMPLE_DATA: z
      .string()
      .default('')
      .transform((value) => value === '1'),
    /** ASSUMPTION: teachers see only how often the tutor is used until the school decides otherwise. */
    TUTOR_TRANSCRIPTS: z
      .string()
      .default('')
      .transform((value) => value === '1'),
  })
  .refine(({ PAYMENT_PROVIDER, APP_URL }) => !PAYMENT_PROVIDER.includes('mock') || isLocal(APP_URL), {
    path: ['PAYMENT_PROVIDER'],
    message: 'the mock provider is allowed only on a local address',
  })
  .refine(({ LLM_PROVIDER, APP_URL }) => LLM_PROVIDER !== 'mock' || isLocal(APP_URL), {
    path: ['LLM_PROVIDER'],
    message: 'the mock model is allowed only on a local address',
  })
  .refine(({ LLM_PROVIDER, LLM_API_KEY }) => LLM_PROVIDER !== 'anthropic' || LLM_API_KEY, {
    path: ['LLM_API_KEY'],
    message: 'needed by LLM_PROVIDER=anthropic',
  })
  .refine((value) => value.STORAGE_DRIVER !== 's3' || (value.S3_BUCKET && value.S3_ACCESS_KEY_ID && value.S3_SECRET_ACCESS_KEY), {
    path: ['STORAGE_DRIVER'],
    message: 's3 needs S3_BUCKET, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY',
  })
  .refine((value) => Boolean(value.TELEGRAM_BOT_TOKEN) === Boolean(value.TELEGRAM_BOT_USERNAME), {
    path: ['TELEGRAM_BOT_USERNAME'],
    message: 'the bot needs both TELEGRAM_BOT_TOKEN and TELEGRAM_BOT_USERNAME',
  });
export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

/** Validated once. instrumentation.ts calls it at startup, so a bad configuration stops the server immediately. */
export const env = (): Env => {
  if (cached) return cached;
  const result = schema.safeParse(process.env);
  if (!result.success) {
    const names = result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');
    throw new Error(`Invalid environment variables. ${names}`);
  }
  cached = result.data;
  return cached;
};
