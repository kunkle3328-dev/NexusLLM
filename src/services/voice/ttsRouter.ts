import { speakCloud } from './ttsCloud';
import { speakLocal, stopLocalSpeech } from './ttsLocal';
export async function speak(text: string, cloud = false) { if (cloud) return speakCloud(text); return speakLocal(text); }
export function stopSpeaking() { stopLocalSpeech(); }
