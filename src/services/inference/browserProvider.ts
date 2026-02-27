import { buildSystemInstruction } from '../../utils/systemInstruction';
import { MODEL_REGISTRY } from './modelRegistry';
import { OfflineStatus, StreamChatInput } from './types';

let engine: any;
let status: OfflineStatus = {
  installed: false,
  downloading: false,
  progress: 0,
  webgpuAvailable: !!(navigator as Navigator & { gpu?: unknown }).gpu,
};

export function getOfflineStatusInternal() {
  return status;
}

export async function warmupOfflineModelInternal(tier: 'light' | 'balanced' | 'quality', onProgress?: (p: number) => void) {
  if (!(navigator as Navigator & { gpu?: unknown }).gpu) {
    throw new Error('WebGPU is unavailable. Offline model requires WebGPU.');
  }
  const model = MODEL_REGISTRY[tier];
  status = { ...status, downloading: true, progress: 0, tier, modelId: model.id, lastError: undefined };
  try {
    const webllm = await import('@mlc-ai/web-llm');
    engine = await webllm.CreateMLCEngine(model.id, {
      initProgressCallback: (report: { progress: number }) => {
        status = { ...status, progress: Math.round((report.progress || 0) * 100) };
        onProgress?.(status.progress);
      },
    });
    status = { ...status, downloading: false, installed: true, progress: 100 };
  } catch (error) {
    status = { ...status, downloading: false, installed: false, lastError: String(error) };
    throw error;
  }
}

export async function streamOffline(input: StreamChatInput): Promise<{ provider: 'offline'; text: string }> {
  if (!engine) throw new Error('Offline model not installed. Open Settings > System and download a model.');
  const instruction = buildSystemInstruction({
    tone: input.settings.tone,
    answerLength: input.settings.answerLength,
    reasoningMode: input.settings.reasoningMode,
    strictDocs: input.settings.strictDocs,
  });
  const trimmed = input.messages.filter((m) => m.role !== 'system').slice(-16);
  const messages = [
    { role: 'system', content: instruction },
    ...trimmed.map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content })),
    { role: 'user', content: input.userText },
  ];
  const chunks = await engine.chat.completions.create({
    stream: true,
    messages,
    temperature: 0.5,
  });
  let full = '';
  for await (const chunk of chunks) {
    if (input.abortSignal?.aborted) break;
    const token = chunk?.choices?.[0]?.delta?.content || '';
    if (token) {
      full += token;
      input.onToken(token);
    }
  }
  if (!full) throw new Error('Offline model produced empty output.');
  return { provider: 'offline', text: full };
}
