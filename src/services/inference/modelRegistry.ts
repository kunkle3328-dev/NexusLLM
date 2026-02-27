import { OfflineTier } from './types';

export interface OfflineModelMeta {
  id: string;
  label: string;
  size: string;
  minDeviceMemoryGB: number;
  requiresWebGPU: boolean;
  fallbackId?: string;
}

export const MODEL_REGISTRY: Record<OfflineTier, OfflineModelMeta> = {
  light: {
    id: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC',
    label: 'Qwen 2.5 0.5B',
    size: '~0.6 GB',
    minDeviceMemoryGB: 2,
    requiresWebGPU: true,
  },
  balanced: {
    id: 'Llama-3.2-1B-Instruct-q4f16_1-MLC',
    label: 'Llama 3.2 1B',
    size: '~1.2 GB',
    minDeviceMemoryGB: 4,
    requiresWebGPU: true,
    fallbackId: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC',
  },
  quality: {
    id: 'gemma-2-2b-it-q4f16_1-MLC',
    label: 'Gemma 2 2B',
    size: '~2.2 GB',
    minDeviceMemoryGB: 6,
    requiresWebGPU: true,
    fallbackId: 'Llama-3.2-1B-Instruct-q4f16_1-MLC',
  },
};
