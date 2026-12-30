import { useMemo } from 'react';
import type { AIProviderConfig } from '../models/AIProvider';
import { canUseProvider } from '../services/ai/aiEntitlement';
import { useAIStore } from '../stores/aiStore';
import { selectIsPro, useProStore } from '../stores/proStore';

/** Providers the current plan may send requests to. */
export function useUsableProviders(): AIProviderConfig[] {
  const providers = useAIStore((state) => state.providers);
  const isPro = useProStore(selectIsPro);
  return useMemo(() => providers.filter((provider) => canUseProvider(provider, isPro)), [providers, isPro]);
}
