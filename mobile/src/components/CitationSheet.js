import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BookOpen, WifiOff } from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { AppButton } from './AppButton';
import { AppSheet } from './AppSheet';
import { GroupedList } from './GroupedList';
import { Icon } from './Icon';
import { ListRow } from './ListRow';
import { getPackIcon } from './PackPickerSheet';

export function CitationSheet({ visible, citation, citations, index = 0, onClose, onOpenEntry }) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;

  const items = useMemo(() => {
    if (Array.isArray(citations) && citations.length > 0) {
      return citations;
    }
    if (citation) {
      return [citation];
    }
    return [];
  }, [citation, citations]);

  const primaryItem = items[index] || items[0] || citation || null;

  if (items.length === 0) {
    return (
      <AppSheet
        testID="citation-sheet"
        visible={Boolean(visible)}
        title="Sources used"
        onClose={onClose}
      >
        <Text style={styles.emptyText}>No source passages attached to this reply.</Text>
      </AppSheet>
    );
  }

  const packLabel = primaryItem?.packTitle || primaryItem?.packId || 'Offline Life Pack';
  const PackIcon = getPackIcon(primaryItem?.packId);
  const passageCount = items.length;
  const subtitleText = `${packLabel} · ${passageCount} ${passageCount === 1 ? 'passage' : 'passages'}`;
  const canOpenReader = Boolean(primaryItem?.packId && primaryItem?.id && onOpenEntry);
  const onPrimaryColor = theme.colors.onPrimary || theme.colors.textInverse;

  return (
    <AppSheet
      testID="citation-sheet"
      visible={Boolean(visible)}
      title="Sources used"
      subtitle={
        <View style={styles.subtitleRow}>
          <Icon icon={PackIcon} size={14} color={theme.colors.primary} />
          <Text style={styles.subtitleText}>{subtitleText}</Text>
        </View>
      }
      onClose={onClose}
      footer={
        canOpenReader ? (
          <AppButton
            testID="citation-open-reader-btn"
            title="Read Full Entry Offline"
            variant="primary"
            icon={<Icon icon={BookOpen} size="md" color={onPrimaryColor} />}
            onPress={() => onOpenEntry(primaryItem)}
          />
        ) : (
          <AppButton title="Close" variant="secondary" onPress={onClose} />
        )
      }
    >
      <GroupedList testID="citation-passages-list">
        {items.map((item, idx) => {
          const refLabel = item.section ? `§ ${item.section}` : `§ ${idx + 1}`;
          const rowCanOpen = Boolean(item.packId && item.id && onOpenEntry);
          return (
            <ListRow
              key={`${item.packId || 'pack'}-${item.id || idx}`}
              testID={`citation-passage-${idx + 1}`}
              title={item.title || 'Reference Passage'}
              subtitle={`"${item.snippet || 'No excerpt stored.'}"`}
              value={refLabel}
              valueMono
              chevron={rowCanOpen}
              onPress={rowCanOpen ? () => onOpenEntry(item) : undefined}
            />
          );
        })}
      </GroupedList>

      <View style={styles.footerNote}>
        <Icon icon={WifiOff} size={14} color={mutedColor} />
        <Text style={styles.footerNoteText}>Stored locally on this phone · verified pack</Text>
      </View>
    </AppSheet>
  );
}

const createStyles = (theme) => {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  return StyleSheet.create({
    subtitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      marginTop: theme.spacing.xs,
    },
    subtitleText: {
      ...theme.typography.footnote,
      color: theme.colors.primary,
    },
    emptyText: {
      ...theme.typography.callout,
      color: mutedColor,
    },
    footerNote: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    footerNoteText: {
      ...theme.typography.footnote,
      color: mutedColor,
    },
  });
};
