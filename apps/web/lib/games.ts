import type { SavedGame } from '@voyage/db';
import { mediaUrl } from './media';

/** The stored state keeps a storage key; the browser needs an address. */
export const gameForBrowser = <T extends SavedGame>(game: T): T =>
  game.view.hint ? { ...game, view: { ...game.view, hint: { ...game.view.hint, audio: mediaUrl(game.view.hint.audio) } } } : game;
