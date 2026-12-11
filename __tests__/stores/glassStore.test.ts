import AsyncStorage from '@react-native-async-storage/async-storage';

import { useGlassStore } from '../../src/stores/glassStore';

describe('glassStore', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useGlassStore.setState({ enabled: true, hydrated: false });
  });

  it('is on until the person turns it off', async () => {
    await useGlassStore.getState().hydrate();
    expect(useGlassStore.getState().enabled).toBe(true);
    expect(useGlassStore.getState().hydrated).toBe(true);
  });

  it('hydrates a persisted off', async () => {
    await AsyncStorage.setItem('@gitnotes:liquid_glass', 'false');
    await useGlassStore.getState().hydrate();
    expect(useGlassStore.getState().enabled).toBe(false);
  });

  it('persists a choice and is not overwritten by a hydrate that started earlier', async () => {
    await AsyncStorage.setItem('@gitnotes:liquid_glass', 'true');
    const hydrating = useGlassStore.getState().hydrate();
    await useGlassStore.getState().setEnabled(false);
    await hydrating;
    expect(useGlassStore.getState().enabled).toBe(false);
    expect(await AsyncStorage.getItem('@gitnotes:liquid_glass')).toBe('false');
  });
});
