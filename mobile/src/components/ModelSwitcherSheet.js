import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { ChevronRight, Cpu, MessageSquare } from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { formatBytes, formatMb } from '../utils/formatters';
import { triggerHaptic } from '../utils/haptics';
import { AppSheet } from './AppSheet';
import { GroupedList } from './GroupedList';
import { Icon } from './Icon';
import { ListRow } from './ListRow';
import { getPackIcon } from './PackPickerSheet';

export function ModelSwitcherSheet({
  visible,
  installedModels = [],
  activeModelId = null,
  loading = false,
  onSelectModel,
  onOpenModels,
  installedPacks = [],
  activePackId = null,
  onSelectPack,
  onClose,
}) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const showPacksSection = Boolean(onSelectPack) || installedPacks.length > 0;

  return (
    <AppSheet
      testID="model-switcher-sheet"
      visible={Boolean(visible)}
      title={showPacksSection ? 'Model & Life Pack' : 'Model on this phone'}
      subtitle="Runs strictly on this phone with zero network access"
      onClose={onClose}
      footer={
        onOpenModels ? (
          <Pressable
            testID="model-switcher-manage-btn"
            accessibilityRole="button"
            accessibilityLabel="Manage in Library"
            onPress={() => {
              triggerHaptic('light');
              onClose?.();
              onOpenModels();
            }}
            style={({ pressed }) => [styles.footerLink, pressed && styles.footerLinkPressed]}
          >
            <Text style={styles.footerLinkText}>Manage in Library</Text>
            <Icon icon={ChevronRight} size="sm" color={theme.colors.primary} />
          </Pressable>
        ) : null
      }
    >
      {installedModels.length === 0 ? (
        <Text style={styles.emptyText}>No offline models installed yet.</Text>
      ) : (
        <GroupedList testID="quick-switch-models-group" label="Model on this phone">
          {installedModels.map((model) => {
            const selected = model.id === activeModelId;
            return (
              <ListRow
                key={model.id}
                testID={`model-switcher-item-${model.id}`}
                accessibilityRole="radio"
                title={model.name || model.id}
                titleNumberOfLines={1}
                meta={`${model.quant || 'GGUF'} · ${formatBytes(model.size_bytes)} · ~${formatMb(
                  model.estimated_ram_mb,
                )} RAM`}
                icon={Cpu}
                iconColor={selected ? theme.colors.primary : theme.colors.text}
                selected={selected}
                disabled={loading}
                onPress={() => {
                  triggerHaptic('selection');
                  onSelectModel?.(model.id);
                  onClose?.();
                }}
              />
            );
          })}
        </GroupedList>
      )}

      {showPacksSection ? (
        <GroupedList testID="quick-switch-packs-group" label="Active Life Pack">
          {installedPacks.map((pack) => {
            const selected = activePackId === pack.id;
            const PackIcon = getPackIcon(pack.id, pack.category);
            return (
              <ListRow
                key={pack.id}
                testID={`quick-switch-pack-${pack.id}`}
                accessibilityRole="radio"
                title={pack.title}
                titleNumberOfLines={1}
                icon={PackIcon}
                iconColor={selected ? theme.colors.primary : theme.colors.text}
                selected={selected}
                onPress={() => {
                  triggerHaptic('selection');
                  onSelectPack?.(pack.id);
                  onClose?.();
                }}
              />
            );
          })}
          <ListRow
            testID="quick-switch-pack-none"
            accessibilityRole="radio"
            title="General chat (no pack)"
            titleTone={!activePackId ? 'primary' : 'muted'}
            icon={MessageSquare}
            iconColor={!activePackId ? theme.colors.primary : mutedColor}
            selected={!activePackId}
            onPress={() => {
              triggerHaptic('selection');
              onSelectPack?.(null);
              onClose?.();
            }}
          />
        </GroupedList>
      ) : null}
    </AppSheet>
  );
}

const createStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;

  return StyleSheet.create({
    emptyText: {
      ...theme.typography.callout,
      color: mutedColor,
    },
    footerLink: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.xs,
      minHeight: theme.minTouchTarget,
      borderRadius: theme.radii.default,
    },
    footerLinkPressed: {
      backgroundColor: sunkenColor,
    },
    footerLinkText: {
      ...theme.typography.callout,
      fontFamily: theme.typography.families.sansSemiBold,
      color: theme.colors.primary,
    },
  });
};
