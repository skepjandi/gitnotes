import { Alert, Linking } from 'react-native';
import type { TFunction } from 'i18next';
import { listChatGPTModels, CHATGPT_USAGE_URL } from '../../services/ai/chatgptSession';
import { signInWithChatGPT } from '../../services/ai/chatgptSignIn';
import { useAIStore } from '../../stores/aiStore';

export const CHATGPT_PROVIDER_ID = 'chatgpt';

export function openChatGPTUsage(): void {
  void Linking.openURL(CHATGPT_USAGE_URL);
}

/** Signs in, adds the ChatGPT provider and makes AI ready to use. */
export async function connectChatGPT(t: TFunction): Promise<void> {
  try {
    const session = await signInWithChatGPT();
    if (!session) return;

    const models = (await listChatGPTModels()).map((model) => ({
      id: model.slug,
      name: model.display_name ?? model.slug,
      providerId: CHATGPT_PROVIDER_ID,
      providerType: 'chatgpt' as const,
      requiresDownload: false,
      supportsVision: true,
    }));
    if (models.length === 0) throw new Error(t('chatgpt.noModels'));

    const store = useAIStore.getState();
    await store.addProvider({
      id: CHATGPT_PROVIDER_ID,
      type: 'chatgpt',
      name: 'ChatGPT',
      isEnabled: true,
      addedAt: Date.now(),
      models,
    });
    await store.setEnabled(true);
    if (!useAIStore.getState().getSelectedModel()) await store.selectModel(models[0].id);
    if (session.firstTime) {
      Alert.alert(t('chatgpt.welcomeTitle'), t('chatgpt.welcomeBody'), [{ text: t('chatgpt.gotIt') }]);
    }
  } catch (error) {
    Alert.alert(t('chatgpt.signInFailed'), error instanceof Error ? error.message : String(error));
  }
}

export function showChatGPTAccount(t: TFunction): void {
  Alert.alert('ChatGPT', t('chatgpt.usingPlan'), [
    { text: t('chatgpt.manageUsage'), onPress: openChatGPTUsage },
    {
      text: t('chatgpt.signOut'),
      style: 'destructive',
      onPress: () => void useAIStore.getState().removeProvider(CHATGPT_PROVIDER_ID),
    },
    { text: t('common.cancel'), style: 'cancel' },
  ]);
}
