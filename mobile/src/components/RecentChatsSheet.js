import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  MessageSquare,
  MessageSquareDashed,
  MoreVertical,
  Pin,
  Search,
  SquarePen,
  Trash2,
} from 'lucide-react-native';

import { useApp } from '../context/AppContext';
import { deleteThread, listThreads, renameThread, togglePinThread } from '../storage/sqlite';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { subscribeThreadsChanged } from '../utils/threadEvents';
import { groupThreadsByDate } from '../utils/threadGrouping';
import { getPackIcon, getPackShortTitle } from './PackPickerSheet';
import { AppButton } from './AppButton';
import { AppSheet } from './AppSheet';
import { GroupedList } from './GroupedList';
import { Icon } from './Icon';
import { ListRow } from './ListRow';
import { createRecentChatsStyles } from './RecentChatsSheet.styles';

function formatThreadTime(ts) {
  const numeric = Number(ts);
  if (!Number.isFinite(numeric) || numeric <= 0) return null;
  const date = new Date(numeric);
  const hours = String(date.getHours()).padStart(2, '0');
  const mins = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${mins}`;
}

function buildThreadMeta(thread, installedPacks) {
  const time = formatThreadTime(thread.updated_at ?? thread.created_at);
  const pack = thread.active_pack_id
    ? (installedPacks || []).find((p) => p.id === thread.active_pack_id)
    : null;
  const packLabel = pack ? getPackShortTitle(pack) : thread.active_pack_id ? 'Pack' : null;
  if (packLabel && time) return `${packLabel} · ${time}`;
  return packLabel || time || null;
}

/**
 * Bottom sheet displaying saved threads grouped by date (Pinned, Today, Yesterday,
 * 7 Days, Older) using AppSheet + GroupedList + ListRow.
 */
export function RecentChatsSheet({
  visible,
  activeThreadId = null,
  onClose,
  onSelectThread,
  onNewChat,
  onSearchPress,
}) {
  const router = useRouter();
  const { activeProfile, installedPacks } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createRecentChatsStyles(theme), [theme]);

  const [threads, setThreads] = useState([]);
  const [selectedThread, setSelectedThread] = useState(null);
  const [prevVisible, setPrevVisible] = useState(Boolean(visible));
  const [renameText, setRenameText] = useState('');

  if (Boolean(visible) !== prevVisible) {
    setPrevVisible(Boolean(visible));
    if (!visible) {
      setSelectedThread(null);
    }
  }

  const profileId = activeProfile?.id || 'standard';
  const profileLabel = activeProfile?.shortLabel || activeProfile?.label || 'Standard';

  const loadThreads = useCallback(async () => {
    try {
      const rows = await listThreads(profileId);
      setThreads(Array.isArray(rows) ? rows : []);
    } catch {
      setThreads([]);
    }
  }, [profileId]);

  useEffect(() => {
    if (!visible) {
      return undefined;
    }
    let active = true;
    listThreads(profileId)
      .then((rows) => {
        if (active) setThreads(Array.isArray(rows) ? rows : []);
      })
      .catch(() => {
        if (active) setThreads([]);
      });
    return () => {
      active = false;
    };
  }, [profileId, visible]);

  useEffect(() => subscribeThreadsChanged(() => loadThreads()), [loadThreads]);

  const sections = useMemo(() => groupThreadsByDate(threads), [threads]);

  const handleClose = useCallback(() => {
    setSelectedThread(null);
    onClose?.();
  }, [onClose]);

  const handleNewChat = useCallback(() => {
    triggerHaptic('selection');
    handleClose();
    if (onNewChat) {
      onNewChat();
    } else {
      router.navigate({ pathname: '/(tabs)/chat', params: { newChat: String(Date.now()) } });
    }
  }, [handleClose, onNewChat, router]);

  const handleSearch = useCallback(() => {
    triggerHaptic('light');
    handleClose();
    if (onSearchPress) {
      onSearchPress();
    } else {
      router.push('/search');
    }
  }, [handleClose, onSearchPress, router]);

  const handleOpenThread = useCallback(
    (thread) => {
      triggerHaptic('selection');
      handleClose();
      if (onSelectThread) {
        onSelectThread(thread);
      } else {
        router.navigate({ pathname: '/(tabs)/chat', params: { threadId: thread.id } });
      }
    },
    [handleClose, onSelectThread, router],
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

  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const onPrimaryColor = theme.colors.onPrimary || theme.colors.textInverse;
  const onDangerColor = theme.colors.onDanger || theme.colors.textInverse;

  return (
    <AppSheet
      testID="recent-chats-sheet"
      visible={Boolean(visible)}
      title={selectedThread ? 'Manage Conversation' : 'Recent Chats'}
      subtitle={
        selectedThread
          ? selectedThread.title || 'Untitled chat'
          : `${profileLabel} · Stored on this phone`
      }
      onClose={handleClose}
      footer={
        selectedThread ? (
          <AppButton
            testID="thread-options-back-btn"
            title="Back to Recent Chats"
            variant="secondary"
            icon={<Icon icon={ArrowLeft} size="md" color={theme.colors.text} />}
            onPress={() => setSelectedThread(null)}
          />
        ) : (
          <AppButton
            testID="recent-chats-new-btn"
            title="New Chat"
            variant="primary"
            icon={<Icon icon={SquarePen} size="md" color={onPrimaryColor} />}
            onPress={handleNewChat}
          />
        )
      }
    >
      {selectedThread ? (
        <View testID="thread-options-panel" style={styles.optionsPanel}>
          <TextInput
            testID="thread-rename-input"
            value={renameText}
            onChangeText={setRenameText}
            placeholder="Conversation title"
            placeholderTextColor={mutedColor}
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
              title={selectedThread.pinned ? 'Unpin' : 'Pin'}
              variant="secondary"
              icon={<Icon icon={Pin} size="sm" color={theme.colors.text} />}
              onPress={handleTogglePin}
              style={styles.flex}
            />
          </View>
          <AppButton
            testID="thread-delete-btn"
            title="Delete Conversation"
            variant="danger"
            icon={<Icon icon={Trash2} size="sm" color={onDangerColor} />}
            onPress={handleDelete}
          />
        </View>
      ) : (
        <View style={styles.body}>
          <GroupedList>
            <ListRow
              testID="recent-chats-search-btn"
              title="Search chats & packs…"
              icon={Search}
              iconColor={mutedColor}
              chevron
              accessibilityLabel="Search chats and offline packs"
              onPress={handleSearch}
            />
          </GroupedList>

          {sections.length === 0 ? (
            <View testID="recent-chats-empty" style={styles.emptyWrap}>
              <Icon icon={MessageSquareDashed} size="xl" color={mutedColor} />
              <Text style={styles.emptyTitle}>No saved chats yet</Text>
              <Text style={styles.emptyBody}>Conversations stay private on this phone.</Text>
            </View>
          ) : (
            sections.map((section) => (
              <GroupedList
                key={section.key}
                testID={`recent-chats-section-${section.key}`}
                label={section.title}
              >
                {section.data.map((thread) => {
                  const isActive = Boolean(activeThreadId && thread.id === activeThreadId);
                  const rowIcon = thread.pinned
                    ? Pin
                    : thread.active_pack_id
                      ? getPackIcon(thread.active_pack_id)
                      : MessageSquare;
                  return (
                    <ListRow
                      key={thread.id}
                      testID={`recent-chats-thread-${thread.id}`}
                      title={thread.title || 'Untitled chat'}
                      titleNumberOfLines={1}
                      meta={buildThreadMeta(thread, installedPacks)}
                      icon={rowIcon}
                      iconColor={thread.pinned || isActive ? theme.colors.primary : mutedColor}
                      selected={isActive}
                      checkmark={false}
                      accessibilityLabel={`Open chat ${thread.title || 'Untitled'}`}
                      onPress={() => handleOpenThread(thread)}
                      onLongPress={() => handleOpenMenu(thread)}
                      trailing={
                        <Pressable
                          testID={`recent-chats-thread-menu-${thread.id}`}
                          accessibilityRole="button"
                          accessibilityLabel={`Options for ${thread.title || 'Untitled chat'}`}
                          onPress={() => handleOpenMenu(thread)}
                          style={({ pressed }) => [
                            styles.menuBtn,
                            pressed && styles.menuBtnPressed,
                          ]}
                        >
                          <Icon icon={MoreVertical} size="md" color={mutedColor} />
                        </Pressable>
                      }
                    />
                  );
                })}
              </GroupedList>
            ))
          )}

          <Text style={styles.emptyBody}>
            Chats are stored only on this phone for the active profile.
          </Text>
        </View>
      )}
    </AppSheet>
  );
}
