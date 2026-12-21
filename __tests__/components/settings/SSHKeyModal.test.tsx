import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { SSHKeyModal, SshPortModal } from '@/components/settings/SettingsModals';

const colors = {
  background: '#fff', surface: '#eee', primary: '#00f', text: '#000', textSecondary: '#666', border: '#ccc', error: '#f00',
};

function renderModal(props: Partial<React.ComponentProps<typeof SSHKeyModal>> = {}) {
  const onSave = jest.fn();
  const view = render(
    <SSHKeyModal
      visible
      generating={false}
      publicKey="ssh-ed25519 AAAA test"
      onCopy={jest.fn()}
      onOpenSettings={jest.fn()}
      onSave={onSave}
      onClose={jest.fn()}
      colors={colors}
      {...props}
    />,
  );
  return { ...view, onSave };
}

describe('SSHKeyModal', () => {
  it('shows an SSH port field with proxy guidance for a self-hosted Forgejo', () => {
    const { getByTestId, getByText } = renderModal({ provider: 'forgejo', sshPort: '', onSshPortChange: jest.fn() });

    expect(getByTestId('ssh-port-input')).toBeTruthy();
    expect(getByText(/separate service from the web address/)).toBeTruthy();
    expect(getByText(/Gitea or Forgejo account/)).toBeTruthy();
  });

  it('reports typed port changes', () => {
    const onSshPortChange = jest.fn();
    const { getByTestId } = renderModal({ provider: 'gitea', sshPort: '', onSshPortChange });

    fireEvent.changeText(getByTestId('ssh-port-input'), '2222');

    expect(onSshPortChange).toHaveBeenCalledWith('2222');
  });

  it('refuses to finish with an out-of-range port', () => {
    const { getByText, getByTestId } = renderModal({ provider: 'forgejo', sshPort: '70000', onSshPortChange: jest.fn() });

    expect(getByText('Enter a port from 1 to 65535.')).toBeTruthy();
    expect(getByTestId('ssh-key-done')).toBeDisabled();
  });

  it('keeps the GitHub wording and no port field for GitHub', () => {
    const { queryByTestId, getByText } = renderModal({ provider: 'github', sshPort: '', onSshPortChange: jest.fn() });

    expect(queryByTestId('ssh-port-input')).toBeNull();
    expect(getByText(/add it to your GitHub account/)).toBeTruthy();
  });
});

describe('SSHKeyModal finishing', () => {
  it('saves with a valid port', () => {
    const { getByTestId, onSave } = renderModal({ provider: 'forgejo', sshPort: '2222', onSshPortChange: jest.fn() });

    fireEvent.press(getByTestId('ssh-key-done'));

    expect(onSave).toHaveBeenCalledTimes(1);
  });
});

describe('SshPortModal', () => {
  it('edits and saves a valid port', () => {
    const onChangePort = jest.fn();
    const onSave = jest.fn();
    const { getByTestId } = render(
      <SshPortModal visible port="2222" onChangePort={onChangePort} onSave={onSave} onClose={jest.fn()} colors={colors} />,
    );

    fireEvent.changeText(getByTestId('ssh-port-edit-input'), '2200');
    fireEvent.press(getByTestId('ssh-port-edit-save'));

    expect(onChangePort).toHaveBeenCalledWith('2200');
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('disables Save for an invalid port', () => {
    const { getByTestId, getByText } = render(
      <SshPortModal visible port="abc" onChangePort={jest.fn()} onSave={jest.fn()} onClose={jest.fn()} colors={colors} />,
    );

    expect(getByText('Enter a port from 1 to 65535.')).toBeTruthy();
    expect(getByTestId('ssh-port-edit-save')).toBeDisabled();
  });
});
