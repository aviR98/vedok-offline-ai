import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  BookOpen,
  ChevronRight,
  HeartPulse,
  MessageSquare,
  Sigma,
  Wrench,
} from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { formatBytes } from '../utils/formatters';
import { triggerHaptic } from '../utils/haptics';
import { AppSheet } from './AppSheet';
import { GroupedList } from './GroupedList';
import { Icon } from './Icon';
import { ListRow } from './ListRow';

export function getPackIcon(packId, category) {
  const id = String(packId || '').toLowerCase();
  const cat = String(category || '').toLowerCase();
  if (
    id.includes('first-aid') ||
    id === 'fa' ||
    cat.includes('first') ||
    cat.includes('medical') ||
    cat.includes('emergency')
  ) {
    return HeartPulse;
  }
  if (
    id.includes('formula') ||
    id.includes('math') ||
    cat.includes('formula') ||
    cat.includes('math') ||
    cat.includes('study')
  ) {
    return Sigma;
  }
  if (
    id.includes('basic') ||
    id.includes('tool') ||
    cat.includes('practical') ||
    cat.includes('basic')
  ) {
    return Wrench;
  }
  return BookOpen;
}

export function getPackShortTitle(pack) {
  if (!pack?.title) return 'Pack';
  const title = String(pack.title);
  if (title.includes('&')) {
    return title.split('&')[0].trim();
  }
  return title;
}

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
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;

  const handlePick = (packId) => {
    triggerHaptic('selection');
    onSelectPack?.(packId);
    onClose?.();
  };

  return (
    <AppSheet
      testID="pack-picker-sheet"
      visible={Boolean(visible)}
      title="Active Life Pack"
      subtitle="Ground offline answers using a verified pack on this phone."
      onClose={onClose}
      footer={
        onBrowsePacks ? (
          <Pressable
            testID="pack-picker-browse-btn"
            accessibilityRole="button"
            accessibilityLabel="Manage in Library"
            onPress={() => {
              triggerHaptic('light');
              onClose?.();
              onBrowsePacks?.();
            }}
            style={({ pressed }) => [styles.footerLink, pressed && styles.footerLinkPressed]}
          >
            <Text style={styles.footerLinkText}>Manage in Library</Text>
            <Icon icon={ChevronRight} size="sm" color={theme.colors.primary} />
          </Pressable>
        ) : null
      }
    >
      <GroupedList label="Active Life Pack">
        {installedPacks.map((pack) => {
          const selected = activePackId === pack.id;
          const PackIcon = getPackIcon(pack.id, pack.category);
          return (
            <ListRow
              key={pack.id}
              testID={`pack-picker-item-${pack.id}`}
              title={pack.title}
              subtitle={pack.summary || 'Verified offline reference pack'}
              meta={`${pack.category || 'general'} · ${formatBytes(pack.size_bytes || 0)}`}
              icon={PackIcon}
              iconColor={selected ? theme.colors.primary : theme.colors.text}
              selected={selected}
              onPress={() => handlePick(pack.id)}
              trailing={
                onOpenReader ? (
                  <Pressable
                    testID={`pack-picker-read-${pack.id}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${pack.title} reader`}
                    onPress={() => {
                      triggerHaptic('light');
                      onClose?.();
                      onOpenReader?.(pack.id);
                    }}
                    style={({ pressed }) => [styles.readBtn, pressed && styles.readBtnPressed]}
                  >
                    <Icon icon={BookOpen} size="md" color={theme.colors.primary} />
                  </Pressable>
                ) : null
              }
            />
          );
        })}

        <ListRow
          testID="pack-picker-none"
          title="General chat (no pack)"
          subtitle="Chat using the model weights alone."
          icon={MessageSquare}
          iconColor={!activePackId ? theme.colors.primary : mutedColor}
          titleTone={!activePackId ? 'primary' : 'muted'}
          selected={!activePackId}
          onPress={() => handlePick(null)}
        />
      </GroupedList>

      {installedPacks.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>
            No Life Packs installed yet. Download First Aid or other offline packs in Library.
          </Text>
        </View>
      ) : null}
    </AppSheet>
  );
}

const createStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;

  return StyleSheet.create({
    readBtn: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      borderRadius: theme.radii.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    readBtnPressed: {
      backgroundColor: sunkenColor,
    },
    emptyBox: {
      paddingVertical: theme.spacing.sm,
      alignItems: 'center',
    },
    emptyText: {
      ...theme.typography.callout,
      color: mutedColor,
      textAlign: 'center',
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
