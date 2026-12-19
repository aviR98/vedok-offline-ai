import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { getBranchIndex, stepBranch } from '../utils/branchTree';
import { triggerHaptic } from '../utils/haptics';

export function BranchSwitcher({
  branches = [],
  activeMessageId,
  onSelectBranch,
  disabled = false,
  testID = 'branch-switcher',
}) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  if (!Array.isArray(branches) || branches.length <= 1) {
    return null;
  }

  const currentIdx = getBranchIndex(branches, activeMessageId);
  const safeIdx = currentIdx >= 0 ? currentIdx : branches.length - 1;
  const canPrev = !disabled && safeIdx > 0;
  const canNext = !disabled && safeIdx < branches.length - 1;

  const handleStep = (delta) => {
    const moved = stepBranch(branches, branches[safeIdx]?.id, delta);
    if (!moved) return;
    triggerHaptic('selection');
    onSelectBranch?.(moved.branch, moved.index);
  };

  return (
    <View testID={testID} style={styles.row} accessibilityRole="adjustable">
      <Pressable
        testID={`${testID}-prev`}
        accessibilityRole="button"
        accessibilityLabel="Previous response branch"
        accessibilityState={{ disabled: !canPrev }}
        disabled={!canPrev}
        onPress={() => handleStep(-1)}
        style={({ pressed }) => [
          styles.btn,
          !canPrev && styles.btnDisabled,
          pressed && canPrev && styles.btnPressed,
        ]}
      >
        <ChevronLeft size={18} color={canPrev ? theme.colors.text : theme.colors.statusOffline} />
      </Pressable>
      <Text
        testID={`${testID}-label`}
        accessibilityLabel={`Response ${safeIdx + 1} of ${branches.length}`}
        style={styles.counter}
      >
        {safeIdx + 1} / {branches.length}
      </Text>
      <Pressable
        testID={`${testID}-next`}
        accessibilityRole="button"
        accessibilityLabel="Next response branch"
        accessibilityState={{ disabled: !canNext }}
        disabled={!canNext}
        onPress={() => handleStep(1)}
        style={({ pressed }) => [
          styles.btn,
          !canNext && styles.btnDisabled,
          pressed && canNext && styles.btnPressed,
        ]}
      >
        <ChevronRight size={18} color={canNext ? theme.colors.text : theme.colors.statusOffline} />
      </Pressable>
    </View>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.surfaceAlt,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      marginTop: theme.spacing.xs,
    },
    btn: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radii.pill,
    },
    btnDisabled: {
      opacity: 0.4,
    },
    btnPressed: {
      backgroundColor: theme.colors.border,
    },
    counter: {
      ...theme.typography.label,
      color: theme.colors.text,
      paddingHorizontal: theme.spacing.xs,
      minWidth: 44,
      textAlign: 'center',
    },
  });
