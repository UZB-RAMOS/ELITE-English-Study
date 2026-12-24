import { env } from '../env';
import { log } from '../log';

export interface Mail {
  /** Who the message is for. Accounts have no mail address, so a real adapter must ask the school where to send it. */
  userId: string;
  subject: string;
  text: string;
}
export interface MailProvider {
  send: (mail: Mail) => Promise<void>;
}
/** Nothing is sent. The log keeps the subject only, never the text. */
const mock: MailProvider = {
  send: async ({ userId, subject }) => log.info('Mail adapter (mock): nothing was sent', { userId, subject }),
};
export const mail = (): MailProvider | null => (env().MAIL_PROVIDER === 'mock' ? mock : null);
