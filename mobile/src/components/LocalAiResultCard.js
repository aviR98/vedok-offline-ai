import React, { useMemo } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Download, FileText, Sparkles, X } from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { AppButton } from './AppButton';
import { Icon } from './Icon';
import { createLocalAiResultCardStyles } from './LocalAiResultCard.styles';

const REASON_HINTS = Object.freeze({
  'load-failed': 'Model could not be loaded; showing offline template.',
  oom: 'Not enough memory for the local model; showing offline template.',
  canceled: 'Generation stopped; showing offline template.',
  empty: 'Model returned an empty draft; showing offline template.',
  error: 'Local generation hit an error; showing offline template.',
});

export function LocalAiResultCard({
  testID = 'local-ai-card',
  title = '',
  result = null,
  streamText = '',
  loading = false,
  hasModel = false,
  disclaimer = '',
  largeType = false,
  onCancel = null,
  onOpenLibrary = null,
}) {
  const theme = useTheme();
  const styles = useMemo(() => createLocalAiResultCardStyles(theme), [theme]);
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const onPrimarySoft = theme.colors.onPrimarySoft || theme.colors.primary;
  const onWarningSoft = theme.colors.onWarningSoft || theme.colors.warning;

  const isAi = result?.source === 'on-device-ai';
  const showDownloadChip = !loading && !isAi && !hasModel;
  const displayText = loading ? streamText : result?.text || '';
  const reasonHint =
    !loading && result?.source === 'offline-template' ? REASON_HINTS[result?.reason] || '' : '';

  const chipStyle = loading
    ? styles.chipAi
    : isAi
      ? styles.chipAi
      : showDownloadChip
        ? styles.chipDownload
        : styles.chipTemplate;
  const chipTextStyle = loading
    ? styles.chipTextAi
    : isAi
      ? styles.chipTextAi
      : showDownloadChip
        ? styles.chipTextDownload
        : styles.chipTextTemplate;

  const chipLabel = loading
    ? 'Generating locally…'
    : isAi
      ? 'On-device AI'
      : showDownloadChip
        ? 'Template · Download model'
        : 'Offline template';

  return (
    <View testID={testID} style={styles.card}>
      <View style={styles.headerRow}>
        <View testID={`${testID}-source-chip`} style={[styles.chip, chipStyle]}>
          {loading ? (
            <ActivityIndicator size="small" color={onPrimarySoft} />
          ) : (
            <Icon
              icon={isAi ? Sparkles : FileText}
              size="sm"
              color={isAi ? onPrimarySoft : showDownloadChip ? onWarningSoft : mutedColor}
            />
          )}
          <Text style={[styles.chipText, chipTextStyle]}>{chipLabel}</Text>
        </View>

        {loading && onCancel ? (
          <Pressable
            testID={`${testID}-cancel-btn`}
            accessibilityRole="button"
            accessibilityLabel="Cancel generation"
            onPress={onCancel}
            style={styles.cancelBtn}
          >
            <Icon icon={X} size="sm" color={theme.colors.text} />
            <Text style={styles.cancelBtnText}>Cancel</Text>
          </Pressable>
        ) : null}
      </View>

      {title ? <Text style={styles.title}>{title}</Text> : null}

      {disclaimer ? (
        <View style={styles.disclaimerBox}>
          <Text style={styles.disclaimerText}>{disclaimer}</Text>
        </View>
      ) : null}

      {displayText ? (
        <Text
          testID={`${testID}-body`}
          style={largeType || theme.isElder ? styles.bodyLarge : styles.body}
        >
          {displayText}
        </Text>
      ) : loading ? (
        <Text style={styles.reasonText}>Running on this phone with zero internet…</Text>
      ) : null}

      {reasonHint ? <Text style={styles.reasonText}>{reasonHint}</Text> : null}

      {!hasModel && onOpenLibrary ? (
        <View style={styles.actionsRow}>
          <AppButton
            testID={`${testID}-library-btn`}
            title="Go to Library"
            variant="secondary"
            icon={<Icon icon={Download} size="sm" color={theme.colors.text} />}
            onPress={onOpenLibrary}
            style={styles.ctaBtn}
          />
        </View>
      ) : null}
    </View>
  );
}
