import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check, Cpu } from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { formatBytes, formatMb } from '../utils/formatters';
import { triggerHaptic } from '../utils/haptics';
import { AppButton } from './AppButton';
import { AppSheet } from './AppSheet';

export function ModelSwitcherSheet({
  visible,
  installedModels = [],
  activeModelId = null,
  loading = false,
  onSelectModel,
  onOpenModels,
  onClose,
}) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <AppSheet
      testID="model-switcher-sheet"
      visible={Boolean(visible)}
      title="Switch Offline Model"
      subtitle="Runs strictly on-device with zero network access"
      onClose={onClose}
      footer={
        onOpenModels ? (
          <AppButton
            testID="model-switcher-manage-btn"
            title="Manage Models & Packs"
            variant="secondary"
            onPress={() => {
              onClose?.();
              onOpenModels();
            }}
          />
        ) : null
      }
    >
      {installedModels.length === 0 ? (
        <Text style={styles.emptyText}>No offline models installed yet.</Text>
      ) : (
        <View style={styles.list}>
          {installedModels.map((model) => {
            const selected = model.id === activeModelId;
            return (
              <Pressable
                key={model.id}
                testID={`model-switcher-item-${model.id}`}
                accessibilityRole="radio"
                accessibilityState={{ selected, disabled: loading }}
                disabled={loading}
                onPress={() => {
                  triggerHaptic('selection');
                  onSelectModel?.(model.id);
                  onClose?.();
                }}
                style={({ pressed }) => [
                  styles.item,
                  selected && styles.itemSelected,
                  pressed && styles.itemPressed,
                ]}
              >
                <Cpu
                  size={20}
                  color={selected ? theme.colors.primary : theme.colors.textSecondary}
                />
                <View style={styles.itemBody}>
                  <Text numberOfLines={1} style={styles.itemTitle}>
                    {model.name || model.id}
                  </Text>
                  <Text style={styles.itemMeta}>
                    {model.quant || 'GGUF'} · {formatBytes(model.size_bytes)} · ~
                    {formatMb(model.estimated_ram_mb)} RAM
                  </Text>
                </View>
                {selected ? <Check size={20} color={theme.colors.primary} /> : null}
              </Pressable>
            );
          })}
        </View>
      )}
    </AppSheet>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    list: {
      gap: theme.spacing.sm,
    },
    emptyText: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
    },
    item: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      minHeight: theme.minTouchTarget,
      padding: theme.spacing.md,
      borderRadius: theme.radii.md,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
    },
    itemSelected: {
      borderColor: theme.colors.primary,
      borderWidth: theme.metrics.borderWidth.emphasis,
      backgroundColor: theme.colors.primarySoft,
    },
    itemPressed: {
      opacity: 0.85,
    },
    itemBody: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    itemTitle: {
      ...theme.typography.bodyMedium,
      color: theme.colors.text,
    },
    itemMeta: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
  });
