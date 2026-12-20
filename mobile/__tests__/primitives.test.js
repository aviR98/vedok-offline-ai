import React from 'react';
import { AccessibilityInfo, Modal, Switch, Text, View } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import * as Reanimated from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Cpu } from 'lucide-react-native';

import { AppSheet, shouldDismissSheet } from '../src/components/AppSheet';
import { GroupedList } from '../src/components/GroupedList';
import { Icon } from '../src/components/Icon';
import { ListRow } from '../src/components/ListRow';
import {
  PIN_DOT_START_SCALE,
  PIN_REDUCE_MOTION_FLASH_MS,
  PIN_SHAKE_AMPLITUDE,
  PIN_SHAKE_DURATION_MS,
  PinModal,
} from '../src/components/PinModal';
import { SegmentedControl } from '../src/components/SegmentedControl';
import { StatusToast } from '../src/components/StatusToast';
import { PALETTES } from '../src/theme/colors';
import { ICON, RADII, ROW_MIN_HEIGHT, TOUCH_TARGETS } from '../src/theme/metrics';
import { ThemeProvider } from '../src/theme/ThemeProvider';

function wrapTheme(node, { preference = 'light', profileId = 'standard' } = {}) {
  return React.createElement(
    ThemeProvider,
    { initialPreference: preference, activeProfileId: profileId },
    node,
  );
}

function flattenStyle(styleProp) {
  if (!styleProp) return {};
  if (Array.isArray(styleProp)) {
    return Object.assign({}, ...styleProp.map(flattenStyle));
  }
  return typeof styleProp === 'object' ? styleProp : {};
}

describe('B2 Field-Guide UI Primitives', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('Icon enforces ICON.stroke (1.75), tokenized sizes, and theme text color fallback', () => {
    let tree;
    act(() => {
      tree = renderer.create(
        wrapTheme(
          React.createElement(
            View,
            null,
            React.createElement(Icon, { icon: Cpu, testID: 'icon-default' }),
            React.createElement(Icon, { icon: Cpu, size: 'sm', testID: 'icon-sm' }),
            React.createElement(Icon, { icon: Cpu, size: 'lg', testID: 'icon-lg' }),
            React.createElement(Icon, {
              icon: Cpu,
              size: 'xl',
              color: '#1D6A4F',
              testID: 'icon-xl',
            }),
            React.createElement(Icon, { icon: null, testID: 'icon-null' }),
          ),
        ),
      );
    });

    const views = tree.root.findAllByType(View);
    const getIconView = (id) => views.find((v) => v.props.testID === id);

    const def = getIconView('icon-default');
    expect(def.props.strokeWidth).toBe(ICON.stroke);
    expect(def.props.size).toBe(ICON.md);
    expect(def.props.color).toBe(PALETTES.light.text);

    expect(getIconView('icon-sm').props.size).toBe(ICON.sm);
    expect(getIconView('icon-lg').props.size).toBe(ICON.lg);
    const xl = getIconView('icon-xl');
    expect(xl.props.size).toBe(ICON.xl);
    expect(xl.props.color).toBe('#1D6A4F');
    expect(xl.props.strokeWidth).toBe(ICON.stroke);
    expect(getIconView('icon-null')).toBeUndefined();
  });

  it('GroupedList renders inset surface container, 1px hairline dividers, sentence-case label, and footer', () => {
    let tree;
    act(() => {
      tree = renderer.create(
        wrapTheme(
          React.createElement(
            GroupedList,
            {
              testID: 'grouped-list',
              label: 'On this phone',
              labelTestID: 'grouped-label',
              footer: 'Verified offline.',
              footerTestID: 'grouped-footer',
            },
            React.createElement(ListRow, { title: 'Row 1', testID: 'row-1' }),
            null,
            React.createElement(ListRow, { title: 'Row 2', testID: 'row-2' }),
          ),
        ),
      );
    });

    const labelNode = tree.root.findByProps({ testID: 'grouped-label' });
    expect(labelNode.props.children).toBe('On this phone');
    const labelStyle = flattenStyle(labelNode.props.style);
    expect(labelStyle.fontSize).toBe(13);
    expect(labelStyle.color).toBe(PALETTES.light.muted);

    const footerNode = tree.root.findByProps({ testID: 'grouped-footer' });
    expect(footerNode.props.children).toBe('Verified offline.');

    const groupWrapper = tree.root.findByProps({ testID: 'grouped-list' });
    const containerView = groupWrapper.findAllByType(View).find((v) => {
      const s = flattenStyle(v.props.style);
      return s.borderRadius === RADII.default && s.backgroundColor === PALETTES.light.surface;
    });
    expect(containerView).toBeTruthy();

    const dividers = containerView.findAllByType(View).filter((v) => {
      const s = flattenStyle(v.props.style);
      return s.height === 1 && s.backgroundColor === PALETTES.light.hairline;
    });
    expect(dividers).toHaveLength(1);
  });

  it('ListRow supports standard/Elder minHeight, mono meta, trailing variants, Switch, and sunken press feedback', () => {
    const onPress = jest.fn();
    const onSwitchChange = jest.fn();

    let tree;
    act(() => {
      tree = renderer.create(
        wrapTheme(
          React.createElement(
            GroupedList,
            null,
            React.createElement(ListRow, {
              testID: 'row-interactive',
              icon: Cpu,
              title: 'Qwen 2.5 1.5B',
              subtitle: 'Offline assistant',
              meta: 'Q4_K_M · 1.04 GB',
              value: '1.04 GB',
              valueMono: true,
              badge: 'In use',
              selected: true,
              chevron: true,
              onPress,
            }),
            React.createElement(ListRow, {
              testID: 'row-switch',
              title: 'Share speed numbers',
              switchValue: true,
              onSwitchChange,
            }),
            React.createElement(ListRow, {
              testID: 'row-check',
              title: 'Standard',
              selected: true,
            }),
          ),
        ),
      );
    });

    const interactivePressable = tree.root
      .findAllByProps({ testID: 'row-interactive' })
      .find((p) => typeof p.props.style === 'function');
    const defaultRowStyle = flattenStyle(interactivePressable.props.style({ pressed: false }));
    const pressedRowStyle = flattenStyle(interactivePressable.props.style({ pressed: true }));
    expect(defaultRowStyle.minHeight).toBe(ROW_MIN_HEIGHT);
    expect(defaultRowStyle.backgroundColor).toBe(PALETTES.light.primarySoft);
    expect(pressedRowStyle.backgroundColor).toBe(PALETTES.light.sunken);
    expect(defaultRowStyle.transform).toBeUndefined();

    const metaText = interactivePressable
      .findAllByType(Text)
      .find((t) => t.props.children === 'Q4_K_M · 1.04 GB');
    expect(flattenStyle(metaText.props.style).fontVariant).toEqual(['tabular-nums']);
    expect(
      interactivePressable.findAllByType(Text).some((t) => t.props.children === 'In use'),
    ).toBe(true);

    const switchControl = tree.root.findByType(Switch);
    act(() => {
      switchControl.props.onValueChange(false);
    });
    expect(onSwitchChange).toHaveBeenCalledWith(false);
    expect(Haptics.selectionAsync).toHaveBeenCalled();

    const checkRow = tree.root.findByProps({ testID: 'row-check' });
    expect(checkRow.findAllByProps({ accessibilityLabel: 'Check' }).length).toBeGreaterThan(0);

    let elderTree;
    act(() => {
      elderTree = renderer.create(
        wrapTheme(
          React.createElement(ListRow, {
            testID: 'row-elder',
            title: 'Elder Row',
            onPress: jest.fn(),
          }),
          { profileId: 'elder' },
        ),
      );
    });
    const elderPressable = elderTree.root
      .findAllByProps({ testID: 'row-elder' })
      .find((p) => typeof p.props.style === 'function');
    expect(flattenStyle(elderPressable.props.style({ pressed: false })).minHeight).toBe(
      TOUCH_TARGETS.elder,
    );
  });

  it('SegmentedControl exposes accessible tablist/tabs and slides indicator over motion.short (instant on ReduceMotion)', async () => {
    const onChange = jest.fn();
    const options = [
      { value: 'models', label: 'Models' },
      { value: 'packs', label: 'Life Packs' },
    ];

    let tree;
    await act(async () => {
      tree = renderer.create(
        wrapTheme(
          React.createElement(SegmentedControl, {
            testID: 'seg',
            options,
            value: 'models',
            onChange,
          }),
        ),
      );
    });

    const tablist = tree.root.findAllByType(View).find((v) => v.props.testID === 'seg');
    expect(tablist.props.accessibilityRole).toBe('tablist');
    expect(flattenStyle(tablist.props.style).backgroundColor).toBe(PALETTES.light.sunken);

    const modelsTab = tree.root
      .findAllByProps({ testID: 'seg-tab-models' })
      .find((p) => p.props.accessibilityRole === 'tab');
    const packsTab = tree.root
      .findAllByProps({ testID: 'seg-tab-packs' })
      .find((p) => p.props.accessibilityRole === 'tab');
    expect(modelsTab.props.accessibilityRole).toBe('tab');
    expect(modelsTab.props.accessibilityState).toEqual({ selected: true, disabled: false });
    expect(packsTab.props.accessibilityState).toEqual({ selected: false, disabled: false });

    act(() => {
      tablist.props.onLayout({ nativeEvent: { layout: { width: 328 } } });
    });

    Reanimated.withTiming.mockClear();
    await act(async () => {
      packsTab.props.onPress();
    });
    expect(onChange).toHaveBeenCalledWith('packs');

    await act(async () => {
      tree.update(
        wrapTheme(
          React.createElement(SegmentedControl, {
            testID: 'seg',
            options,
            value: 'packs',
            onChange,
          }),
        ),
      );
    });
    expect(Reanimated.withTiming).toHaveBeenCalledWith(
      160,
      expect.objectContaining({ duration: 200 }),
    );

    const spy = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    let rmTree;
    await act(async () => {
      rmTree = renderer.create(
        wrapTheme(
          React.createElement(SegmentedControl, {
            testID: 'seg-rm',
            options,
            value: 'models',
            onChange,
          }),
        ),
      );
    });
    const rmTablist = rmTree.root.findAllByType(View).find((v) => v.props.testID === 'seg-rm');
    act(() => {
      rmTablist.props.onLayout({ nativeEvent: { layout: { width: 328 } } });
    });
    Reanimated.withTiming.mockClear();
    await act(async () => {
      rmTree.update(
        wrapTheme(
          React.createElement(SegmentedControl, {
            testID: 'seg-rm',
            options,
            value: 'packs',
            onChange,
          }),
        ),
      );
    });
    expect(Reanimated.withTiming).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('StatusToast renders pill with icon, announces for accessibility, respects Elder fade-only, and auto-dismisses in 3s', async () => {
    jest.useFakeTimers();
    const announceSpy = jest
      .spyOn(AccessibilityInfo, 'announceForAccessibility')
      .mockImplementation(() => {});
    const onDismiss = jest.fn();

    let tree;
    await act(async () => {
      tree = renderer.create(
        wrapTheme(
          React.createElement(StatusToast, {
            testID: 'toast',
            visible: true,
            message: 'Model verified',
            tone: 'success',
            onDismiss,
          }),
        ),
      );
    });

    const pill = tree.root.findAllByType(View).find((v) => v.props.testID === 'toast');
    expect(pill).toBeTruthy();
    expect(announceSpy).toHaveBeenCalledWith('Model verified');
    expect(pill.findAllByProps({ accessibilityLabel: 'CircleCheck' }).length).toBeGreaterThan(0);

    act(() => {
      jest.advanceTimersByTime(3150);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);

    Reanimated.withTiming.mockClear();
    let warnElderTree;
    await act(async () => {
      warnElderTree = renderer.create(
        wrapTheme(
          React.createElement(StatusToast, {
            testID: 'toast-warn',
            visible: true,
            message: 'Checksum mismatch',
            tone: 'warning',
          }),
          { profileId: 'elder' },
        ),
      );
    });
    const warnPill = warnElderTree.root
      .findAllByType(View)
      .find((v) => v.props.testID === 'toast-warn');
    expect(warnPill.findAllByProps({ accessibilityLabel: 'TriangleAlert' }).length).toBeGreaterThan(
      0,
    );
    expect(flattenStyle(warnPill.props.style).transform).toEqual([{ translateY: 0 }]);

    announceSpy.mockRestore();
    jest.useRealTimers();
  });

  it('AppSheet uses Reanimated spring/scrim, drag-to-dismiss thresholds, and dismissible={false} lock', async () => {
    expect(shouldDismissSheet({ translationY: 100, velocityY: 850, sheetHeight: 400 })).toBe(true);
    expect(shouldDismissSheet({ translationY: 150, velocityY: 0, sheetHeight: 400 })).toBe(true);
    expect(shouldDismissSheet({ translationY: 80, velocityY: 200, sheetHeight: 400 })).toBe(false);

    const onClose = jest.fn();
    let tree;
    await act(async () => {
      tree = renderer.create(
        wrapTheme(
          React.createElement(AppSheet, {
            testID: 'sheet',
            visible: true,
            title: 'Emergency card',
            onClose,
          }),
        ),
      );
    });

    expect(Reanimated.withSpring).toHaveBeenCalledWith(
      0,
      expect.objectContaining({ overshootClamping: true, damping: 26, stiffness: 260 }),
    );
    const sheetNode = tree.root.findAllByType(View).find((v) => v.props.testID === 'sheet');
    const sheetStyle = flattenStyle(sheetNode.props.style);
    expect(sheetStyle.borderTopLeftRadius).toBe(RADII.sheet);
    expect(sheetStyle.borderTopRightRadius).toBe(RADII.sheet);
    expect(sheetStyle.borderTopWidth).toBe(1);
    expect(tree.root.findByProps({ testID: 'sheet-handle' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'sheet-close' })).toBeTruthy();

    const dragHeader = tree.root.findByProps({ testID: 'sheet-drag-header' });
    const gestureDetector = dragHeader.parent;
    act(() => {
      gestureDetector.props.gesture._onEnd({ translationY: 10, velocityY: 900 });
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    const scrollNode = tree.root.findByProps({ testID: 'sheet-scroll' });
    expect(scrollNode.props.nestedScrollEnabled).toBe(true);
    expect(flattenStyle(scrollNode.props.style)).toMatchObject({
      flexGrow: 0,
      flexShrink: 1,
    });
    expect(flattenStyle(sheetNode.props.style)).toMatchObject({
      maxHeight: '100%',
      flexShrink: 1,
    });
    let ancestor = scrollNode.parent;
    while (ancestor) {
      expect(ancestor).not.toBe(gestureDetector);
      ancestor = ancestor.parent;
    }

    let lockedTree;
    const lockedClose = jest.fn();
    await act(async () => {
      lockedTree = renderer.create(
        wrapTheme(
          React.createElement(AppSheet, {
            testID: 'locked-sheet',
            visible: true,
            title: 'First-Time Safety Notice',
            dismissible: false,
            onClose: lockedClose,
          }),
        ),
      );
    });
    expect(lockedTree.root.findAllByProps({ testID: 'locked-sheet-close' })).toHaveLength(0);
    expect(lockedTree.root.findAllByProps({ testID: 'locked-sheet-handle' })).toHaveLength(0);
    const modal = lockedTree.root.findByType(Modal);
    act(() => {
      modal.props.onRequestClose();
    });
    expect(lockedClose).not.toHaveBeenCalled();

    let darkTree;
    await act(async () => {
      darkTree = renderer.create(
        wrapTheme(
          React.createElement(AppSheet, {
            testID: 'dark-sheet',
            visible: true,
            title: 'Dark',
            onClose: jest.fn(),
          }),
          { preference: 'dark' },
        ),
      );
    });
    const darkScrim = darkTree.root
      .findAllByType(View)
      .find((v) => flattenStyle(v.props.style).backgroundColor === PALETTES.dark.scrim);
    expect(darkScrim).toBeTruthy();
  });

  it('PinModal animates dot fill scale 0.6->1, shakes on wrong PIN (3 cycles 300ms), flashes danger on ReduceMotion, and renders lockout', async () => {
    jest.useFakeTimers();
    const onSubmit = jest.fn(async () => ({
      ok: false,
      reason: 'mismatch',
      attemptsLeft: 3,
      remainingMs: 0,
    }));

    let tree;
    await act(async () => {
      tree = renderer.create(
        wrapTheme(
          React.createElement(PinModal, {
            visible: true,
            mode: 'verify',
            onClose: jest.fn(),
            onSubmit,
          }),
        ),
      );
    });

    Reanimated.withTiming.mockClear();
    for (const d of ['1', '2', '3', '4']) {
      act(() => {
        tree.root.findByProps({ testID: `pin-key-${d}` }).props.onPress();
      });
    }
    expect(PIN_DOT_START_SCALE).toBe(0.6);
    expect(Reanimated.withTiming).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ duration: 120 }),
    );

    Reanimated.withSequence.mockClear();
    Reanimated.withTiming.mockClear();
    await act(async () => {
      await tree.root.findByProps({ testID: 'pin-modal-submit' }).props.onPress();
    });
    expect(onSubmit).toHaveBeenCalledWith('1234');
    expect(Haptics.notificationAsync).toHaveBeenCalled();
    expect(Reanimated.withSequence).toHaveBeenCalledTimes(1);
    expect(Reanimated.withSequence.mock.calls[0]).toHaveLength(6);
    expect(Reanimated.withTiming).toHaveBeenCalledWith(
      PIN_SHAKE_AMPLITUDE,
      expect.objectContaining({ duration: 50 }),
    );
    expect(tree.root.findByProps({ testID: 'pin-modal-error' }).props.children).toBe(
      '3 tries left',
    );

    act(() => {
      jest.advanceTimersByTime(PIN_SHAKE_DURATION_MS);
    });

    const spy = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    let rmTree;
    await act(async () => {
      rmTree = renderer.create(
        wrapTheme(
          React.createElement(PinModal, {
            visible: true,
            mode: 'verify',
            onClose: jest.fn(),
            onSubmit,
          }),
        ),
      );
    });
    for (const d of ['1', '2', '3', '4']) {
      act(() => {
        rmTree.root.findByProps({ testID: `pin-key-${d}` }).props.onPress();
      });
    }
    Reanimated.withSequence.mockClear();
    await act(async () => {
      await rmTree.root.findByProps({ testID: 'pin-modal-submit' }).props.onPress();
    });
    expect(Reanimated.withSequence).not.toHaveBeenCalled();
    const firstDot = rmTree.root
      .findAllByType(View)
      .find((v) => v.props.testID === 'pin-modal-dot-0');
    expect(flattenStyle(firstDot.props.style).backgroundColor).toBe(PALETTES.light.danger);
    act(() => {
      jest.advanceTimersByTime(PIN_REDUCE_MOTION_FLASH_MS);
    });
    const clearedDot = rmTree.root
      .findAllByType(View)
      .find((v) => v.props.testID === 'pin-modal-dot-0');
    expect(flattenStyle(clearedDot.props.style).backgroundColor).toBe('transparent');
    spy.mockRestore();

    let lockedTree;
    await act(async () => {
      lockedTree = renderer.create(
        wrapTheme(
          React.createElement(PinModal, {
            visible: true,
            mode: 'verify',
            lockoutRemainingMs: 120_000,
            onClose: jest.fn(),
            onSubmit,
          }),
        ),
      );
    });
    expect(lockedTree.root.findByProps({ testID: 'pin-modal-lockout' })).toBeTruthy();
    const keypad = lockedTree.root
      .findAllByType(View)
      .find((v) => v.props.testID === 'pin-modal-keypad');
    expect(flattenStyle(keypad.props.style).opacity).toBe(0.35);
    expect(lockedTree.root.findByProps({ testID: 'pin-key-1' }).props.disabled).toBe(true);
    jest.useRealTimers();
  });
});
