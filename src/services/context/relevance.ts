import { ChatMessage } from '../inference/types';
const IMPORTANT = /(decision|prefer|constraint|task|code|remember|must)/i;
export function rankRelevant(messages: ChatMessage[]): ChatMessage[] {
  return [...messages].sort((a, b) => Number(IMPORTANT.test(b.content)) - Number(IMPORTANT.test(a.content)));
}
