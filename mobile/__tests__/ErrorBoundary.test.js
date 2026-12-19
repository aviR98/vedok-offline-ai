import React from 'react';
import renderer, { act } from 'react-test-renderer';
import * as Clipboard from 'expo-clipboard';

import { ErrorBoundary } from '../src/components/ErrorBoundary';
import { buildSanitizedRecoveryReport } from '../src/screens/RecoveryScreen';

function CrashChild() {
  const err = new Error('super secret chat content should not leak');
  err.code = 'MODEL_OOM';
  throw err;
}

describe('ErrorBoundary and RecoveryScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('builds a sanitized report with zero chat text or raw error message', () => {
    const err = new Error('private prompt text here');
    err.code = 'MODEL_CORRUPT';
    const report = buildSanitizedRecoveryReport({
      error: err,
      activeModelName: 'Demo 1B',
      contextLength: 4096,
    });
    expect(report).toContain('MODEL_CORRUPT');
    expect(report).toContain('Demo 1B');
    expect(report).not.toContain('private prompt text here');
  });

  it('catches render errors and wires all 4 recovery actions cleanly', async () => {
    const spyError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const onSwitchSmallerModel = jest.fn(async () => {});
    const onLowerContext = jest.fn(async () => {});
    const onVerifySha256 = jest.fn(async () => {});

    let tree;
    act(() => {
      tree = renderer.create(
        React.createElement(
          ErrorBoundary,
          {
            activeModelName: 'Llama 3.2 1B',
            contextLength: 4096,
            onSwitchSmallerModel,
            onLowerContext,
            onVerifySha256,
          },
          React.createElement(CrashChild),
        ),
      );
    });
    spyError.mockRestore();

    expect(tree.root.findByProps({ testID: 'recovery-screen' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'recovery-error-code' }).props.children).toBe(
      'MODEL_OOM',
    );

    await act(async () => {
      await tree.root.findByProps({ testID: 'recovery-switch-smaller-btn' }).props.onPress();
      await tree.root.findByProps({ testID: 'recovery-lower-context-btn' }).props.onPress();
      await tree.root.findByProps({ testID: 'recovery-verify-sha256-btn' }).props.onPress();
      await tree.root.findByProps({ testID: 'recovery-copy-report-btn' }).props.onPress();
    });

    expect(onSwitchSmallerModel).toHaveBeenCalledTimes(1);
    expect(onLowerContext).toHaveBeenCalledWith(2048);
    expect(onVerifySha256).toHaveBeenCalledTimes(1);
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(
      expect.not.stringContaining('super secret chat content'),
    );
  });
});
