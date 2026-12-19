import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BookOpen, CheckCircle2, FolderSearch } from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { formatBytes } from '../utils/formatters';
import { triggerHaptic } from '../utils/haptics';
import { AppButton } from './AppButton';
import { AppSheet } from './AppSheet';

export function PackPickerSheet({
  visible,
  installedPacks = [],
  activePackId = null,
  onSelectPack,
  onOpenReader,
  onBrowsePacks,
  onClose,
}) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const handlePick = (packId) => {
    triggerHaptic('selection');
    onSelectPack?.(packId);
    onClose?.();
  };

  return (
    <AppSheet
      testID="pack-picker-sheet"
      visible={visible}
      title="Active Life Pack"
      subtitle="Ground offline answers using a verified SQLite reference pack."
      onClose={onClose}
      footer={
        <AppButton
          testID="pack-picker-browse-btn"
          title="Browse & Install Life Packs"
          variant="secondary"
          icon={<FolderSearch size={18} color={theme.colors.text} />}
          onPress={() => {
            onClose?.();
            onBrowsePacks?.();
          }}
        />
      }
    >
      <Pressable
        testID="pack-picker-none"
        accessibilityRole="button"
        accessibilityState={{ selected: !activePackId }}
        onPress={() => handlePick(null)}
        style={({ pressed }) => [
          styles.row,
          !activePackId && styles.rowActive,
          pressed && styles.rowPressed,
        ]}
      >
        <View style={styles.info}>
          <Text style={styles.rowTitle}>No Life Pack</Text>
          <Text style={styles.rowDesc}>Chat using the model weights alone.</Text>
        </View>
        {!activePackId ? <CheckCircle2 size={20} color={theme.colors.primary} /> : null}
      </Pressable>

      {installedPacks.map((pack) => {
        const selected = activePackId === pack.id;
        return (
          <View key={pack.id} style={[styles.row, selected && styles.rowActive]}>
            <Pressable
              testID={`pack-picker-item-${pack.id}`}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => handlePick(pack.id)}
              style={styles.info}
            >
              <Text style={styles.rowTitle}>{pack.title}</Text>
              <Text numberOfLines={2} style={styles.rowDesc}>
                {pack.summary || 'Verified offline reference pack'}
              </Text>
              <Text style={styles.rowMeta}>
                {pack.category || 'general'} · {formatBytes(pack.size_bytes || 0)}
              </Text>
            </Pressable>
            <View style={styles.rightActions}>
              {selected ? <CheckCircle2 size={20} color={theme.colors.primary} /> : null}
              <Pressable
                testID={`pack-picker-read-${pack.id}`}
                accessibilityRole="button"
                accessibilityLabel={`Open ${pack.title} reader`}
                onPress={() => {
                  triggerHaptic('light');
                  onClose?.();
                  onOpenReader?.(pack.id);
                }}
                style={({ pressed }) => [styles.readBtn, pressed && styles.rowPressed]}
              >
                <BookOpen size={18} color={theme.colors.primary} />
              </Pressable>
            </View>
          </View>
        );
      })}

      {installedPacks.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.rowDesc}>
            No Life Packs installed yet. Download First Aid or other offline packs below.
          </Text>
        </View>
      ) : null}
    </AppSheet>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: theme.radii.md,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      backgroundColor: theme.colors.surface,
      minHeight: theme.minTouchTarget,
    },
    rowActive: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primarySoft,
    },
    rowPressed: {
      backgroundColor: theme.colors.surfaceAlt,
    },
    info: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    rowTitle: {
      ...theme.typography.label,
      color: theme.colors.text,
    },
    rowDesc: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    rowMeta: {
      ...theme.typography.caption,
      color: theme.colors.primary,
    },
    rightActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    readBtn: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      borderRadius: theme.radii.sm,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.surfaceAlt,
    },
    emptyBox: {
      paddingVertical: theme.spacing.md,
      alignItems: 'center',
    },
  });
