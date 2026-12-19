import React, { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';

import { useReduceMotion } from '../hooks/useReduceMotion';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';

export function AppSheet({
  visible,
  title,
  subtitle,
  onClose,
  children,
  footer = null,
  testID = 'app-sheet',
  closeLabel = 'Close sheet',
}) {
  const theme = useTheme();
  const reduceMotion = useReduceMotion();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const handleClose = () => {
    triggerHaptic('light');
    if (onClose) onClose();
  };

  return (
    <Modal
      visible={Boolean(visible)}
      transparent
      animationType={reduceMotion ? 'none' : 'slide'}
      onRequestClose={handleClose}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <Pressable
          testID={`${testID}-backdrop`}
          accessibilityRole="button"
          accessibilityLabel="Dismiss dialog"
          style={styles.backdrop}
          onPress={handleClose}
        />
        <View
          testID={testID}
          accessibilityViewIsModal
          accessibilityRole="menu"
          style={styles.sheetOuter}
        >
          <SafeAreaView edges={['bottom']} style={styles.sheet}>
            <View style={styles.handleWrap}>
              <View style={styles.handle} />
            </View>
            <View style={styles.header}>
              <View style={styles.headerText}>
                {title ? <Text style={styles.title}>{title}</Text> : null}
                {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
              </View>
              <Pressable
                testID={`${testID}-close`}
                accessibilityRole="button"
                accessibilityLabel={closeLabel}
                onPress={handleClose}
                style={({ pressed }) => [styles.closeBtn, pressed && styles.closeBtnPressed]}
              >
                <X size={20} color={theme.colors.text} />
              </Pressable>
            </View>
            <ScrollView
              style={styles.bodyScroll}
              contentContainerStyle={styles.bodyContent}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>
            {footer ? <View style={styles.footer}>{footer}</View> : null}
          </SafeAreaView>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    backdrop: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: theme.colors.scrim,
    },
    sheetOuter: {
      maxHeight: '88%',
      width: '100%',
      alignItems: 'center',
    },
    sheet: {
      width: '100%',
      maxWidth: theme.metrics.maxContentWidth,
      backgroundColor: theme.colors.sheetSurface,
      borderTopLeftRadius: theme.radii.xl,
      borderTopRightRadius: theme.radii.xl,
      borderTopColor: theme.colors.border,
      borderLeftColor: theme.colors.border,
      borderRightColor: theme.colors.border,
      borderTopWidth: theme.metrics.borderWidth.hairline,
      borderLeftWidth: theme.metrics.borderWidth.hairline,
      borderRightWidth: theme.metrics.borderWidth.hairline,
      overflow: 'hidden',
    },
    handleWrap: {
      alignItems: 'center',
      paddingTop: theme.spacing.sm,
      paddingBottom: theme.spacing.xs,
    },
    handle: {
      width: 36,
      height: 4,
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.borderStrong,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: theme.spacing.lg,
      paddingBottom: theme.spacing.sm,
      borderBottomColor: theme.colors.border,
      borderBottomWidth: theme.metrics.borderWidth.hairline,
      gap: theme.spacing.sm,
    },
    headerText: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    title: {
      ...theme.typography.title,
      color: theme.colors.text,
    },
    subtitle: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    closeBtn: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      borderRadius: theme.radii.pill,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.surfaceAlt,
    },
    closeBtnPressed: {
      backgroundColor: theme.colors.border,
    },
    bodyScroll: {
      flexGrow: 0,
    },
    bodyContent: {
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
      gap: theme.spacing.md,
    },
    footer: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.sm,
      paddingBottom: theme.spacing.md,
      borderTopColor: theme.colors.border,
      borderTopWidth: theme.metrics.borderWidth.hairline,
      gap: theme.spacing.sm,
    },
  });
