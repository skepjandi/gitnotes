import { useCallback, useRef } from 'react';
import { Alert } from 'react-native';
import { useNavigation, usePreventRemove } from '@react-navigation/native';

import { useSafeBack } from './useSafeBack';

/**
 * Asks before the screen closes with unsaved work, however it is closed: a
 * button, the Android back button or the iOS swipe. Returns a function that
 * closes the screen without asking, for use after a save.
 */
export function useDiscardGuard(hasUnsavedWork: boolean): () => void {
  const navigation = useNavigation();
  const safeBack = useSafeBack();
  const closing = useRef(false);

  usePreventRemove(hasUnsavedWork, ({ data }) => {
    if (closing.current) {
      navigation.dispatch(data.action);
      return;
    }
    Alert.alert('Discard changes?', 'You have unsaved changes that will be lost.', [
      { text: 'Keep Editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => navigation.dispatch(data.action) },
    ]);
  });

  return useCallback(() => {
    closing.current = true;
    safeBack();
  }, [safeBack]);
}
