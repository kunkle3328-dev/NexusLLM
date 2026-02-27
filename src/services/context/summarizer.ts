import { ChatMessage } from '../inference/types';
export function summarizeLocal(messages: ChatMessage[]): string {
  return messages.slice(-10).map((m) => `${m.role}: ${m.content.slice(0, 120)}`).join('\n');
}
