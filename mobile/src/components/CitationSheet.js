import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BookOpen } from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { AppButton } from './AppButton';
import { AppSheet } from './AppSheet';

export function CitationSheet({ visible, citation, index = 0, onClose, onOpenEntry }) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  if (!citation) {
    return (
      <AppSheet
        testID="citation-sheet"
        visible={Boolean(visible)}
        title="Source Citation"
        onClose={onClose}
      >
        <Text style={styles.snippet}>No citation selected.</Text>
      </AppSheet>
    );
  }

  const labelIndex = index + 1;
  const packLabel = citation.packTitle || citation.packId || 'Offline Life Pack';
  const canOpenReader = Boolean(citation.packId && citation.id && onOpenEntry);

  return (
    <AppSheet
      testID="citation-sheet"
      visible={Boolean(visible)}
      title={`[${labelIndex}] ${citation.title || 'Reference Snippet'}`}
      subtitle={packLabel}
      onClose={onClose}
      footer={
        canOpenReader ? (
          <AppButton
            testID="citation-open-reader-btn"
            title="Read Full Entry Offline"
            variant="primary"
            icon={<BookOpen size={18} color={theme.colors.textInverse} />}
            onPress={() => onOpenEntry(citation)}
          />
        ) : (
          <AppButton title="Close" variant="secondary" onPress={onClose} />
        )
      }
    >
      <View style={styles.snippetBox}>
        <Text style={styles.snippet}>{citation.snippet || 'No excerpt stored.'}</Text>
      </View>
      <Text style={styles.sourceMeta}>Source: {citation.source || packLabel}</Text>
    </AppSheet>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    snippetBox: {
      backgroundColor: theme.colors.citationBg,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.md,
      padding: theme.spacing.md,
    },
    snippet: {
      ...theme.typography.body,
      color: theme.colors.text,
    },
    sourceMeta: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
  });
