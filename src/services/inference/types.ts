export type ChatRole = 'system' | 'user' | 'assistant';

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: number;
  provider?: 'cloud' | 'offline';
  citations?: string[];
}

export type OfflineTier = 'light' | 'balanced' | 'quality';
export type ReasoningMode = 'fast' | 'balanced' | 'deep' | 'strict-docs';
export type AnswerLength = 'short' | 'normal' | 'detailed';
export type Tone = 'casual' | 'professional' | 'technical';

export interface AppSettings {
  offlineMode: boolean;
  offlineTier?: OfflineTier;
  selectedModel?: string;
  devLogging: boolean;
  reasoningMode: ReasoningMode;
  answerLength: AnswerLength;
  tone: Tone;
  strictDocs: boolean;
  cloudApiKey?: string;
  proxyApiUrl?: string;
}

export interface SessionData {
  id: string;
  title: string;
  messages: ChatMessage[];
  summary?: string;
  memoryPins: string[];
}

export interface StreamChatInput {
  session: SessionData;
  messages: ChatMessage[];
  userText: string;
  attachments?: Array<{ name: string; text: string }>;
  settings: AppSettings;
  onToken: (token: string) => void;
  abortSignal?: AbortSignal;
}

export interface OfflineStatus {
  installed: boolean;
  downloading: boolean;
  progress: number;
  modelId?: string;
  tier?: OfflineTier;
  webgpuAvailable: boolean;
  lastError?: string;
}
