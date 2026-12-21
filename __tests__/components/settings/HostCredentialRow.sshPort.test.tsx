import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { HostCredentialRow, type HostCredentialRowProps } from '@/components/settings/HostCredentialRow';

const base: HostCredentialRowProps = {
  kind: 'ssh',
  hostId: 'h1',
  sshEnabled: true,
  oauthConnected: false,
  oauthLoading: false,
  oauthError: null,
  appCredential: null,
  appLoading: false,
  appError: null,
  hasPat: false,
  patLoading: false,
  patError: null,
  onToggleSSH: jest.fn(),
  onOAuthPress: jest.fn(),
  onAppPress: jest.fn(),
  onPatPress: jest.fn(),
};

describe('HostCredentialRow SSH port', () => {
  it('shows the saved port and lets an already-enabled host edit it without toggling SSH', () => {
    const onToggleSSH = jest.fn();
    const onEditSshPort = jest.fn();
    const { getByText, getByTestId } = render(
      <HostCredentialRow {...base} sshPort={2222} onToggleSSH={onToggleSSH} onEditSshPort={onEditSshPort} />,
    );

    expect(getByText('2222')).toBeTruthy();
    fireEvent.press(getByTestId('settings.button.edit-ssh-port.h1'));

    expect(onEditSshPort).toHaveBeenCalledTimes(1);
    expect(onToggleSSH).not.toHaveBeenCalled();
  });

  it('shows the default when none is saved', () => {
    const { getByText } = render(<HostCredentialRow {...base} sshPort={null} onEditSshPort={jest.fn()} />);

    expect(getByText('22 (default)')).toBeTruthy();
  });

  it('has no port row when SSH is off or the host has no editor (GitHub, GitLab)', () => {
    const off = render(<HostCredentialRow {...base} sshEnabled={false} onEditSshPort={jest.fn()} />);
    expect(off.queryByTestId('settings.button.edit-ssh-port.h1')).toBeNull();
    off.unmount();

    const noEditor = render(<HostCredentialRow {...base} />);
    expect(noEditor.queryByTestId('settings.button.edit-ssh-port.h1')).toBeNull();
  });
});
