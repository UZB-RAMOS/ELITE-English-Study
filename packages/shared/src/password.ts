/** Without letters and digits that look alike on paper: no i, l, o, 0 and 1. */
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
/** A password to hand out. Its owner must replace it at the first sign-in. */
export const temporaryPassword = () => Array.from(crypto.getRandomValues(new Uint32Array(10)), (value) => ALPHABET[value % ALPHABET.length]).join('');
/** What a member of staff may write instead: it is read aloud and copied by hand, so no spaces. */
export const HANDED_PASSWORD = /^\S{8,64}$/;
