import React from 'react';
import { Alert, Text } from 'react-native';
import { act, render } from '@testing-library/react-native';
import {
  BaseNavigationContainer,
  createNavigationContainerRef,
  createNavigatorFactory,
  StackRouter,
  useNavigationBuilder,
} from '@react-navigation/native';

import { useDiscardGuard } from '@/hooks/useDiscardGuard';

// Ships ES modules only, which Jest does not transform.
jest.mock('decode-uri-component', () => ({ __esModule: true, default: decodeURIComponent }));

type Params = { List: undefined; Editor: { unsaved: boolean } };

const navigationRef = createNavigationContainerRef<Params>();
let close: () => void;

function StackNavigator({ children }: { children: React.ReactNode }) {
  const { state, descriptors, NavigationContent } = useNavigationBuilder(StackRouter, { children });
  return <NavigationContent>{descriptors[state.routes[state.index].key].render()}</NavigationContent>;
}
const Stack = createNavigatorFactory(StackNavigator)();

function Editor({ route }: { route: { params: Params['Editor'] } }) {
  close = useDiscardGuard(route.params.unsaved);
  return <Text>editor</Text>;
}

function openEditor(unsaved: boolean) {
  render(
    <BaseNavigationContainer ref={navigationRef}>
      <Stack.Navigator>
        <Stack.Screen name="List">{() => <Text>list</Text>}</Stack.Screen>
        <Stack.Screen name="Editor" component={Editor} />
      </Stack.Navigator>
    </BaseNavigationContainer>,
  );
  act(() => navigationRef.navigate('Editor', { unsaved }));
}

const currentScreen = () => navigationRef.getCurrentRoute()?.name;

describe('useDiscardGuard', () => {
  let alert: jest.SpyInstance;
  const press = (label: string) =>
    act(() => alert.mock.lastCall[2].find((button: { text: string }) => button.text === label).onPress?.());

  beforeEach(() => {
    alert = jest.spyOn(Alert, 'alert').mockReturnValue(undefined);
  });
  afterEach(() => alert.mockRestore());

  it('asks before leaving unsaved work, and leaves only after Discard', () => {
    openEditor(true);

    act(() => navigationRef.goBack());
    expect(alert).toHaveBeenCalledTimes(1);
    press('Keep Editing');
    expect(currentScreen()).toBe('Editor');

    act(() => navigationRef.goBack());
    press('Discard');
    expect(currentScreen()).toBe('List');
  });

  it('leaves at once when there is nothing to lose', () => {
    openEditor(false);

    act(() => navigationRef.goBack());

    expect(alert).not.toHaveBeenCalled();
    expect(currentScreen()).toBe('List');
  });

  it('does not ask after a save', () => {
    openEditor(true);

    act(() => close());

    expect(alert).not.toHaveBeenCalled();
    expect(currentScreen()).toBe('List');
  });
});
