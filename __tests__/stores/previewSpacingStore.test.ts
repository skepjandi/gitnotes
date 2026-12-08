import AsyncStorage from '@react-native-async-storage/async-storage';

import { usePreviewSpacingStore } from '../../src/stores/previewSpacingStore';

describe('previewSpacingStore', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    usePreviewSpacingStore.setState({ spacing: 'github', hydrated: false });
  });

  it('hydrates a persisted preset', async () => {
    await AsyncStorage.setItem('@gitnotes:preview_spacing', 'compact');
    await usePreviewSpacingStore.getState().hydrate();
    expect(usePreviewSpacingStore.getState().spacing).toBe('compact');
  });

  it('ignores an unknown persisted value', async () => {
    await AsyncStorage.setItem('@gitnotes:preview_spacing', 'huge');
    await usePreviewSpacingStore.getState().hydrate();
    expect(usePreviewSpacingStore.getState().spacing).toBe('github');
  });

  it('persists a choice and is not overwritten by a hydrate that started earlier', async () => {
    await AsyncStorage.setItem('@gitnotes:preview_spacing', 'compact');
    const hydrating = usePreviewSpacingStore.getState().hydrate();
    await usePreviewSpacingStore.getState().setSpacing('relaxed');
    await hydrating;
    expect(usePreviewSpacingStore.getState().spacing).toBe('relaxed');
    expect(await AsyncStorage.getItem('@gitnotes:preview_spacing')).toBe('relaxed');
  });
});
