import { buildSystemInstruction } from '../../utils/systemInstruction';
import { streamCloud } from './cloudProvider';
import { streamOffline } from './browserProvider';
import { StreamChatInput } from './types';

export async function routeChat(input: StreamChatInput) {
  if (input.settings.offlineMode) return streamOffline(input);

  const instruction = buildSystemInstruction({
    tone: input.settings.tone,
    answerLength: input.settings.answerLength,
    reasoningMode: input.settings.reasoningMode,
    strictDocs: input.settings.strictDocs,
  });

  if (input.settings.reasoningMode === 'deep') {
    const draft = await streamCloud({ ...input, onToken: () => undefined }, instruction + ' Produce a draft first.');
    const critique = await streamCloud({ ...input, onToken: () => undefined, userText: `Critique this draft:\n${draft.text}` }, instruction);
    return streamCloud({ ...input, userText: `Improve this answer using critique:\nDraft:${draft.text}\nCritique:${critique.text}` }, instruction);
  }
  return streamCloud(input, instruction);
}
