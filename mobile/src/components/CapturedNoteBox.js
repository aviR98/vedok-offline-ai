import React, { useMemo } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Mic, ScanLine, X } from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { Icon } from './Icon';
import { createCapturedNoteBoxStyles } from './CapturedNoteBox.styles';

export function CapturedNoteBox({
  testID = 'captured-note-box',
  kind = 'ocr',
  value = '',
  onChangeText,
  onClear,
  placeholder = 'Scanned or spoken text appears here…',
}) {
  const theme = useTheme();
  const styles = useMemo(() => createCapturedNoteBoxStyles(theme), [theme]);
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const onPrimarySoft = theme.colors.onPrimarySoft || theme.colors.primary;

  if (!value) return null;

  const isVoice = kind === 'voice';
  const label = isVoice ? 'Voice note captured' : 'OCR text captured';

  return (
    <View testID={testID} style={styles.box}>
      <View style={styles.header}>
        <View style={styles.labelRow}>
          <Icon icon={isVoice ? Mic : ScanLine} size="sm" color={onPrimarySoft} />
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{label}</Text>
          </View>
        </View>
        {onClear ? (
          <Pressable
            testID={`${testID}-clear`}
            accessibilityRole="button"
            accessibilityLabel="Clear captured note"
            onPress={onClear}
            style={styles.clearBtn}
          >
            <Icon icon={X} size="sm" color={theme.colors.text} />
          </Pressable>
        ) : null}
      </View>

      <TextInput
        testID={`${testID}-input`}
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        multiline
        placeholder={placeholder}
        placeholderTextColor={mutedColor}
        style={styles.input}
      />
      <Text style={styles.hint}>Review or edit before running offline AI.</Text>
    </View>
  );
}
