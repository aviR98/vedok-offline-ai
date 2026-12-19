import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { PROFILE_IDS, PROFILE_LIST } from '../config/profiles';
import { useApp } from '../context/AppContext';
import { useTheme } from '../theme/ThemeProvider';
import { ScreenContainer } from '../components/ScreenContainer';
import { AppButton } from '../components/AppButton';
import { PinModal } from '../components/PinModal';
import { getPinStatus, setKidPin } from '../utils/securePin';
import { triggerHaptic } from '../utils/haptics';

export function ProfilesScreen() {
  const { activeProfileId, switchProfile } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const [pinModal, setPinModal] = useState({
    visible: false,
    mode: 'verify',
    targetProfile: null,
    lockoutMs: 0,
  });
  const [notice, setNotice] = useState('');

  const handleSelectProfile = async (profileId) => {
    setNotice('');
    if (profileId === activeProfileId) return;
    triggerHaptic('selection');

    const status = await getPinStatus();
    // Exiting Kid Mode requires PBKDF2-SHA256 PIN verification (fail-closed on corrupt record).
    if (activeProfileId === PROFILE_IDS.KID && status.state !== 'empty') {
      if (status.corrupt) {
        setNotice('Parent PIN record is corrupted. Kid Mode stays locked for safety.');
      }
      setPinModal({
        visible: true,
        mode: 'verify',
        targetProfile: profileId,
        lockoutMs: status.remainingMs,
      });
      return;
    }

    // Entering Kid Mode prompts to set a PIN if none exists yet.
    if (profileId === PROFILE_IDS.KID && status.state === 'empty') {
      setPinModal({
        visible: true,
        mode: 'setup',
        targetProfile: PROFILE_IDS.KID,
        lockoutMs: 0,
      });
      return;
    }

    const res = await switchProfile(profileId);
    if (res?.ok !== false) {
      setNotice(`Switched to ${PROFILE_LIST.find((p) => p.id === profileId)?.label || profileId}.`);
    } else {
      setNotice('Unable to switch profile while PIN protection is active.');
    }
  };

  const handlePinSubmit = async (pin) => {
    if (pinModal.mode === 'setup') {
      await setKidPin(pin);
      await switchProfile(PROFILE_IDS.KID);
      setPinModal({ visible: false, mode: 'verify', targetProfile: null, lockoutMs: 0 });
      setNotice('Kid Mode PIN saved and activated.');
      return { ok: true };
    }

    const res = await switchProfile(pinModal.targetProfile || PROFILE_IDS.STANDARD, { pin });
    if (res.ok) {
      setPinModal({ visible: false, mode: 'verify', targetProfile: null, lockoutMs: 0 });
      setNotice('PIN verified. Profile unlocked.');
    }
    return res;
  };

  return (
    <ScreenContainer padded>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <Text style={styles.headline}>Family Profiles</Text>
          <Text style={styles.subtitle}>
            Tailor font size, contrast, safety prompt, and quick actions per family member.
          </Text>
        </View>

        {notice ? (
          <Text testID="profiles-notice" style={styles.notice}>
            {notice}
          </Text>
        ) : null}

        {PROFILE_LIST.map((profile) => {
          const active = profile.id === activeProfileId;
          return (
            <View
              key={profile.id}
              testID={`profile-card-${profile.id}`}
              style={[styles.card, active && styles.cardActive]}
            >
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>{profile.label}</Text>
                {active ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>Active</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.cardBody}>{profile.description}</Text>
              <Text style={styles.cardMeta}>
                Font scale: {profile.fontScale}x ·{' '}
                {profile.forceHighContrast ? 'High contrast' : 'Standard contrast'}
                {profile.requiresPinToExit ? ' · PIN-locked exit' : ''}
              </Text>
              <AppButton
                testID={`profile-select-${profile.id}`}
                title={active ? 'Currently Active' : `Switch to ${profile.label}`}
                disabled={active}
                variant={active ? 'secondary' : 'primary'}
                onPress={() => handleSelectProfile(profile.id)}
              />
            </View>
          );
        })}
      </ScrollView>

      <PinModal
        visible={pinModal.visible}
        mode={pinModal.mode}
        lockoutRemainingMs={pinModal.lockoutMs}
        onClose={() =>
          setPinModal({ visible: false, mode: 'verify', targetProfile: null, lockoutMs: 0 })
        }
        onSubmit={handlePinSubmit}
      />
    </ScreenContainer>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    scrollContent: {
      gap: theme.spacing.lg,
      paddingBottom: theme.spacing.xxl,
    },
    header: {
      gap: theme.spacing.xs,
    },
    headline: {
      ...theme.typography.headline,
      color: theme.colors.text,
    },
    subtitle: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
    },
    notice: {
      ...theme.typography.label,
      color: theme.colors.primary,
    },
    card: {
      width: '100%',
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.lg,
      padding: theme.spacing.lg,
      gap: theme.spacing.sm,
    },
    cardActive: {
      borderColor: theme.colors.primary,
      borderWidth: theme.metrics.borderWidth.emphasis,
    },
    rowBetween: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    cardTitle: {
      ...theme.typography.title,
      color: theme.colors.text,
    },
    badge: {
      backgroundColor: theme.colors.primarySoft,
      borderRadius: theme.radii.pill,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },
    badgeText: {
      ...theme.typography.caption,
      color: theme.colors.primary,
    },
    cardBody: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
    },
    cardMeta: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
  });
