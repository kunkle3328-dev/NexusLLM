export function speakLocal(text: string, voiceName?: string) {
  if (!('speechSynthesis' in window)) throw new Error('Speech synthesis unavailable on this device.');
  const utterances = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  utterances.forEach((chunk, i) => {
    const u = new SpeechSynthesisUtterance(chunk);
    u.rate = 0.98 + ((i % 3) * 0.03);
    u.pitch = 1 + ((i % 2) * 0.05);
    const voice = speechSynthesis.getVoices().find((v) => v.name === voiceName);
    if (voice) u.voice = voice;
    speechSynthesis.speak(u);
  });
}
export function stopLocalSpeech() { speechSynthesis.cancel(); }
