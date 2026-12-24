import { fileUrl } from './storage';

/** Samples live in /public, uploaded voices in the private storage. Call it only after the access check of the record. */
export const mediaUrl = (key: string | null): string | null => (key === null ? null : key.startsWith('/') ? key : fileUrl(key));
