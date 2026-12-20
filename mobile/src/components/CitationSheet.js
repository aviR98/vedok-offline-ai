import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BookOpen, FileText, WifiOff } from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { AppButton } from './AppButton';
import { AppSheet } from './AppSheet';
import { GroupedList } from './GroupedList';
import { Icon } from './Icon';
import { ListRow } from './ListRow';
import { getPackIcon } from './PackPickerSheet';

function isDocumentCitation(item) {
  return Boolean(item && (item.kind === 'document' || item.pageNumber != null));
}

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

  const allDocuments = items.every(isDocumentCitation);
  const anyDocuments = items.some(isDocumentCitation);
  const primaryIsDoc = isDocumentCitation(primaryItem);

  const sourceLabel = primaryIsDoc
    ? primaryItem.documentName || primaryItem.packTitle || 'Attached Document'
    : primaryItem?.packTitle || primaryItem?.packId || 'Offline Life Pack';
  const SourceIcon = primaryIsDoc ? FileText : getPackIcon(primaryItem?.packId);
  const count = items.length;
  const unitLabel = allDocuments
    ? count === 1
      ? 'page'
      : 'pages'
    : count === 1
      ? 'passage'
      : 'passages';
  const subtitleText = `${sourceLabel} · ${count} ${unitLabel}`;

  const readerItem =
    [primaryItem, ...items].find((item) => Boolean(item?.packId && item?.id && onOpenEntry)) ||
    null;
  const onPrimaryColor = theme.colors.onPrimary || theme.colors.textInverse;

  const footerNoteText = allDocuments
    ? 'Extracted locally on this phone · zero upload'
    : anyDocuments
      ? 'Stored locally on this phone · verified sources'
      : 'Stored locally on this phone · verified pack';

  return (
    <AppSheet
      testID="citation-sheet"
      visible={Boolean(visible)}
      title="Sources used"
      subtitle={
        <View style={styles.subtitleRow}>
          <Icon icon={SourceIcon} size={14} color={theme.colors.primary} />
          <Text style={styles.subtitleText}>{subtitleText}</Text>
        </View>
      }
      onClose={onClose}
      footer={
        readerItem ? (
          <AppButton
            testID="citation-open-reader-btn"
            title="Read Full Entry Offline"
            variant="primary"
            icon={<Icon icon={BookOpen} size="md" color={onPrimaryColor} />}
            onPress={() => onOpenEntry(readerItem)}
          />
        ) : (
          <AppButton title="Close" variant="secondary" onPress={onClose} />
        )
      }
    >
      <GroupedList testID="citation-passages-list">
        {items.map((item, idx) => {
          const isDoc = isDocumentCitation(item);
          const pageNum = item.pageNumber ?? idx + 1;
          const docName = item.documentName || item.packTitle || 'Document';
          const rowTitle = isDoc
            ? item.title && String(item.title).startsWith('p. ')
              ? item.title
              : `p. ${pageNum} · ${docName}`
            : item.title || 'Reference Passage';
          const refLabel = isDoc
            ? `p. ${pageNum}`
            : item.section
              ? `§ ${item.section}`
              : `§ ${idx + 1}`;
          const rowCanOpen = !isDoc && Boolean(item.packId && item.id && onOpenEntry);

          return (
            <ListRow
              key={`${item.packId || item.documentName || 'source'}-${item.id || pageNum}-${idx}`}
              testID={`citation-passage-${idx + 1}`}
              title={rowTitle}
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
        <Text style={styles.footerNoteText}>{footerNoteText}</Text>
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
