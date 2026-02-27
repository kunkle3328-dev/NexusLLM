import { OfflineTier } from './types';

export function getSuggestedTier(): OfflineTier {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  return memory <= 4 ? 'light' : 'balanced';
}

export async function batterySaverSignal(): Promise<boolean> {
  const withBattery = navigator as Navigator & { getBattery?: () => Promise<{ level: number }> };
  if (!withBattery.getBattery) return false;
  try {
    const battery = await withBattery.getBattery();
    return battery.level < 0.2;
  } catch {
    return false;
  }
}
