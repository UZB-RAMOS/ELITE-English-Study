'use client';
import { useState } from 'react';
import type { ApiResult } from './client-api';

/** One running request of a form: whether it is on its way and how it ended. */
export const useRequest = <T>() => {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<ApiResult<T> | null>(null);
  const run = async (job: () => Promise<ApiResult<T>>): Promise<ApiResult<T>> => {
    setPending(true);
    const answer = await job();
    setResult(answer);
    setPending(false);
    return answer;
  };
  return { pending, result, run, clear: () => setResult(null) };
};
