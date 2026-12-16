import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { SshRepoModal } from '../../../src/components/settings/SshRepoModal';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock('../../../src/components/ui', () => {
  const { TextInput, TouchableOpacity, Text, View } = require('react-native');
  return {
    Modal: ({ children, visible }: { children: React.ReactNode; visible: boolean }) =>
      visible ? <View testID="modal">{children}</View> : null,
    Input: ({ testID, value, onChangeText, secureTextEntry }: { testID?: string; value: string; onChangeText: (v: string) => void; secureTextEntry?: boolean }) => (
      <TextInput testID={testID} value={value} onChangeText={onChangeText} secureTextEntry={secureTextEntry} />
    ),
    Button: ({ testID, label, onPress, disabled }: { testID?: string; label: string; onPress: () => void; disabled?: boolean }) => (
      <TouchableOpacity testID={testID} onPress={onPress} disabled={disabled} accessibilityState={{ disabled }}>
        <Text>{label}</Text>
      </TouchableOpacity>
    ),
  };
});

const colors = {
  surface: '#fff',
  primary: '#07f',
  text: '#000',
  textSecondary: '#666',
  border: '#ccc',
  error: '#f00',
};

function renderModal(props: Partial<React.ComponentProps<typeof SshRepoModal>> = {}) {
  const onSubmit = jest.fn();
  const onClose = jest.fn();
  const utils = render(
    <SshRepoModal
      visible
      isSubmitting={false}
      errorText={null}
      passphraseNeeded={false}
      onSubmit={onSubmit}
      onClose={onClose}
      colors={colors}
      {...props}
    />,
  );
  return { ...utils, onSubmit, onClose };
}

const fill = (utils: ReturnType<typeof renderModal>, url: string, key: string, passphrase = '') => {
  fireEvent.changeText(utils.getByTestId('ssh-repo-modal.input.url'), url);
  fireEvent.changeText(utils.getByTestId('ssh-repo-modal.input.private-key'), key);
  if (passphrase) fireEvent.changeText(utils.getByTestId('ssh-repo-modal.input.passphrase'), passphrase);
};

describe('SshRepoModal', () => {
  it('submits the trimmed URL and key, with a null passphrase when none was typed', () => {
    const utils = renderModal();
    fill(utils, '  git@git.example.com:me/notes.git  ', '\n-----BEGIN OPENSSH PRIVATE KEY-----\nabc\n');

    fireEvent.press(utils.getByTestId('ssh-repo-modal.submit'));

    expect(utils.onSubmit).toHaveBeenCalledWith({
      remoteUrl: 'git@git.example.com:me/notes.git',
      privateKey: '-----BEGIN OPENSSH PRIVATE KEY-----\nabc',
      passphrase: null,
    });
  });

  it('passes the passphrase through when one is typed', () => {
    const utils = renderModal();
    fill(utils, 'git@git.example.com:me/notes.git', 'KEY', 'hunter2');

    fireEvent.press(utils.getByTestId('ssh-repo-modal.submit'));

    expect(utils.onSubmit).toHaveBeenCalledWith(expect.objectContaining({ passphrase: 'hunter2' }));
  });

  it('keeps the submit button disabled until both a URL and a key are entered', () => {
    const utils = renderModal();
    const submit = () => utils.getByTestId('ssh-repo-modal.submit');

    expect(submit().props.accessibilityState.disabled).toBe(true);
    fireEvent.changeText(utils.getByTestId('ssh-repo-modal.input.url'), 'git@h:o/r.git');
    expect(submit().props.accessibilityState.disabled).toBe(true);
    fireEvent.changeText(utils.getByTestId('ssh-repo-modal.input.private-key'), 'KEY');
    expect(submit().props.accessibilityState.disabled).toBe(false);
  });

  it('rejects a non-SSH URL locally without calling onSubmit', () => {
    const utils = renderModal();
    fill(utils, 'https://github.com/me/notes.git', 'KEY');

    fireEvent.press(utils.getByTestId('ssh-repo-modal.submit'));

    expect(utils.onSubmit).not.toHaveBeenCalled();
    expect(utils.getByTestId('ssh-repo-modal.error').props.children).toBe('sshRepo.invalidUrl');
  });

  it('disables submit while a previous attempt is running', () => {
    const utils = renderModal({ isSubmitting: true });
    fill(utils, 'git@h:o/r.git', 'KEY');

    expect(utils.getByTestId('ssh-repo-modal.submit').props.accessibilityState.disabled).toBe(true);
  });

  it('shows the failure reported by the last attempt', () => {
    const { getByTestId } = renderModal({ errorText: 'sshRepo.passphraseRequired', passphraseNeeded: true });

    expect(getByTestId('ssh-repo-modal.error').props.children).toBe('sshRepo.passphraseRequired');
  });

  it('hides a previous failure as soon as the user edits a field, and shows a new one when it arrives', () => {
    const props = {
      visible: true,
      isSubmitting: false,
      passphraseNeeded: false,
      onSubmit: jest.fn(),
      onClose: jest.fn(),
      colors,
    };
    const utils = render(<SshRepoModal {...props} errorText="sshRepo.keyInvalid" />);
    expect(utils.getByTestId('ssh-repo-modal.error').props.children).toBe('sshRepo.keyInvalid');

    fireEvent.changeText(utils.getByTestId('ssh-repo-modal.input.private-key'), 'corrected');
    expect(utils.queryByTestId('ssh-repo-modal.error')).toBeNull();

    utils.rerender(<SshRepoModal {...props} errorText="sshRepo.passphraseRequired" />);
    expect(utils.getByTestId('ssh-repo-modal.error').props.children).toBe('sshRepo.passphraseRequired');
  });

  it('clears the typed key and passphrase when the modal is closed so they are not kept in memory', () => {
    const utils = renderModal();
    fill(utils, 'git@h:o/r.git', 'SECRET-KEY', 'hunter2');

    utils.rerender(
      <SshRepoModal
        visible={false}
        isSubmitting={false}
        errorText={null}
        passphraseNeeded={false}
        onSubmit={utils.onSubmit}
        onClose={utils.onClose}
        colors={colors}
      />,
    );
    utils.rerender(
      <SshRepoModal
        visible
        isSubmitting={false}
        errorText={null}
        passphraseNeeded={false}
        onSubmit={utils.onSubmit}
        onClose={utils.onClose}
        colors={colors}
      />,
    );

    expect(utils.getByTestId('ssh-repo-modal.input.private-key').props.value).toBe('');
    expect(utils.getByTestId('ssh-repo-modal.input.passphrase').props.value).toBe('');
    expect(utils.getByTestId('ssh-repo-modal.input.url').props.value).toBe('');
  });

  it('masks the passphrase field', () => {
    const { getByTestId } = renderModal();

    expect(getByTestId('ssh-repo-modal.input.passphrase').props.secureTextEntry).toBe(true);
  });
});
