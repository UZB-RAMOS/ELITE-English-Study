/** Apart from the message schemas, so the browser does not download the validator for four words. */

/** One Socket.IO event in each direction. The server validates every client message. */
export const CLIENT_EVENT = 'say';
export const SERVER_EVENT = 'state';
/** Reasons the browser must not answer with a reconnect. */
export const CLOSED_ELSEWHERE = 'elsewhere';
export const CLOSED_FLOOD = 'flood';
