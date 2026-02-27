import { AnswerLength, ReasoningMode, Tone } from '../services/inference/types';

export function buildSystemInstruction(input: {
  tone: Tone;
  answerLength: AnswerLength;
  reasoningMode: ReasoningMode;
  strictDocs: boolean;
}): string {
  const lengthHint = {
    short: 'Keep it concise.',
    normal: 'Use practical detail.',
    detailed: 'Use detailed, structured explanations.',
  }[input.answerLength];
  return [
    'You are Nexus AI, a precise assistant.',
    `Tone: ${input.tone}.`,
    `Reasoning mode: ${input.reasoningMode}.`,
    lengthHint,
    input.strictDocs ? 'Answer strictly from provided documents; if missing, say unknown.' : 'Use best available context.',
    'If uncertain, be explicit.',
  ].join(' ');
}
