import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { Backpack, Check, Glasses, LockKeyhole, User } from 'lucide-react-native';

import { PROFILE_IDS, PROFILE_LIST } from '../config/profiles';
import { useApp } from '../context/AppContext';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { getPinStatus, setKidPin } from '../utils/securePin';
import { AppSheet } from './AppSheet';
import { GroupedList } from './GroupedList';
import { Icon } from './Icon';
import { ListRow } from './ListRow';
import { PinModal } from './PinModal';
import { createProfileSwitcherStyles } from './ProfileSwitcherSheet.styles';

const CLOSED_PIN_STEP = Object.freeze({
  visible: false,
  mode: 'verify',
  targetProfile: null,
  lockoutMs: 0,
  corrupt: false,
});

export const PROFILE_UI_META = Object.freeze({
  [PROFILE_IDS.STANDARD]: Object.freeze({
    icon: User,
    subtitle: 'Everyday answers, notes and summaries.',
  }),
  [PROFILE_IDS.ELDER]: Object.freeze({
    icon: Glasses,
    subtitle: 'Larger text, high contrast, and a scam checker for SMS and WhatsApp.',
  }),
  [PROFILE_IDS.KID]: Object.freeze({
    icon: Backpack,
    subtitle: 'A tutor that guides with hints, not answers.',
  }),
});

export async function runProfileSelectFlow({
  profileId,
  activeProfileId,
  switchProfile,
  onAlreadyActive,
  onNeedPin,
  onSwitched,
  onBlocked,
}) {
  if (profileId === activeProfileId) {
    onAlreadyActive?.();
    return;
  }
  triggerHaptic('selection');

  const status = await getPinStatus();
  if (activeProfileId === PROFILE_IDS.KID && status.state !== 'empty') {
    onNeedPin({
      visible: true,
      mode: 'verify',
      targetProfile: profileId,
      lockoutMs: status.remainingMs || 0,
      corrupt: Boolean(status.corrupt),
    });
    return;
  }

  if (profileId === PROFILE_IDS.KID && status.state === 'empty') {
    onNeedPin({
      visible: true,
      mode: 'setup',
      targetProfile: PROFILE_IDS.KID,
      lockoutMs: 0,
      corrupt: false,
    });
    return;
  }

  const res = await switchProfile(profileId);
  if (res?.ok !== false) {
    const label = PROFILE_LIST.find((p) => p.id === profileId)?.label || profileId;
    onSwitched?.(profileId, label);
  } else {
    onBlocked?.();
  }
}

export async function runProfilePinSubmit({ pin, pinStep, switchProfile, onSuccess }) {
  if (pinStep.mode === 'setup') {
    await setKidPin(pin);
    await switchProfile(PROFILE_IDS.KID);
    onSuccess?.(PROFILE_IDS.KID, 'Kid Mode PIN saved and activated.');
    return { ok: true };
  }

  const target = pinStep.targetProfile || PROFILE_IDS.STANDARD;
  const res = await switchProfile(target, { pin });
  if (res.ok) {
    const label = PROFILE_LIST.find((p) => p.id === target)?.label || target;
    onSuccess?.(target, `Switched to ${label}.`);
  }
  return res;
}

export function ProfileRowsList({
  activeProfileId,
  onSelectProfile,
  footerText = 'Leaving Kid Mode needs the parent PIN.',
  testIDPrefix = 'profile-switcher',
}) {
  const theme = useTheme();
  const styles = useMemo(() => createProfileSwitcherStyles(theme), [theme]);
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;

  return (
    <GroupedList
      testID={`${testIDPrefix}-list`}
      footer={<Text style={styles.footerText}>{footerText}</Text>}
    >
      {PROFILE_LIST.map((profile) => {
        const active = profile.id === activeProfileId;
        const meta = PROFILE_UI_META[profile.id] || PROFILE_UI_META[PROFILE_IDS.STANDARD];

        const trailingNode = (
          <View style={styles.trailingWrap}>
            {profile.id === PROFILE_IDS.ELDER ? (
              <Text testID={`${testIDPrefix}-elder-aa`} style={styles.aaPreview}>
                Aa
              </Text>
            ) : null}
            {profile.id === PROFILE_IDS.KID ? (
              <Icon
                icon={LockKeyhole}
                size="md"
                color={mutedColor}
                testID={`${testIDPrefix}-kid-lock`}
              />
            ) : null}
            {active ? (
              <Icon
                icon={Check}
                size="md"
                color={theme.colors.primary}
                testID={`${testIDPrefix}-check-${profile.id}`}
              />
            ) : null}
          </View>
        );

        return (
          <View key={profile.id} testID={`profile-card-${profile.id}`}>
            <ListRow
              testID={`profile-select-${profile.id}`}
              title={profile.label}
              subtitle={meta.subtitle}
              selected={active}
              checkmark={false}
              leading={
                <View style={styles.avatarCircle}>
                  <Icon icon={meta.icon} size="md" color={theme.colors.text} />
                </View>
              }
              trailing={trailingNode}
              accessibilityLabel={`${profile.label}. ${meta.subtitle}`}
              onPress={() => onSelectProfile(profile.id)}
            />
          </View>
        );
      })}
    </GroupedList>
  );
}

export function ProfileSwitcherSheet({ visible, onClose, onProfileChanged }) {
  const { activeProfileId, switchProfile } = useApp();
  const [pinStep, setPinStep] = useState(CLOSED_PIN_STEP);
  const [prevVisible, setPrevVisible] = useState(Boolean(visible));

  const isOpen = Boolean(visible);
  if (prevVisible !== isOpen) {
    setPrevVisible(isOpen);
    if (!isOpen) {
      setPinStep(CLOSED_PIN_STEP);
    }
  }

  const handleSelectProfile = (profileId) =>
    runProfileSelectFlow({
      profileId,
      activeProfileId,
      switchProfile,
      onAlreadyActive: () => onClose?.(),
      onNeedPin: (step) => setPinStep(step),
      onSwitched: (id, label) => {
        onProfileChanged?.(id, label);
        onClose?.();
      },
    });

  const handlePinSubmit = (pin) =>
    runProfilePinSubmit({
      pin,
      pinStep,
      switchProfile,
      onSuccess: (id) => {
        const label = PROFILE_LIST.find((p) => p.id === id)?.label || id;
        setPinStep(CLOSED_PIN_STEP);
        onProfileChanged?.(id, label);
        onClose?.();
      },
    });

  const pinTitle = pinStep.mode === 'setup' ? 'Set Parent PIN' : 'Enter parent PIN';
  const pinSubtitle =
    pinStep.mode === 'setup'
      ? 'Choose a 4–8 digit PIN stored securely on this device to lock Kid Mode.'
      : pinStep.corrupt
        ? 'Parent PIN record is corrupted. Kid Mode stays locked for safety.'
        : 'to leave Kid Mode';

  return (
    <>
      <AppSheet
        testID="profile-switcher-sheet"
        visible={isOpen && !pinStep.visible}
        title="Who's using Vedok?"
        subtitle="Each profile has its own text size, tone and chat history."
        onClose={onClose}
        showHeaderDivider={false}
        closeLabel="Close profile switcher"
      >
        <ProfileRowsList
          activeProfileId={activeProfileId}
          onSelectProfile={handleSelectProfile}
          testIDPrefix="profile-switcher"
        />
      </AppSheet>

      <PinModal
        visible={isOpen && pinStep.visible}
        mode={pinStep.mode}
        title={pinTitle}
        subtitle={pinSubtitle}
        lockoutRemainingMs={pinStep.lockoutMs}
        onClose={() => setPinStep(CLOSED_PIN_STEP)}
        onSubmit={handlePinSubmit}
      />
    </>
  );
}
