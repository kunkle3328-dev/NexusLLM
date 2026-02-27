import { ChatMessage } from '../inference/types';
import { rankRelevant } from './relevance';
import { summarizeLocal } from './summarizer';
import { trimByBudget } from './tokenBudget';

export function buildContext(messages: ChatMessage[], offline: boolean, memoryPins: string[], priorSummary?: string) {
  const trimmed = trimByBudget(messages, offline);
  const relevant = rankRelevant(trimmed).slice(0, offline ? 8 : 16);
  const summary = priorSummary || summarizeLocal(messages.slice(0, -relevant.length));
  return {
    summary,
    messages: [...relevant],
    memoryBlock: memoryPins.join('\n'),
  };
}
