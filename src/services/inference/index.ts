import { getSuggestedTier } from './deviceProfile';
import { getOfflineStatusInternal, warmupOfflineModelInternal } from './browserProvider';
import { routeChat } from './router';
import { OfflineTier, StreamChatInput } from './types';

export async function streamChat(input: StreamChatInput) {
  return routeChat(input);
}

export async function warmupOfflineModel({ tier, onProgress }: { tier?: OfflineTier; onProgress?: (p: number) => void }) {
  return warmupOfflineModelInternal(tier ?? getSuggestedTier(), onProgress);
}

export function getOfflineStatus() {
  return getOfflineStatusInternal();
}
