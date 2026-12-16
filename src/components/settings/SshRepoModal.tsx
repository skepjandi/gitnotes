import React, { memo, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Input, Modal } from '../ui';
import { isSshUrl } from '../../services/git/sshRemote';

type ThemeColors = {
  surface: string;
  primary: string;
  text: string;
  textSecondary: string;
  border: string;
  error: string;
};

/** Keys can run to ~2 KB (RSA); cap the field so the submit button stays reachable. */
const KEY_FIELD_MAX_HEIGHT = 200;

export type SshRepoSubmission = {
  remoteUrl: string;
  privateKey: string;
  passphrase: string | null;
};

type SshRepoModalProps = {
  visible: boolean;
  isSubmitting: boolean;
  /** Translated failure from the last attempt, shown under the form. */
  errorText: string | null;
  /** The last attempt reported the key needs (or has the wrong) passphrase. */
  passphraseNeeded: boolean;
  onSubmit: (submission: SshRepoSubmission) => void;
  onClose: () => void;
  colors: ThemeColors;
};

export const SshRepoModal = memo(function SshRepoModal({
  visible,
  isSubmitting,
  errorText,
  passphraseNeeded,
  onSubmit,
  onClose,
  colors,
}: SshRepoModalProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [url, setUrl] = useState('');
  const [privateKey, setPrivateKey] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [errorStale, setErrorStale] = useState(false);

  useEffect(() => {
    if (!visible) {
      setUrl('');
      setPrivateKey('');
      setPassphrase('');
      setLocalError(null);
    }
  }, [visible]);

  useEffect(() => {
    setErrorStale(false);
  }, [errorText]);

  const edited = (set: (value: string) => void) => (value: string) => {
    set(value);
    setLocalError(null);
    setErrorStale(true);
  };

  const submit = () => {
    if (!isSshUrl(url)) {
      setLocalError(t('sshRepo.invalidUrl'));
      return;
    }
    if (!privateKey.trim()) {
      setLocalError(t('sshRepo.keyMissing'));
      return;
    }
    setLocalError(null);
    onSubmit({ remoteUrl: url.trim(), privateKey: privateKey.trim(), passphrase: passphrase ? passphrase : null });
  };

  const shownError = localError ?? (errorStale ? null : errorText);

  return (
    <Modal visible={visible} onRequestClose={onClose} bottomSheet contentStyle={{ padding: 0 }}>
      <View className="flex-row justify-between items-center px-4 pt-4 pb-3 border-b" style={{ borderColor: colors.border }}>
        <Text style={{ color: colors.text, fontSize: 18, fontWeight: '600' }}>{t('sshRepo.title')}</Text>
        <TouchableOpacity testID="ssh-repo-modal.close" onPress={onClose} disabled={isSubmitting}>
          <Ionicons name="close" size={24} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 16 + insets.bottom }}
      >
        <View className="gap-1">
          <Text className="text-xs uppercase tracking-wide" style={{ color: colors.textSecondary }}>
            {t('sshRepo.urlLabel')}
          </Text>
          <Input
            testID="ssh-repo-modal.input.url"
            containerStyle={{ borderWidth: 1, borderColor: colors.border }}
            placeholder={t('sshRepo.urlPlaceholder')}
            value={url}
            onChangeText={edited(setUrl)}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            editable={!isSubmitting}
          />
        </View>

        <View className="gap-1">
          <Text className="text-xs uppercase tracking-wide" style={{ color: colors.textSecondary }}>
            {t('sshRepo.keyLabel')}
          </Text>
          <Input
            testID="ssh-repo-modal.input.private-key"
            containerStyle={{ borderWidth: 1, borderColor: colors.border, maxHeight: KEY_FIELD_MAX_HEIGHT }}
            inputStyle={{ maxHeight: KEY_FIELD_MAX_HEIGHT - 24 }}
            placeholder={t('sshRepo.keyPlaceholder')}
            value={privateKey}
            onChangeText={edited(setPrivateKey)}
            autoCapitalize="none"
            autoCorrect={false}
            multiline
            secureTextEntry={false}
            editable={!isSubmitting}
          />
          <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{t('sshRepo.keyHint')}</Text>
        </View>

        <View className="gap-1">
          <Text className="text-xs uppercase tracking-wide" style={{ color: colors.textSecondary }}>
            {t('sshRepo.passphraseLabel')}
          </Text>
          <Input
            testID="ssh-repo-modal.input.passphrase"
            containerStyle={{
              borderWidth: 1,
              borderColor: passphraseNeeded ? colors.error : colors.border,
            }}
            placeholder={t('sshRepo.passphrasePlaceholder')}
            value={passphrase}
            onChangeText={edited(setPassphrase)}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            editable={!isSubmitting}
          />
        </View>

        {shownError ? (
          <Text testID="ssh-repo-modal.error" style={{ color: colors.error, fontSize: 13 }}>
            {shownError}
          </Text>
        ) : null}

        <Button
          testID="ssh-repo-modal.submit"
          label={t('sshRepo.add')}
          onPress={submit}
          disabled={isSubmitting || !url.trim() || !privateKey.trim()}
          variant="primary"
          textStyle={{ color: '#fff' }}
          trailingIcon={isSubmitting ? <ActivityIndicator size="small" color="#fff" /> : undefined}
          iconAlign="inline"
        />
      </ScrollView>
    </Modal>
  );
});
