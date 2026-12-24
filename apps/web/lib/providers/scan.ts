import { env } from '../env';

export interface VirusScanner {
  isClean: (data: Buffer) => Promise<boolean>;
}
/** The public EICAR test text, split so that this file itself is not reported by antivirus programs. */
const EICAR = Buffer.from(['X5O!P%@AP[4\\PZX54(P^)7CC)7}$', 'EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*'].join(''));
/** A placeholder for ClamAV or a cloud scanner: it recognises only the standard test file. */
const mock: VirusScanner = { isClean: async (data) => !data.includes(EICAR) };
const off: VirusScanner = { isClean: async () => true };
export const scanner = (): VirusScanner => (env().SCAN_PROVIDER === 'mock' ? mock : off);
