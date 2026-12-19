import React, { useMemo } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import { Lock, ShieldCheck } from 'lucide-react-native';

import { resolveInitialRoute } from '../src/config/profiles';
import { useApp } from '../src/context/AppContext';
import { useReduceMotion } from '../src/hooks/useReduceMotion';
import { useTheme } from '../src/theme/ThemeProvider';

/**
 * True offline cold start gate:
 * - While booting -> branded warmup card with model name & Offline & Private badge.
 * - If a verified model is already installed locally -> boot directly into Chat.
 * - Otherwise -> launch Zero-Jargon Auto-Pilot Onboarding.
 */
export default function IndexGate() {
  const { bootReady, installedModels, activeModel, activeProfileId } = useApp();
  const theme = useTheme();
  const reduceMotion = useReduceMotion();
  const styles = useMemo(() => createStyles(theme), [theme]);

  if (!bootReady) {
    const modelLabel = activeModel?.name || installedModels[0]?.name || 'Preparing local runtime';
    return (
      <View testID="warmup-screen" style={styles.loader}>
        <View style={styles.brandMark}>
          <ShieldCheck size={36} color={theme.colors.textInverse} />
        </View>
        <Text style={styles.brandTitle}>Vedok Offline AI</Text>
        <Text testID="warmup-model-name" style={styles.modelLabel}>
          {modelLabel}
        </Text>
        <View style={styles.privacyPill}>
          <Lock size={14} color={theme.colors.primary} />
          <Text style={styles.privacyText}>Offline & Private</Text>
        </View>
        <ActivityIndicator
          animating={!reduceMotion}
          size="large"
          color={theme.colors.primary}
          style={styles.spinner}
        />
      </View>
    );
  }

  return (
    <Redirect
      href={resolveInitialRoute({
        installedModelsCount: installedModels.length,
        activeProfileId,
      })}
    />
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    loader: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.background,
      padding: theme.spacing.xl,
      gap: theme.spacing.sm,
    },
    brandMark: {
      width: 72,
      height: 72,
      borderRadius: theme.radii.xl,
      backgroundColor: theme.colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: theme.spacing.sm,
    },
    brandTitle: {
      ...theme.typography.headline,
      color: theme.colors.text,
      textAlign: 'center',
    },
    modelLabel: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
      textAlign: 'center',
    },
    privacyPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      backgroundColor: theme.colors.primarySoft,
      borderRadius: theme.radii.pill,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      marginTop: theme.spacing.xs,
    },
    privacyText: {
      ...theme.typography.label,
      color: theme.colors.primary,
    },
    spinner: {
      marginTop: theme.spacing.md,
    },
  });
