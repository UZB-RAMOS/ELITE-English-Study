import { readEnvelope, type ApiResult } from './client-api';

export interface Uploaded {
  key: string;
  url: string;
}
/** Sends one file as the raw request body and reports the progress in percent. The server checks the real type. */
export const uploadFile = (file: Blob, purpose: 'image' | 'audio' | 'work', onProgress?: (percent: number) => void): Promise<ApiResult<Uploaded>> =>
  new Promise((resolve) => {
    const request = new XMLHttpRequest();
    request.open('POST', `/api/files?purpose=${purpose}`);
    request.responseType = 'json';
    request.upload.onprogress = (event) => event.lengthComputable && onProgress?.(Math.round((event.loaded / event.total) * 100));
    request.onload = () => resolve(readEnvelope<Uploaded>(request.response));
    request.onerror = () => resolve({ ok: false, code: 'OFFLINE' });
    request.send(file);
  });
