import React, { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { useApp } from '../context/AppContext';
import { useTheme } from '../theme/ThemeProvider';
import { PinModal } from '../components/PinModal';
import {
  ProfileRowsList,
  runProfilePinSubmit,
  runProfileSelectFlow,
} from '../components/ProfileSwitcherSheet';
import { ScreenContainer } from '../components/ScreenContainer';
import { StatusToast } from '../components/StatusToast';
import { createProfilesStyles } from './ProfilesScreen.styles';

const CLOSED_PIN_STEP = Object.freeze({
  visible: false,
  mode: 'verify',
  targetProfile: null,
  lockoutMs: 0,
  corrupt: false,
});

export function ProfilesScreen() {
  const { activeProfileId, switchProfile } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createProfilesStyles(theme), [theme]);

  const [pinStep, setPinStep] = useState(CLOSED_PIN_STEP);
  const [toast, setToast] = useState({ message: '', tone: 'success' });

  const handleSelectProfile = (profileId) => {
    setToast({ message: '', tone: 'success' });
    return runProfileSelectFlow({
      profileId,
      activeProfileId,
      switchProfile,
      onNeedPin: (step) => {
        if (step.corrupt) {
          setToast({
            message: 'Parent PIN record is corrupted. Kid Mode stays locked for safety.',
            tone: 'warning',
          });
        }
        setPinStep(step);
      },
      onSwitched: (_id, label) => {
        setToast({ message: `Switched to ${label}.`, tone: 'success' });
      },
      onBlocked: () => {
        setToast({
          message: 'Unable to switch profile while PIN protection is active.',
          tone: 'warning',
        });
      },
    });
  };

  const handlePinSubmit = (pin) =>
    runProfilePinSubmit({
      pin,
      pinStep,
      switchProfile,
      onSuccess: (_id, message) => {
        setPinStep(CLOSED_PIN_STEP);
        setToast({ message, tone: 'success' });
      },
    });

  const pinTitle = pinStep.mode === 'setup' ? 'Set Parent PIN' : 'Enter parent PIN';
  const pinSubtitle =
    pinStep.mode === 'setup'
      ? 'Choose a 4–8 digit PIN stored securely on this device to exit Kid Mode.'
      : pinStep.corrupt
        ? 'Parent PIN record is corrupted. Kid Mode stays locked for safety.'
        : 'to leave Kid Mode';

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Who&apos;s using Vedok?</Text>
          <Text style={styles.subtitle}>
            Each profile has its own text size, tone and chat history.
          </Text>
        </View>

        <ProfileRowsList
          activeProfileId={activeProfileId}
          onSelectProfile={handleSelectProfile}
          testIDPrefix="profiles-screen"
        />
      </ScrollView>

      <StatusToast
        testID="profiles-notice"
        visible={Boolean(toast.message)}
        message={toast.message}
        tone={toast.tone}
        placement="bottom"
        onDismiss={() => setToast({ message: '', tone: 'success' })}
      />

      <PinModal
        visible={pinStep.visible}
        mode={pinStep.mode}
        title={pinTitle}
        subtitle={pinSubtitle}
        lockoutRemainingMs={pinStep.lockoutMs}
        onClose={() => setPinStep(CLOSED_PIN_STEP)}
        onSubmit={handlePinSubmit}
      />
    </ScreenContainer>
  );
}
