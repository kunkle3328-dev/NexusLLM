import { useEffect, useMemo, useRef, useState } from 'react';
import { buildContext } from './services/context/buildContext';
import { chunkText } from './services/knowledge/chunking';
import { retrieveTopK } from './services/knowledge/retriever';
import { listDocs, saveDoc } from './services/knowledge/vectorStore';
import { getOfflineStatus, streamChat, warmupOfflineModel } from './services/inference';
import { batterySaverSignal, getSuggestedTier } from './services/inference/deviceProfile';
import { AppSettings, ChatMessage, SessionData } from './services/inference/types';
import { MODEL_REGISTRY } from './services/inference/modelRegistry';
import { safeLoadJSON, safeSaveJSON } from './utils/safeStorage';
import { speak, stopSpeaking } from './services/voice/ttsRouter';

const SETTINGS_KEY = 'nexus.settings';
const SESSION_KEY = 'nexus.session';

const defaultSettings: AppSettings = {
  offlineMode: false,
  offlineTier: getSuggestedTier(),
  devLogging: false,
  reasoningMode: 'fast',
  answerLength: 'normal',
  tone: 'professional',
  strictDocs: false,
};

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => safeLoadJSON(SETTINGS_KEY, defaultSettings));
  const [session, setSession] = useState<SessionData>(() =>
    safeLoadJSON(SESSION_KEY, { id: 's1', title: 'New chat', messages: [], memoryPins: [] }),
  );
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(getOfflineStatus());
  const [error, setError] = useState('');
  const [docs, setDocs] = useState<Array<{ id: string; name: string; chunks: number }>>([]);
  const [showSettings, setShowSettings] = useState(false);
  const [activeTab, setActiveTab] = useState<'chat' | 'library'>('chat');
  const [toolRequest, setToolRequest] = useState<{ name: string; args: string; action: () => void } | null>(null);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    safeSaveJSON(SETTINGS_KEY, settings);
    safeSaveJSON(SESSION_KEY, session);
  }, [settings, session]);

  useEffect(() => {
    listDocs().then((d) => setDocs(d));
    batterySaverSignal().then((low) => {
      if (low) setSettings((s) => ({ ...s, offlineTier: 'light', reasoningMode: 'fast' }));
    });
  }, []);

  const visibleMessages = useMemo(() => session.messages.slice(-60), [session.messages]);

  async function sendMessage() {
    setError('');
    if (!text.trim() || busy) return;
    const offline = settings.offlineMode;
    const offlineState = getOfflineStatus();
    if (offline && !offlineState.installed) {
      setError('Offline model not installed. Open Settings → System and download first.');
      setShowSettings(true);
      return;
    }
    const user: ChatMessage = { id: crypto.randomUUID(), role: 'user', content: text, createdAt: Date.now() };
    setSession((s) => ({ ...s, messages: [...s.messages, user] }));
    setText('');
    setBusy(true);
    const assistantId = crypto.randomUUID();
    setSession((s) => ({ ...s, messages: [...s.messages, { id: assistantId, role: 'assistant', content: '', createdAt: Date.now() }] }));
    const ac = new AbortController();
    abortRef.current = ac;

    try {
      const grounded = settings.strictDocs ? await retrieveTopK(user.content, 4) : [];
      const context = buildContext(session.messages, settings.offlineMode, session.memoryPins, session.summary);
      const sourceText = grounded.length
        ? `\n\nSources:\n${grounded.map((g) => `- ${g.title}: ${g.text.slice(0, 200)}`).join('\n')}`
        : '';
      const result = await streamChat({
        session,
        messages: context.messages,
        userText: user.content + `\n\nSummary:\n${context.summary}\nMemory Pins:\n${context.memoryBlock}` + sourceText,
        settings,
        onToken(token) {
          setSession((s) => ({
            ...s,
            messages: s.messages.map((m) => (m.id === assistantId ? { ...m, content: m.content + token } : m)),
          }));
        },
        abortSignal: ac.signal,
      });
      setSession((s) => ({
        ...s,
        summary: context.summary,
        messages: s.messages.map((m) => (m.id === assistantId ? { ...m, provider: result.provider, citations: grounded.map((g) => g.title) } : m)),
      }));
      speak(result.text).catch((e) => setError(String(e)));
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg);
      setSession((s) => ({
        ...s,
        messages: s.messages.map((m) => (m.id === assistantId ? { ...m, content: `Error: ${msg}` } : m)),
      }));
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }

  async function downloadOfflineModel() {
    try {
      const tier = settings.offlineTier ?? 'light';
      await warmupOfflineModel({ tier, onProgress: (p) => setStatus((s) => ({ ...s, progress: p, downloading: true })) });
      setStatus(getOfflineStatus());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setStatus(getOfflineStatus());
    }
  }

  function runTool(name: string, args: string) {
    setToolRequest({ name, args, action: () => setSession((s) => ({ ...s, messages: [...s.messages, { id: crypto.randomUUID(), role: 'assistant', createdAt: Date.now(), content: `[Tool ${name}] ${args}` }] })) });
  }

  return (
    <div className="min-h-screen max-w-3xl mx-auto p-3 space-y-3">
      <header className="flex gap-2">
        <button className="px-3 py-2 rounded bg-slate-800" onClick={() => setActiveTab('chat')}>Chat</button>
        <button className="px-3 py-2 rounded bg-slate-800" onClick={() => setActiveTab('library')}>Library</button>
        <button className="px-3 py-2 rounded bg-indigo-700 ml-auto" onClick={() => setShowSettings((v) => !v)}>Settings</button>
      </header>

      {activeTab === 'library' ? (
        <section className="bg-slate-900 rounded p-3">
          <input type="file" accept=".txt,.md" onChange={async (e) => {
            const f = e.target.files?.[0]; if (!f) return;
            const text = await f.text();
            const id = crypto.randomUUID();
            const chunks = chunkText(id, f.name, text);
            await saveDoc({ id, name: f.name, createdAt: Date.now(), chunks: chunks.length }, chunks);
            setDocs(await listDocs());
          }} />
          <ul className="mt-3 text-sm space-y-1">{docs.map((d) => <li key={d.id}>{d.name} ({d.chunks} chunks)</li>)}</ul>
        </section>
      ) : (
        <>
          <main className="bg-slate-900 rounded p-3 h-[60vh] overflow-auto space-y-2">
            {visibleMessages.map((m) => (
              <div key={m.id} className={`p-2 rounded ${m.role === 'user' ? 'bg-blue-950 ml-8' : 'bg-slate-800 mr-8'}`}>
                <div className="text-xs opacity-70 flex justify-between"><span>{m.role}</span><span>{m.provider ?? ''}</span></div>
                <div>{m.content}</div>
                {m.citations?.length ? <div className="text-xs mt-1">Citations: {m.citations.join(', ')}</div> : null}
              </div>
            ))}
          </main>
          <section className="flex gap-2">
            <textarea value={text} onChange={(e) => setText(e.target.value)} className="flex-1 rounded bg-slate-900 p-2" rows={3} />
            <div className="flex flex-col gap-2">
              <button onClick={sendMessage} disabled={busy} className="px-3 py-2 bg-indigo-700 rounded">Send</button>
              <button onClick={() => abortRef.current?.abort()} className="px-3 py-2 bg-rose-700 rounded">Stop</button>
              <button onClick={() => { stopSpeaking(); setVoiceTranscript(text); }} className="px-3 py-2 bg-slate-700 rounded">Interrupt Voice</button>
              <button onClick={() => setText((t) => t + '\n' + voiceTranscript)} className="px-3 py-2 bg-slate-700 rounded">Send transcript to chat</button>
            </div>
          </section>
          <section className="flex gap-2 text-xs">
            <button className="px-2 py-1 bg-slate-800 rounded" onClick={() => runTool('calculator', '2+2')}>Tool: calculator</button>
            <button className="px-2 py-1 bg-slate-800 rounded" onClick={() => runTool('fetch_url', 'https://example.com')}>Tool: fetch_url</button>
            <button className="px-2 py-1 bg-slate-800 rounded" onClick={() => runTool('search_local_docs', 'latest query')}>Tool: search_local_docs</button>
          </section>
        </>
      )}

      {showSettings && (
        <section className="bg-slate-900 rounded p-3 space-y-2" id="offline-settings">
          <h2 className="font-semibold">System</h2>
          <label className="flex items-center gap-2"><input type="checkbox" checked={settings.offlineMode} onChange={(e) => setSettings({ ...settings, offlineMode: e.target.checked })} /> Offline Mode</label>
          <label className="block">Tier
            <select className="ml-2 bg-slate-800" value={settings.offlineTier} onChange={(e) => setSettings({ ...settings, offlineTier: e.target.value as any })}>
              {Object.entries(MODEL_REGISTRY).map(([tier, meta]) => <option key={tier} value={tier}>{tier} ({meta.size})</option>)}
            </select>
          </label>
          <button className="px-3 py-2 rounded bg-emerald-700" onClick={downloadOfflineModel}>Download Offline Model</button>
          <div className="h-2 bg-slate-700 rounded"><div className="h-2 bg-emerald-400 rounded" style={{ width: `${status.progress}%` }} /></div>
          <div className="text-xs">Status: {status.installed ? 'Ready' : status.downloading ? 'Downloading' : 'Not installed'} {status.lastError ? `| ${status.lastError}` : ''}</div>
          {!status.webgpuAvailable ? <div className="text-amber-400 text-xs">WebGPU unavailable. iOS Safari may not support full offline model execution.</div> : null}
          <label className="block">Reasoning
            <select className="ml-2 bg-slate-800" value={settings.reasoningMode} onChange={(e) => setSettings({ ...settings, reasoningMode: e.target.value as any })}>
              <option value="fast">Fast</option><option value="balanced">Balanced</option><option value="deep">Deep</option><option value="strict-docs">Strict-docs</option>
            </select>
          </label>
          <label className="block">Answer length
            <select className="ml-2 bg-slate-800" value={settings.answerLength} onChange={(e) => setSettings({ ...settings, answerLength: e.target.value as any })}>
              <option value="short">Short</option><option value="normal">Normal</option><option value="detailed">Detailed</option>
            </select>
          </label>
          <label className="block">Tone
            <select className="ml-2 bg-slate-800" value={settings.tone} onChange={(e) => setSettings({ ...settings, tone: e.target.value as any })}>
              <option value="casual">Casual</option><option value="professional">Professional</option><option value="technical">Technical</option>
            </select>
          </label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={settings.strictDocs} onChange={(e) => setSettings({ ...settings, strictDocs: e.target.checked })}/> Answer strictly from documents</label>
          <label className="block text-xs">Cloud API Key<input className="w-full bg-slate-800 p-1" value={settings.cloudApiKey || ''} onChange={(e) => setSettings({ ...settings, cloudApiKey: e.target.value })} /></label>
          <label className="block text-xs">Proxy URL<input className="w-full bg-slate-800 p-1" value={settings.proxyApiUrl || ''} onChange={(e) => setSettings({ ...settings, proxyApiUrl: e.target.value })} /></label>
          <h3 className="font-semibold">Diagnostics</h3>
          <div className="text-xs">Provider: {settings.offlineMode ? 'offline' : 'cloud'} | Tier: {settings.offlineTier} | Model: {MODEL_REGISTRY[settings.offlineTier || 'light'].id}</div>
        </section>
      )}

      {toolRequest && (
        <section className="fixed inset-0 bg-black/60 grid place-items-center p-4">
          <div className="bg-slate-900 rounded p-4 max-w-sm w-full space-y-2">
            <h3 className="font-semibold">Approve tool call</h3>
            <div>{toolRequest.name}</div><div className="text-xs">Args: {toolRequest.args}</div>
            <div className="flex gap-2"><button className="bg-emerald-700 px-3 py-1 rounded" onClick={() => { toolRequest.action(); setToolRequest(null); }}>Approve</button><button className="bg-rose-700 px-3 py-1 rounded" onClick={() => setToolRequest(null)}>Deny</button></div>
          </div>
        </section>
      )}
      {error && <div className="text-rose-300 text-sm">{error}</div>}
    </div>
  );
}
