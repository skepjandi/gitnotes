import type { AIProviderConfig } from '../../models/AIProvider';
import { selectIsPro, useProStore } from '../../stores/proStore';

/** AI is free with the user's ChatGPT plan; every other provider needs Pro. */
export function canUseProvider(
  provider: Pick<AIProviderConfig, 'type'>,
  isPro: boolean = selectIsPro(useProStore.getState()),
): boolean {
  return isPro || provider.type === 'chatgpt';
}
