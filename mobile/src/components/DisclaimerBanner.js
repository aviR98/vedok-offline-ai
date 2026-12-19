import React, { useMemo, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronRight, Phone, ShieldAlert } from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { AppButton } from './AppButton';
import { AppSheet } from './AppSheet';

function confirmEmergencyCall(number, label) {
  Alert.alert(
    `Call ${number}?`,
    `Open your phone dialer for ${label} (${number}). Charges and network availability depend on your carrier.`,
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: `Open Dialer (${number})`,
        style: 'destructive',
        onPress: () => {
          Linking.openURL(`tel:${number}`).catch(() => {
            Alert.alert('Dialer unavailable', 'Please dial emergency services manually.');
          });
        },
      },
    ],
  );
}

export function DisclaimerBanner({ text, acknowledged, onAcknowledge }) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [sheetVisible, setSheetVisible] = useState(false);

  if (acknowledged) {
    return (
      <>
        <Pressable
          testID="disclaimer-pill"
          accessibilityRole="button"
          accessibilityLabel="First Aid safety notice and emergency quick card"
          onPress={() => {
            triggerHaptic('light');
            setSheetVisible(true);
          }}
          style={({ pressed }) => [styles.pill, pressed && styles.pillPressed]}
        >
          <ShieldAlert size={16} color={theme.colors.warning} />
          <Text numberOfLines={1} style={styles.pillText}>
            First Aid · Informational Only · Emergency Card
          </Text>
          <ChevronRight size={16} color={theme.colors.warning} />
        </Pressable>

        <AppSheet
          testID="emergency-quick-card"
          visible={sheetVisible}
          title="Emergency Quick Card"
          subtitle="Offline First Aid Safety Notice"
          onClose={() => setSheetVisible(false)}
          footer={
            <AppButton title="Close" variant="secondary" onPress={() => setSheetVisible(false)} />
          }
        >
          <View style={styles.cardNotice}>
            <Text style={styles.cardNoticeTitle}>Informational Reference Only</Text>
            <Text style={styles.cardNoticeBody}>{text}</Text>
          </View>
          <View style={styles.dialerGroup}>
            <Text style={styles.dialerHeading}>Need urgent help?</Text>
            <AppButton
              testID="emergency-call-112"
              title="Call 112 (Intl / EU / India)"
              variant="danger"
              icon={<Phone size={18} color={theme.colors.textInverse} />}
              onPress={() => confirmEmergencyCall('112', 'International Emergency Services')}
            />
            <AppButton
              testID="emergency-call-911"
              title="Call 911 (US / Canada)"
              variant="secondary"
              icon={<Phone size={18} color={theme.colors.text} />}
              onPress={() => confirmEmergencyCall('911', 'US/Canada Emergency Services')}
            />
          </View>
        </AppSheet>
      </>
    );
  }

  return (
    <View testID="disclaimer-banner-full" accessibilityRole="alert" style={styles.banner}>
      <View style={styles.titleRow}>
        <ShieldAlert size={18} color={theme.colors.warning} />
        <Text style={styles.title}>Important Safety Notice</Text>
      </View>
      <Text style={styles.body}>{text}</Text>
      {onAcknowledge ? (
        <AppButton
          testID="disclaimer-ack-btn"
          title="I Understand (Informational Only)"
          onPress={() => {
            triggerHaptic('selection');
            onAcknowledge();
          }}
          variant="primary"
        />
      ) : null}
    </View>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    banner: {
      width: 'auto',
      backgroundColor: theme.colors.warningSoft,
      borderColor: theme.colors.warning,
      borderWidth: theme.metrics.borderWidth.emphasis,
      borderRadius: theme.radii.md,
      marginHorizontal: theme.spacing.md,
      marginTop: theme.spacing.sm,
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    title: {
      ...theme.typography.label,
      color: theme.colors.warning,
    },
    body: {
      ...theme.typography.bodySmall,
      color: theme.colors.text,
    },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      minHeight: theme.minTouchTarget,
      backgroundColor: theme.colors.warningSoft,
      borderColor: theme.colors.warning,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.pill,
      marginHorizontal: theme.spacing.md,
      marginTop: theme.spacing.xs,
      paddingHorizontal: theme.spacing.md,
    },
    pillPressed: {
      opacity: 0.85,
    },
    pillText: {
      flex: 1,
      ...theme.typography.caption,
      color: theme.colors.warning,
    },
    cardNotice: {
      backgroundColor: theme.colors.warningSoft,
      borderColor: theme.colors.warning,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.md,
      padding: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    cardNoticeTitle: {
      ...theme.typography.label,
      color: theme.colors.warning,
    },
    cardNoticeBody: {
      ...theme.typography.bodySmall,
      color: theme.colors.text,
    },
    dialerGroup: {
      gap: theme.spacing.sm,
    },
    dialerHeading: {
      ...theme.typography.subtitle,
      color: theme.colors.text,
    },
  });
