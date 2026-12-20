import React, { useMemo, useState } from 'react';
import { Alert, Linking, Pressable, Text, View } from 'react-native';
import { ChevronRight, HeartPulse, Phone, TriangleAlert } from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { AppButton } from './AppButton';
import { AppSheet } from './AppSheet';
import { createDisclaimerStyles } from './DisclaimerBanner.styles';
import { Icon } from './Icon';

const DEFAULT_FIRST_AID_NOTICE =
  "The First Aid pack is for information only. It is not medical advice and can't replace professional care. In a life-threatening emergency, call for help first.";

const WHILE_YOU_WAIT_STEPS = [
  '1. Check they are breathing.',
  '2. Press firmly on any bleeding with a clean cloth.',
  '3. Keep them warm and still.',
  "4. Don't give food or drink.",
];

export function confirmEmergencyCall(number, label) {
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

function EmergencyNotice({ text, theme, styles }) {
  return (
    <View style={styles.noticeRow}>
      <View style={styles.noticeIconWrap}>
        <Icon icon={TriangleAlert} size="md" color={theme.colors.warning} />
      </View>
      <Text style={styles.noticeBody}>{text || DEFAULT_FIRST_AID_NOTICE}</Text>
    </View>
  );
}

function EmergencyCallButtons({ theme, styles, call112TestID, call911TestID }) {
  const onDangerColor = theme.colors.onDanger || theme.colors.textInverse;

  return (
    <View style={styles.callStack}>
      <Pressable
        testID={call112TestID}
        accessibilityRole="button"
        accessibilityLabel="Call 112, International, EU, India"
        onPress={() => {
          triggerHaptic('warning');
          confirmEmergencyCall('112', 'International Emergency Services');
        }}
        style={({ pressed }) => [
          styles.callBtnBase,
          styles.callDangerBtn,
          pressed && styles.callDangerPressed,
        ]}
      >
        <Icon icon={Phone} size="lg" color={onDangerColor} />
        <View style={styles.callTextCol}>
          <View style={styles.callTitleRow}>
            <Text style={styles.callDangerLabel}>Call</Text>
            <Text style={styles.callDangerDigits}>112</Text>
          </View>
          <Text style={styles.callDangerSub}>International · EU · India</Text>
        </View>
      </Pressable>

      <Pressable
        testID={call911TestID}
        accessibilityRole="button"
        accessibilityLabel="Call 911, US, Canada"
        onPress={() => {
          triggerHaptic('light');
          confirmEmergencyCall('911', 'US/Canada Emergency Services');
        }}
        style={({ pressed }) => [
          styles.callBtnBase,
          styles.callOutlineBtn,
          pressed && styles.callOutlinePressed,
        ]}
      >
        <Icon icon={Phone} size="lg" color={theme.colors.text} />
        <View style={styles.callTextCol}>
          <View style={styles.callTitleRow}>
            <Text style={styles.callOutlineLabel}>Call</Text>
            <Text style={styles.callOutlineDigits}>911</Text>
          </View>
          <Text style={styles.callOutlineSub}>US · Canada</Text>
        </View>
      </Pressable>
    </View>
  );
}

function EmergencyPackFooter({ theme, styles }) {
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  return (
    <View style={styles.footerRow}>
      <Icon icon={HeartPulse} size="sm" color={mutedColor} />
      <Text style={styles.footerText}>From First Aid &amp; Emergency · works offline</Text>
    </View>
  );
}

export function EmergencyQuickCardSheet({
  visible,
  onClose,
  text,
  testID = 'emergency-quick-card',
}) {
  const theme = useTheme();
  const styles = useMemo(() => createDisclaimerStyles(theme), [theme]);

  return (
    <AppSheet
      testID={testID}
      visible={Boolean(visible)}
      title="Emergency quick card"
      onClose={onClose}
      dismissible
      showHeaderDivider={false}
      closeLabel="Close emergency quick card"
    >
      <View style={styles.sheetContent}>
        <EmergencyNotice text={text} theme={theme} styles={styles} />
        <EmergencyCallButtons
          theme={theme}
          styles={styles}
          call112TestID="emergency-call-112"
          call911TestID="emergency-call-911"
        />
        <View style={styles.waitSection}>
          <Text accessibilityRole="header" style={styles.waitHeading}>
            While you wait
          </Text>
          <View style={styles.waitList}>
            {WHILE_YOU_WAIT_STEPS.map((step) => (
              <Text key={step} style={styles.waitItem}>
                {step}
              </Text>
            ))}
          </View>
        </View>
        <EmergencyPackFooter theme={theme} styles={styles} />
      </View>
    </AppSheet>
  );
}

export function FirstAidGateSheet({ visible, onAcknowledge, text, testID = 'first-aid-gate' }) {
  const theme = useTheme();
  const styles = useMemo(() => createDisclaimerStyles(theme), [theme]);

  return (
    <AppSheet
      testID={testID}
      visible={Boolean(visible)}
      title="Emergency quick card"
      dismissible={false}
      showHeaderDivider={false}
      footer={
        <View style={styles.gateFooter}>
          <AppButton
            testID="first-aid-gate-ack-btn"
            title="I understand — information only"
            variant="primary"
            style={styles.ackButton}
            onPress={() => {
              triggerHaptic('selection');
              if (onAcknowledge) onAcknowledge();
            }}
          />
          <EmergencyPackFooter theme={theme} styles={styles} />
        </View>
      }
    >
      <View style={styles.sheetContent}>
        <EmergencyNotice text={text} theme={theme} styles={styles} />
        <EmergencyCallButtons
          theme={theme}
          styles={styles}
          call112TestID="first-aid-gate-call-112"
          call911TestID="first-aid-gate-call-911"
        />
      </View>
    </AppSheet>
  );
}

export function DisclaimerBanner({ text, acknowledged, onAcknowledge, showGateSheet = false }) {
  const theme = useTheme();
  const styles = useMemo(() => createDisclaimerStyles(theme), [theme]);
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
          <Icon icon={TriangleAlert} size="sm" color={theme.colors.warning} />
          <Text numberOfLines={1} style={styles.pillText}>
            First Aid · Information only · Emergency card
          </Text>
          <Icon icon={ChevronRight} size="sm" color={theme.colors.warning} />
        </Pressable>

        <EmergencyQuickCardSheet
          visible={sheetVisible}
          text={text}
          onClose={() => setSheetVisible(false)}
        />
      </>
    );
  }

  return (
    <>
      <View testID="disclaimer-banner-full" accessibilityRole="alert" style={styles.banner}>
        <EmergencyNotice text={text} theme={theme} styles={styles} />
        <View style={styles.bannerActions}>
          {onAcknowledge ? (
            <AppButton
              testID="disclaimer-ack-btn"
              title="I understand — information only"
              onPress={() => {
                triggerHaptic('selection');
                onAcknowledge();
              }}
              variant="primary"
            />
          ) : null}
          <Pressable
            testID="disclaimer-open-card-btn"
            accessibilityRole="button"
            accessibilityLabel="Open emergency quick card"
            onPress={() => {
              triggerHaptic('light');
              setSheetVisible(true);
            }}
            style={styles.quickCardLink}
          >
            <Icon icon={HeartPulse} size="sm" color={theme.colors.warning} />
            <Text style={styles.quickCardLinkText}>Emergency card</Text>
            <Icon icon={ChevronRight} size="sm" color={theme.colors.warning} />
          </Pressable>
        </View>
      </View>

      {showGateSheet ? (
        <FirstAidGateSheet visible={!acknowledged} text={text} onAcknowledge={onAcknowledge} />
      ) : (
        <EmergencyQuickCardSheet
          visible={sheetVisible}
          text={text}
          onClose={() => setSheetVisible(false)}
        />
      )}
    </>
  );
}
