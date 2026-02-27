import { ChatMessage, StreamChatInput } from './types';

function toGeminiContents(messages: ChatMessage[]) {
  return messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));
}

export async function streamCloud(input: StreamChatInput, systemInstruction: string): Promise<{ provider: 'cloud'; text: string }> {
  const apiBase = input.settings.proxyApiUrl || import.meta.env.VITE_PROXY_API_URL;
  const apiKey = input.settings.cloudApiKey || import.meta.env.VITE_GEMINI_API_KEY;
  const endpoint = apiBase
    ? `${apiBase.replace(/\/$/, '')}/gemini`
    : `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;

  if (!apiBase && !apiKey) throw new Error('Cloud API key missing. Provide VITE_GEMINI_API_KEY or Settings API key.');

  const res = await fetch(endpoint, {
    method: 'POST',
    signal: input.abortSignal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: toGeminiContents([...input.messages, { id: 'live-user', role: 'user', content: input.userText, createdAt: Date.now() }]),
      generationConfig: { temperature: 0.4 },
    }),
  });
  if (!res.ok) throw new Error(`Cloud inference failed (${res.status}): ${await res.text()}`);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p: { text: string }) => p.text).join('') || '';
  if (!text) throw new Error('Cloud provider returned empty response.');
  for (const t of text.split(/(\s+)/)) input.onToken(t);
  return { provider: 'cloud', text };
}
