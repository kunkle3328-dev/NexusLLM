import { ChatMessage } from '../inference/types';

export function trimByBudget(messages: ChatMessage[], offline: boolean): ChatMessage[] {
  return messages.slice(-(offline ? 16 : 40));
}
