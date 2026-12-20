import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LayoutGrid, Library, LockKeyhole, MessageSquare, Settings } from 'lucide-react-native';

import { ChatTopBar } from '../../src/components/ChatTopBar';
import { Icon } from '../../src/components/Icon';
import { ModelSwitcherSheet } from '../../src/components/ModelSwitcherSheet';
import { PinModal } from '../../src/components/PinModal';
import { ProfileSwitcherSheet } from '../../src/components/ProfileSwitcherSheet';
import { RecentChatsSheet } from '../../src/components/RecentChatsSheet';
import { PROFILE_IDS } from '../../src/config/profiles';
import { useApp } from '../../src/context/AppContext';
import { useTheme } from '../../src/theme/ThemeProvider';
import { triggerHaptic } from '../../src/utils/haptics';
import { getPinStatus, verifyKidPin } from '../../src/utils/securePin';

function TabIconWithLock({ icon, color, size, locked, lockColor, lockTestID, styles }) {
  return (
    <View style={styles.iconWrap}>
      <Icon icon={icon} size={size} color={color} />
      {locked ? (
        <View testID={lockTestID} style={styles.lockBadge}>
          <Icon icon={LockKeyhole} size={12} color={lockColor} />
        </View>
      ) : null}
    </View>
  );
}

function ChatTabHeader() {
  const router = useRouter();
  const {
    activeProfile,
    activeProfileId,
    installedModels,
    activeModel,
    modelLoading,
    selectModel,
  } = useApp();
  const [recentVisible, setRecentVisible] = useState(false);
  const [modelSheetVisible, setModelSheetVisible] = useState(false);
  const [profileSheetVisible, setProfileSheetVisible] = useState(false);
  const [pinGate, setPinGate] = useState({ visible: false, lockoutMs: 0 });

  const isKidMode = activeProfileId === PROFILE_IDS.KID;

  const handleOpenLibraryFromModelSheet = useCallback(async () => {
    if (isKidMode) {
      const status = await getPinStatus();
      if (status.state !== 'empty') {
        setPinGate({ visible: true, lockoutMs: status.remainingMs || 0 });
        return;
      }
    }
    router.navigate('/(tabs)/library');
  }, [isKidMode, router]);

  const handlePinSubmit = useCallback(
    async (pin) => {
      const res = await verifyKidPin(pin);
      if (res.ok) {
        setPinGate({ visible: false, lockoutMs: 0 });
        await Promise.resolve();
        router.navigate('/(tabs)/library');
      }
      return res;
    },
    [router],
  );

  return (
    <>
      <ChatTopBar
        includeTopSafeArea
        activeProfile={activeProfile}
        activeModel={activeModel}
        modelLoading={modelLoading}
        onPressProfile={() => setProfileSheetVisible(true)}
        onPressModel={() => setModelSheetVisible(true)}
        onPressNewChat={() =>
          router.navigate({ pathname: '/(tabs)/chat', params: { newChat: String(Date.now()) } })
        }
        onPressRecentChats={() => setRecentVisible(true)}
      />
      <ProfileSwitcherSheet
        visible={profileSheetVisible}
        onClose={() => setProfileSheetVisible(false)}
      />
      <RecentChatsSheet visible={recentVisible} onClose={() => setRecentVisible(false)} />
      <ModelSwitcherSheet
        visible={modelSheetVisible}
        installedModels={installedModels}
        activeModelId={activeModel?.id || null}
        loading={modelLoading}
        onSelectModel={selectModel}
        onOpenModels={handleOpenLibraryFromModelSheet}
        onClose={() => setModelSheetVisible(false)}
      />
      <PinModal
        visible={pinGate.visible}
        mode="verify"
        lockoutRemainingMs={pinGate.lockoutMs}
        title="Enter Parent PIN"
        subtitle="Kid Mode is locked. Enter the parent PIN to open Library."
        onClose={() => setPinGate({ visible: false, lockoutMs: 0 })}
        onSubmit={handlePinSubmit}
      />
    </>
  );
}

export default function TabsLayout() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { activeProfileId } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createTabStyles(theme, insets.bottom), [insets.bottom, theme]);

  const [pinGate, setPinGate] = useState({ visible: false, targetTab: null, lockoutMs: 0 });
  const isKidMode = activeProfileId === PROFILE_IDS.KID;
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const tabIconSize = theme.isElder ? 28 : theme.icon.lg;

  const handleProtectedTabPress = useCallback(
    (tabName) => (e) => {
      if (!isKidMode) {
        triggerHaptic('selection');
        return;
      }
      e.preventDefault();
      triggerHaptic('light');
      const targetRoute =
        tabName === 'library'
          ? '/(tabs)/library'
          : tabName === 'tools'
            ? '/(tabs)/tools'
            : '/(tabs)/settings';
      getPinStatus()
        .then((status) => {
          if (status.state === 'empty') {
            triggerHaptic('selection');
            router.navigate(targetRoute);
            return;
          }
          setPinGate({
            visible: true,
            targetTab: tabName,
            lockoutMs: status.remainingMs || 0,
          });
        })
        .catch(() => {
          setPinGate({ visible: true, targetTab: tabName, lockoutMs: 0 });
        });
    },
    [isKidMode, router],
  );

  const handlePinVerify = useCallback(
    async (pin) => {
      const res = await verifyKidPin(pin);
      if (res.ok && pinGate.targetTab) {
        const targetRoute =
          pinGate.targetTab === 'library'
            ? '/(tabs)/library'
            : pinGate.targetTab === 'tools'
              ? '/(tabs)/tools'
              : '/(tabs)/settings';
        // Dismiss PIN sheet before navigating to target tab (T4).
        setPinGate({ visible: false, targetTab: null, lockoutMs: 0 });
        triggerHaptic('selection');
        await Promise.resolve();
        router.navigate(targetRoute);
      }
      return res;
    },
    [pinGate.targetTab, router],
  );

  const screenOptions = useMemo(
    () => ({
      headerStyle: { backgroundColor: theme.colors.surface },
      headerTintColor: theme.colors.text,
      headerShadowVisible: false,
      sceneStyle: { backgroundColor: theme.colors.background },
      tabBarActiveTintColor: theme.colors.primary,
      tabBarInactiveTintColor: mutedColor,
      tabBarHideOnKeyboard: true,
      tabBarStyle: styles.tabBar,
      tabBarLabelStyle: styles.tabLabel,
      animation: theme.motion.reduceMotion ? 'none' : 'fade',
      transitionSpec: {
        animation: 'timing',
        config: { duration: theme.motion.durations.micro },
      },
    }),
    [
      mutedColor,
      styles.tabBar,
      styles.tabLabel,
      theme.colors.background,
      theme.colors.primary,
      theme.colors.surface,
      theme.colors.text,
      theme.motion.durations.micro,
      theme.motion.reduceMotion,
    ],
  );

  const renderChatHeader = useCallback(() => <ChatTabHeader />, []);

  return (
    <>
      <Tabs screenOptions={screenOptions}>
        <Tabs.Screen
          name="chat"
          options={{
            title: 'Chat',
            tabBarLabel: 'Chat',
            tabBarButtonTestID: 'tab-chat',
            tabBarAccessibilityLabel: 'Chat',
            headerShown: true,
            header: renderChatHeader,
            tabBarIcon: ({ color }) => (
              <Icon icon={MessageSquare} size={tabIconSize} color={color} />
            ),
          }}
          listeners={{
            tabPress: () => {
              triggerHaptic('selection');
            },
          }}
        />
        <Tabs.Screen
          name="tools"
          options={{
            title: 'Tools',
            tabBarLabel: 'Tools',
            href: isKidMode ? null : undefined,
            tabBarButtonTestID: 'tab-tools',
            tabBarAccessibilityLabel: isKidMode ? 'Tools (Parent PIN required)' : 'Tools',
            headerShown: false,
            tabBarIcon: ({ color }) => (
              <TabIconWithLock
                icon={LayoutGrid}
                size={tabIconSize}
                color={color}
                locked={isKidMode}
                lockColor={mutedColor}
                lockTestID="tab-tools-lock-badge"
                styles={styles}
              />
            ),
          }}
          listeners={{
            tabPress: handleProtectedTabPress('tools'),
          }}
        />
        <Tabs.Screen
          name="library"
          options={{
            title: 'Library',
            tabBarLabel: 'Library',
            tabBarButtonTestID: 'tab-library',
            tabBarAccessibilityLabel: isKidMode ? 'Library (Parent PIN required)' : 'Library',
            tabBarIcon: ({ color }) => (
              <TabIconWithLock
                icon={Library}
                size={tabIconSize}
                color={color}
                locked={isKidMode}
                lockColor={mutedColor}
                lockTestID="tab-library-lock-badge"
                styles={styles}
              />
            ),
          }}
          listeners={{
            tabPress: handleProtectedTabPress('library'),
          }}
        />
        <Tabs.Screen
          name="settings"
          options={{
            title: 'Settings',
            tabBarLabel: 'Settings',
            tabBarButtonTestID: 'tab-settings',
            tabBarAccessibilityLabel: isKidMode ? 'Settings (Parent PIN required)' : 'Settings',
            tabBarIcon: ({ color }) => (
              <TabIconWithLock
                icon={Settings}
                size={tabIconSize}
                color={color}
                locked={isKidMode}
                lockColor={mutedColor}
                lockTestID="tab-settings-lock-badge"
                styles={styles}
              />
            ),
          }}
          listeners={{
            tabPress: handleProtectedTabPress('settings'),
          }}
        />
      </Tabs>

      <PinModal
        visible={pinGate.visible}
        mode="verify"
        lockoutRemainingMs={pinGate.lockoutMs}
        title="Enter Parent PIN"
        subtitle={
          pinGate.targetTab === 'library'
            ? 'Kid Mode is locked. Enter the parent PIN to open Library.'
            : pinGate.targetTab === 'tools'
              ? 'Kid Mode is locked. Enter the parent PIN to open Tools.'
              : 'Kid Mode is locked. Enter the parent PIN to open Settings.'
        }
        onClose={() => setPinGate({ visible: false, targetTab: null, lockoutMs: 0 })}
        onSubmit={handlePinVerify}
      />
    </>
  );
}

const createTabStyles = (theme, bottomInset) => {
  const hairlineColor = theme.colors.hairline || theme.colors.border;
  const baseHeight = theme.isElder ? 68 : 56;
  const padBottom = Math.max(bottomInset, theme.spacing.xs);

  return StyleSheet.create({
    tabBar: {
      backgroundColor: theme.colors.surface,
      borderTopColor: hairlineColor,
      borderTopWidth: theme.metrics.borderWidth.hairline,
      height: baseHeight + bottomInset,
      paddingTop: theme.spacing.xs,
      paddingBottom: padBottom,
      elevation: 0,
      shadowOpacity: 0,
    },
    tabLabel: {
      ...theme.typography.tabLabel,
      fontWeight: theme.typography.weights.medium,
    },
    iconWrap: {
      position: 'relative',
      alignItems: 'center',
      justifyContent: 'center',
    },
    lockBadge: {
      position: 'absolute',
      top: -4,
      right: -8,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
};
