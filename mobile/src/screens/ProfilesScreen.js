import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { PROFILE_IDS, PROFILE_LIST } from '../config/profiles';
import { useApp } from '../context/AppContext';
import { useTheme } from '../theme/ThemeProvider';
import { ScreenContainer } from '../components/ScreenContainer';
import { AppButton } from '../components/AppButton';
import { PinModal } from '../components/PinModal';
import { getPinLockoutStatus, hasKidPin, setKidPin, verifyKidPin } from '../utils/securePin';

export function ProfilesScreen() {
  const { activeProfileId, switchProfile } = useApp();
  const { colors, typography, spacing, radii, metrics } = useTheme();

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

    // Exiting Kid Mode requires PBKDF2-SHA256 PIN verification.
    if (activeProfileId === PROFILE_IDS.KID) {
      const configured = await hasKidPin();
      if (configured) {
        const status = await getPinLockoutStatus();
        setPinModal({
          visible: true,
          mode: 'verify',
          targetProfile: profileId,
          lockoutMs: status.remainingMs,
        });
        return;
      }
    }

    // Entering Kid Mode prompts to set a PIN if none exists yet.
    if (profileId === PROFILE_IDS.KID) {
      const configured = await hasKidPin();
      if (!configured) {
        setPinModal({
          visible: true,
          mode: 'setup',
          targetProfile: PROFILE_IDS.KID,
          lockoutMs: 0,
        });
        return;
      }
    }

    switchProfile(profileId);
    setNotice(`Switched to ${PROFILE_LIST.find((p) => p.id === profileId)?.label || profileId}.`);
  };

  const handlePinSubmit = async (pin) => {
    if (pinModal.mode === 'setup') {
      await setKidPin(pin);
      switchProfile(PROFILE_IDS.KID);
      setPinModal({ visible: false, mode: 'verify', targetProfile: null, lockoutMs: 0 });
      setNotice('Kid Mode PIN saved and activated.');
      return { ok: true };
    }

    const res = await verifyKidPin(pin);
    if (res.ok) {
      switchProfile(pinModal.targetProfile || PROFILE_IDS.STANDARD);
      setPinModal({ visible: false, mode: 'verify', targetProfile: null, lockoutMs: 0 });
      setNotice('PIN verified. Profile unlocked.');
    }
    return res;
  };

  return (
    <ScreenContainer padded>
      <ScrollView contentContainerStyle={{ gap: spacing.lg, paddingBottom: spacing.xxl }}>
        <View style={{ gap: spacing.xs }}>
          <Text style={[typography.headline, { color: colors.text }]}>Family Profiles</Text>
          <Text style={[typography.bodySmall, { color: colors.textSecondary }]}>
            Tailor font size, contrast, safety prompt, and quick actions per family member.
          </Text>
        </View>

        {notice ? (
          <Text testID="profiles-notice" style={[typography.label, { color: colors.primary }]}>
            {notice}
          </Text>
        ) : null}

        {PROFILE_LIST.map((profile) => {
          const active = profile.id === activeProfileId;
          return (
            <View
              key={profile.id}
              testID={`profile-card-${profile.id}`}
              style={[
                styles.card,
                {
                  backgroundColor: colors.surface,
                  borderColor: active ? colors.primary : colors.border,
                  borderWidth: active ? metrics.borderWidth.emphasis : metrics.borderWidth.hairline,
                  borderRadius: radii.lg,
                  padding: spacing.lg,
                  gap: spacing.sm,
                },
              ]}
            >
              <View style={styles.rowBetween}>
                <Text style={[typography.title, { color: colors.text }]}>{profile.label}</Text>
                {active ? (
                  <View
                    style={{
                      backgroundColor: colors.primarySoft,
                      borderRadius: radii.pill,
                      paddingHorizontal: spacing.sm,
                      paddingVertical: spacing.xs,
                    }}
                  >
                    <Text style={[typography.caption, { color: colors.primary }]}>Active</Text>
                  </View>
                ) : null}
              </View>
              <Text style={[typography.bodySmall, { color: colors.textSecondary }]}>
                {profile.description}
              </Text>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>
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

const styles = StyleSheet.create({
  card: {
    width: '100%',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
