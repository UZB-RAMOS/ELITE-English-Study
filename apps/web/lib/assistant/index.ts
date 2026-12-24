import { env } from '../env';
import { anthropicProvider } from './anthropic';
import { mockLLM } from './mock';
import type { LLMProvider } from './provider';

/** Null means that the school has not connected a model; the panel then says so instead of pretending to answer. */
export const assistantProvider = (): LLMProvider | null => ({ '': null, anthropic: anthropicProvider, mock: mockLLM })[env().LLM_PROVIDER];
