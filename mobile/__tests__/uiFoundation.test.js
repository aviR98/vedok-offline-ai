import fs from 'fs';
import path from 'path';
import React from 'react';
import { AccessibilityInfo } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';

import appConfig from '../app.config';
import IndexGate from '../app/index';
import { AppSheet } from '../src/components/AppSheet';
import { DisclaimerBanner } from '../src/components/DisclaimerBanner';
import { CodeBlock } from '../src/components/SafeMarkdown';
import { PALETTES } from '../src/theme/colors';
import { ThemeProvider } from '../src/theme/ThemeProvider';

const mockUseApp = jest.fn(() => ({
  bootReady: false,
  installedModels: [{ id: 'm1', name: 'Llama 3.2 1B Instruct' }],
  activeModel: { id: 'm1', name: 'Llama 3.2 1B Instruct' },
}));

jest.mock('../src/context/AppContext', () => ({
  useApp: () => mockUseApp(),
}));

jest.mock('expo-router', () => ({
  Redirect: ({ href }) => {
    const ReactLib = require('react');
    const { Text } = require('react-native');
    return ReactLib.createElement(Text, { testID: 'redirect-target' }, href);
  },
}));

function wrapTheme(node) {
  return React.createElement(ThemeProvider, { initialPreference: 'light' }, node);
}

describe('FDE-M14 and FDE-M07 UI foundation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('defines all semantic tokens in light, dark, and elderHighContrast palettes', () => {
    const required = [
      'sheetSurface',
      'bubbleMuted',
      'statusOffline',
      'citationBg',
      'codeHeaderBg',
      'shimmerBase',
      'shimmerHighlight',
    ];
    for (const [paletteName, palette] of Object.entries(PALETTES)) {
      for (const token of required) {
        expect(typeof palette[token]).toBe('string');
        expect(palette[token].length).toBeGreaterThan(0);
      }
      expect(paletteName).toBeTruthy();
    }
  });

  it('configures icon, splash, adaptiveIcon, and expo-splash-screen plugin with real assets', () => {
    const { expo } = appConfig;
    expect(expo.icon).toBe('./assets/icon.png');
    expect(expo.splash.image).toBe('./assets/splash-icon.png');
    expect(expo.android.adaptiveIcon.foregroundImage).toBe('./assets/adaptive-icon.png');

    const splashPlugin = expo.plugins.find(
      (p) => Array.isArray(p) && p[0] === 'expo-splash-screen',
    );
    expect(splashPlugin).toBeTruthy();

    const mobileRoot = path.dirname(require.resolve('../app.config'));
    for (const rel of [expo.icon, expo.splash.image, expo.android.adaptiveIcon.foregroundImage]) {
      expect(fs.existsSync(path.join(mobileRoot, rel))).toBe(true);
    }
  });

  it('collapses acknowledged DisclaimerBanner into a compact pill opening Emergency Quick Card', () => {
    let fullTree;
    act(() => {
      fullTree = renderer.create(
        wrapTheme(
          React.createElement(DisclaimerBanner, {
            text: 'First Aid disclaimer text',
            acknowledged: false,
            onAcknowledge: jest.fn(),
          }),
        ),
      );
    });
    expect(fullTree.root.findByProps({ testID: 'disclaimer-banner-full' })).toBeTruthy();

    let pillTree;
    act(() => {
      pillTree = renderer.create(
        wrapTheme(
          React.createElement(DisclaimerBanner, {
            text: 'First Aid disclaimer text',
            acknowledged: true,
            onAcknowledge: jest.fn(),
          }),
        ),
      );
    });
    const pill = pillTree.root.findByProps({ testID: 'disclaimer-pill' });
    expect(pill).toBeTruthy();
    act(() => {
      pill.props.onPress();
    });
    expect(pillTree.root.findByProps({ testID: 'emergency-quick-card' })).toBeTruthy();
    expect(pillTree.root.findByProps({ testID: 'emergency-call-112' })).toBeTruthy();
    expect(pillTree.root.findByProps({ testID: 'emergency-call-911' })).toBeTruthy();
  });

  it('renders CodeBlock header with language and copies via expo-clipboard + haptics', async () => {
    jest.useFakeTimers();
    let tree;
    act(() => {
      tree = renderer.create(
        wrapTheme(
          React.createElement(CodeBlock, {
            code: 'console.log("hi")',
            language: 'js',
          }),
        ),
      );
    });

    const langNode = tree.root.findByProps({ testID: 'code-block-lang' });
    expect(langNode.props.children).toBe('js');

    const copyBtn = tree.root.findByProps({ testID: 'code-block-copy' });
    await act(async () => {
      await copyBtn.props.onPress();
    });
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith('console.log("hi")');
    expect(Haptics.selectionAsync).toHaveBeenCalled();

    act(() => {
      jest.runOnlyPendingTimers();
      tree.unmount();
    });
    jest.useRealTimers();
  });

  it('disables modal slide animation in AppSheet when reduce motion is enabled', async () => {
    const spy = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    let tree;
    await act(async () => {
      tree = renderer.create(
        wrapTheme(
          React.createElement(AppSheet, {
            visible: true,
            title: 'Confirm',
            onClose: jest.fn(),
          }),
        ),
      );
    });
    const modal = tree.root.findByType(require('react-native').Modal);
    expect(modal.props.animationType).toBe('none');
    spy.mockRestore();
  });

  it('renders branded warmup screen with model name and Offline & Private badge', () => {
    let tree;
    act(() => {
      tree = renderer.create(wrapTheme(React.createElement(IndexGate)));
    });
    expect(tree.root.findByProps({ testID: 'warmup-screen' })).toBeTruthy();
    const modelText = tree.root.findByProps({ testID: 'warmup-model-name' });
    expect(modelText.props.children).toBe('Llama 3.2 1B Instruct');
    const allTexts = tree.root
      .findAllByType(require('react-native').Text)
      .map((n) => n.props.children)
      .flat()
      .join(' ');
    expect(allTexts).toContain('Vedok Offline AI');
    expect(allTexts).toContain('Offline & Private');
  });
});
