import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Cpu,
  HardDrive,
  Home,
  LayoutGrid,
  Lock,
  MoreVertical,
  Pin,
  Search,
  Settings,
  ShieldAlert,
  SquarePen,
  Trash2,
  Users,
} from 'lucide-react-native';

import { PROFILE_IDS } from '../config/profiles';
import { useApp } from '../context/AppContext';
import { deleteThread, listThreads, renameThread, togglePinThread } from '../storage/sqlite';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { getPinStatus, verifyKidPin } from '../utils/securePin';
import { subscribeThreadsChanged } from '../utils/threadEvents';
import { groupThreadsByDate } from '../utils/threadGrouping';
import { AppButton } from './AppButton';
import { AppSheet } from './AppSheet';
import { PinModal } from './PinModal';
import { createThreadDrawerStyles } from './ThreadDrawer.styles';

export function ThreadDrawer({ navigation }) {
  const router = useRouter();
  const { activeProfileId, activeProfile } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createThreadDrawerStyles(theme), [theme]);

  const [threads, setThreads] = useState([]);
  const [selectedThread, setSelectedThread] = useState(null);
  const [renameText, setRenameText] = useState('');
  const [pinGate, setPinGate] = useState({ visible: false, route: null, lockoutMs: 0 });

  const isKidMode = activeProfileId === PROFILE_IDS.KID;

  const loadThreads = useCallback(async () => {
    try {
      const rows = await listThreads(activeProfile.id);
      setThreads(Array.isArray(rows) ? rows : []);
    } catch {
      setThreads([]);
    }
  }, [activeProfile.id]);

  useEffect(() => {
    let active = true;
    listThreads(activeProfile.id)
      .then((rows) => {
        if (active) setThreads(Array.isArray(rows) ? rows : []);
      })
      .catch(() => {
        if (active) setThreads([]);
      });
    return () => {
      active = false;
    };
  }, [activeProfile.id]);

  useEffect(() => subscribeThreadsChanged(() => loadThreads()), [loadThreads]);

  const sections = useMemo(() => groupThreadsByDate(threads), [threads]);

  const closeDrawer = useCallback(() => {
    if (navigation && typeof navigation.closeDrawer === 'function') {
      navigation.closeDrawer();
    }
  }, [navigation]);

  const navigateProtected = useCallback(
    async (route) => {
      triggerHaptic('light');
      if (isKidMode && (route === '/models' || route === '/settings' || route === '/storage')) {
        const status = await getPinStatus();
        if (status.state !== 'empty') {
          setPinGate({ visible: true, route, lockoutMs: status.remainingMs });
          return;
        }
      }
      closeDrawer();
      router.push(route);
    },
    [closeDrawer, isKidMode, router],
  );

  const handlePinGateSubmit = useCallback(
    async (pin) => {
      const res = await verifyKidPin(pin);
      if (res.ok && pinGate.route) {
        const target = pinGate.route;
        setPinGate({ visible: false, route: null, lockoutMs: 0 });
        closeDrawer();
        router.push(target);
      }
      return res;
    },
    [closeDrawer, pinGate.route, router],
  );

  const handleNewChat = useCallback(() => {
    triggerHaptic('selection');
    closeDrawer();
    router.navigate({ pathname: '/chat', params: { newChat: String(Date.now()) } });
  }, [closeDrawer, router]);

  const handleOpenThread = useCallback(
    (thread) => {
      triggerHaptic('selection');
      closeDrawer();
      router.navigate({ pathname: '/chat', params: { threadId: thread.id } });
    },
    [closeDrawer, router],
  );

  const handleOpenMenu = useCallback((thread) => {
    triggerHaptic('light');
    setSelectedThread(thread);
    setRenameText(thread.title || '');
  }, []);

  const handleTogglePin = useCallback(async () => {
    if (!selectedThread) return;
    await togglePinThread(selectedThread.id);
    setSelectedThread(null);
    await loadThreads();
  }, [loadThreads, selectedThread]);

  const handleRename = useCallback(async () => {
    if (!selectedThread) return;
    const trimmed = renameText.trim();
    if (!trimmed) return;
    await renameThread(selectedThread.id, trimmed.slice(0, 80));
    setSelectedThread(null);
    await loadThreads();
  }, [loadThreads, renameText, selectedThread]);

  const handleDelete = useCallback(() => {
    if (!selectedThread) return;
    const target = selectedThread;
    Alert.alert('Delete conversation?', `Permanently delete "${target.title || 'Untitled'}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteThread(target.id);
          setSelectedThread(null);
          await loadThreads();
        },
      },
    ]);
  }, [loadThreads, selectedThread]);

  const iconSize = theme.isElder ? 22 : 18;

  return (
    <SafeAreaView edges={['top', 'left', 'bottom']} style={styles.container}>
      <View testID="thread-drawer" style={styles.container}>
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <Text style={styles.brandTitle}>Vedok</Text>
            <View style={styles.profileBadge}>
              <Text style={styles.profileBadgeText}>{activeProfile.shortLabel}</Text>
            </View>
          </View>
          <AppButton
            testID="drawer-new-chat-btn"
            title="New Chat"
            variant="primary"
            icon={<SquarePen size={iconSize} color={theme.colors.textInverse} />}
            onPress={handleNewChat}
          />
          <Pressable
            testID="drawer-search-btn"
            accessibilityRole="button"
            accessibilityLabel="Search chats and offline packs"
            onPress={() => {
              triggerHaptic('light');
              closeDrawer();
              router.push('/search');
            }}
            style={styles.searchBtn}
          >
            <Search size={iconSize} color={theme.colors.textSecondary} />
            <Text style={styles.searchBtnText}>Search chats & packs…</Text>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {sections.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyTitle}>No saved chats yet</Text>
              <Text style={styles.emptyBody}>
                Conversations stay encrypted on-device inside SQLite.
              </Text>
            </View>
          ) : (
            sections.map((section) => (
              <View
                key={section.key}
                testID={`drawer-section-${section.key}`}
                style={styles.section}
              >
                <Text style={styles.sectionTitle}>{section.title}</Text>
                {section.data.map((thread) => (
                  <View key={thread.id} style={styles.threadRow}>
                    <Pressable
                      testID={`drawer-thread-${thread.id}`}
                      accessibilityRole="button"
                      accessibilityLabel={`Open chat ${thread.title || 'Untitled'}`}
                      onPress={() => handleOpenThread(thread)}
                      onLongPress={() => handleOpenMenu(thread)}
                      style={({ pressed }) => [
                        styles.threadPressArea,
                        pressed && styles.threadRowPressed,
                      ]}
                    >
                      {thread.pinned ? <Pin size={14} color={theme.colors.primary} /> : null}
                      <Text numberOfLines={1} style={styles.threadTitle}>
                        {thread.title || 'Untitled chat'}
                      </Text>
                    </Pressable>
                    <Pressable
                      testID={`drawer-thread-menu-${thread.id}`}
                      accessibilityRole="button"
                      accessibilityLabel={`Options for ${thread.title || 'Untitled chat'}`}
                      onPress={() => handleOpenMenu(thread)}
                      style={styles.menuBtn}
                    >
                      <MoreVertical size={18} color={theme.colors.textSecondary} />
                    </Pressable>
                  </View>
                ))}
              </View>
            ))
          )}
        </ScrollView>

        <View style={styles.footer}>
          {activeProfileId === PROFILE_IDS.ELDER ? (
            <Pressable
              testID="drawer-nav-elder-home"
              accessibilityRole="button"
              accessibilityLabel="Elder Home"
              onPress={() => navigateProtected('/elder')}
              style={({ pressed }) => [styles.navRow, pressed && styles.navRowPressed]}
            >
              <Home size={iconSize} color={theme.colors.primary} />
              <Text style={styles.navRowLabel}>Elder Home</Text>
            </Pressable>
          ) : null}
          <Pressable
            testID="drawer-nav-templates"
            accessibilityRole="button"
            accessibilityLabel="Templates and Workflows"
            onPress={() => navigateProtected('/templates')}
            style={({ pressed }) => [styles.navRow, pressed && styles.navRowPressed]}
          >
            <LayoutGrid size={iconSize} color={theme.colors.text} />
            <Text style={styles.navRowLabel}>Templates</Text>
          </Pressable>
          <Pressable
            testID="drawer-nav-scam-check"
            accessibilityRole="button"
            accessibilityLabel="Scam Check"
            onPress={() => navigateProtected('/scam-check')}
            style={({ pressed }) => [styles.navRow, pressed && styles.navRowPressed]}
          >
            <ShieldAlert size={iconSize} color={theme.colors.text} />
            <Text style={styles.navRowLabel}>Scam Check</Text>
          </Pressable>
          <Pressable
            testID="drawer-nav-models"
            accessibilityRole="button"
            accessibilityLabel={isKidMode ? 'Models and Packs (Parent PIN)' : 'Models and Packs'}
            onPress={() => navigateProtected('/models')}
            style={({ pressed }) => [styles.navRow, pressed && styles.navRowPressed]}
          >
            {isKidMode ? (
              <Lock size={iconSize} color={theme.colors.textSecondary} />
            ) : (
              <Cpu size={iconSize} color={theme.colors.text} />
            )}
            <Text style={styles.navRowLabel}>Models & Life Packs</Text>
          </Pressable>
          <Pressable
            testID="drawer-nav-storage"
            accessibilityRole="button"
            accessibilityLabel={
              isKidMode ? 'Storage and Integrity (Parent PIN)' : 'Storage and Integrity'
            }
            onPress={() => navigateProtected('/storage')}
            style={({ pressed }) => [styles.navRow, pressed && styles.navRowPressed]}
          >
            {isKidMode ? (
              <Lock size={iconSize} color={theme.colors.textSecondary} />
            ) : (
              <HardDrive size={iconSize} color={theme.colors.text} />
            )}
            <Text style={styles.navRowLabel}>Storage & Integrity</Text>
          </Pressable>
          <Pressable
            testID="drawer-nav-profiles"
            accessibilityRole="button"
            accessibilityLabel="Family Profiles"
            onPress={() => navigateProtected('/profiles')}
            style={({ pressed }) => [styles.navRow, pressed && styles.navRowPressed]}
          >
            <Users size={iconSize} color={theme.colors.text} />
            <Text style={styles.navRowLabel}>Family Profiles</Text>
          </Pressable>
          <Pressable
            testID="drawer-nav-settings"
            accessibilityRole="button"
            accessibilityLabel={isKidMode ? 'Settings (Parent PIN)' : 'Settings'}
            onPress={() => navigateProtected('/settings')}
            style={({ pressed }) => [styles.navRow, pressed && styles.navRowPressed]}
          >
            {isKidMode ? (
              <Lock size={iconSize} color={theme.colors.textSecondary} />
            ) : (
              <Settings size={iconSize} color={theme.colors.text} />
            )}
            <Text style={styles.navRowLabel}>Settings</Text>
          </Pressable>
        </View>
      </View>

      <AppSheet
        testID="thread-options-sheet"
        visible={Boolean(selectedThread)}
        title="Manage Conversation"
        subtitle={selectedThread?.title || 'Untitled chat'}
        onClose={() => setSelectedThread(null)}
      >
        <View style={styles.sheetActions}>
          <TextInput
            testID="thread-rename-input"
            value={renameText}
            onChangeText={setRenameText}
            placeholder="Conversation title"
            placeholderTextColor={theme.colors.textSecondary}
            accessibilityLabel="Rename conversation"
            style={styles.sheetInput}
          />
          <View style={styles.sheetBtnRow}>
            <AppButton
              testID="thread-rename-save-btn"
              title="Rename"
              variant="primary"
              onPress={handleRename}
              style={styles.flex}
            />
            <AppButton
              testID="thread-pin-toggle-btn"
              title={selectedThread?.pinned ? 'Unpin' : 'Pin'}
              variant="secondary"
              icon={<Pin size={16} color={theme.colors.text} />}
              onPress={handleTogglePin}
              style={styles.flex}
            />
          </View>
          <AppButton
            testID="thread-delete-btn"
            title="Delete Conversation"
            variant="danger"
            icon={<Trash2 size={16} color={theme.colors.textInverse} />}
            onPress={handleDelete}
          />
        </View>
      </AppSheet>

      <PinModal
        visible={pinGate.visible}
        mode="verify"
        lockoutRemainingMs={pinGate.lockoutMs}
        title="Parent PIN Required"
        subtitle="Enter the parent PIN to open protected screens while in Kid Mode."
        onClose={() => setPinGate({ visible: false, route: null, lockoutMs: 0 })}
        onSubmit={handlePinGateSubmit}
      />
    </SafeAreaView>
  );
}
