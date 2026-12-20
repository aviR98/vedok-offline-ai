import React from 'react';
import { Linking } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import * as Clipboard from 'expo-clipboard';

import { ErrorBoundary } from '../src/components/ErrorBoundary';
import { buildSanitizedRecoveryReport } from '../src/screens/RecoveryScreen';
import { clearCrashEntries, getLatestCrashEntry } from '../src/utils/crashLog';

function CrashChild() {
  const err = new Error('super secret chat content should not leak');
  err.code = 'MODEL_OOM';
  throw err;
}

describe('ErrorBoundary and RecoveryScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearCrashEntries();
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

    const saved = getLatestCrashEntry();
    expect(saved).toBeTruthy();
    expect(saved.code).toBe('MODEL_OOM');
    expect(saved.stack).not.toContain('super secret chat content');

    const prevFetch = global.fetch;
    global.fetch = jest.fn(async () => ({
      ok: true,
      status: 201,
      json: async () => ({
        status: 'created',
        issue_number: 99,
        issue_url: 'https://github.com/aviR98/vedok-offline-ai/issues/99',
      }),
    }));
    const openUrlSpy = jest.spyOn(Linking, 'openURL').mockResolvedValueOnce(undefined);
    await act(async () => {
      await tree.root.findByProps({ testID: 'recovery-report-github-btn' }).props.onPress();
    });
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/v1/issues/report'),
      expect.objectContaining({ method: 'POST' }),
    );
    expect(tree.root.findByProps({ testID: 'recovery-status-banner' })).toBeTruthy();
    global.fetch = prevFetch;
    openUrlSpy.mockRestore();
  });
});
