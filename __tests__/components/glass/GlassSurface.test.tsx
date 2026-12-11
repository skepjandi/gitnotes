/**
 * Where the lens cannot draw (glass switched off, a hard-identity theme, or Skia refusing the
 * shader) a GlassSurface is the plain surface the app had before, and its children still render.
 */
import React from 'react';
import { Text } from 'react-native';
import { render } from '@testing-library/react-native';

let mockStyle = 'flat';
let mockPreference = true;

jest.mock('@/contexts/ThemeContext', () => ({
  useTheme: () => ({
    isDark: false,
    style: mockStyle,
    colors: { background: '#ffffff', surface: '#ffffff', border: '#cccccc' },
  }),
}));

jest.mock('@/stores/glassStore', () => ({
  useGlassPreference: () => mockPreference,
}));

const { GlassSurface } = require('@/components/glass/GlassSurface');
const { useGlassEnabled } = require('@/components/glass/useGlassEnabled');

function Enabled({ onValue }: { onValue: (v: boolean) => void }) {
  onValue(useGlassEnabled());
  return null;
}

function enabledNow(): boolean {
  let value = false;
  render(<Enabled onValue={(v) => (value = v)} />);
  return value;
}

beforeEach(() => {
  mockStyle = 'flat';
  mockPreference = true;
});

describe('useGlassEnabled', () => {
  it('is on for a soft theme when the person wants glass', () => {
    expect(enabledNow()).toBe(true);
  });

  it('is off when the person switched glass off', () => {
    mockPreference = false;
    expect(enabledNow()).toBe(false);
  });

  it('is off for a theme with a hard identity', () => {
    mockStyle = 'neo-brutalist';
    expect(enabledNow()).toBe(false);
  });
});

describe('GlassSurface without a lens to draw', () => {
  it('renders its children on the plain surface', () => {
    const { getByText } = render(
      <GlassSurface variant="bar" radius="pill">
        <Text>Tabs</Text>
      </GlassSurface>,
    );
    expect(getByText('Tabs')).toBeTruthy();
  });

  it('keeps the caller layout and an accessibility label', () => {
    const { getByLabelText } = render(
      <GlassSurface radius={12} accessibilityLabel="bar" style={{ padding: 8 }}>
        <Text>x</Text>
      </GlassSurface>,
    );
    const style = ([] as unknown[]).concat(getByLabelText('bar').props.style).flat();
    expect(style).toEqual(expect.arrayContaining([expect.objectContaining({ padding: 8 })]));
  });
});
