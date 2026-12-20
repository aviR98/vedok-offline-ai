import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { Plus, Trash2 } from 'lucide-react-native';

import { AppButton } from '../components/AppButton';
import { GroupedList } from '../components/GroupedList';
import { Icon } from '../components/Icon';
import { ListRow } from '../components/ListRow';
import { ScreenContainer } from '../components/ScreenContainer';
import { useApp } from '../context/AppContext';
import {
  clearUserMemory,
  deleteUserMemory,
  listUserMemory,
  toggleUserMemory,
  upsertUserMemory,
} from '../storage/sqlite';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { createMemoryStyles } from './MemoryScreen.styles';

const CATEGORIES = ['preference', 'profile', 'instruction'];

export function MemoryScreen() {
  const { memoryEnabled, updateMemoryEnabled } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createMemoryStyles(theme), [theme]);
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;
  const onPrimaryColor = theme.colors.onPrimary || theme.colors.textInverse;

  const [entries, setEntries] = useState([]);
  const [draft, setDraft] = useState('');
  const [category, setCategory] = useState('preference');

  const load = useCallback(async () => {
    try {
      const rows = await listUserMemory();
      setEntries(rows || []);
    } catch {
      setEntries([]);
    }
  }, []);

  useEffect(() => {
    let active = true;
    listUserMemory()
      .then((rows) => {
        if (active) setEntries(rows || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleAdd = async () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    await upsertUserMemory({
      id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      content: trimmed,
      category,
      enabled: true,
    });
    setDraft('');
    triggerHaptic('success');
    await load();
  };

  const handleToggle = async (item) => {
    await toggleUserMemory(item.id, !item.enabled);
    await load();
  };

  const handleDelete = async (id) => {
    await deleteUserMemory(id);
    await load();
  };

  const handleClearAll = () => {
    Alert.alert('Clear all memories?', 'Deletes every saved note from this device.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear All',
        style: 'destructive',
        onPress: async () => {
          await clearUserMemory();
          await load();
        },
      },
    ]);
  };

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text style={styles.headline}>On-Device Memory</Text>
          <Text style={styles.subtitle}>
            Short preferences and instructions kept strictly inside local SQLite. You control every
            line.
          </Text>
        </View>

        <GroupedList>
          <ListRow
            title="Use Saved Instructions in Chat"
            subtitle="Disabled automatically during Incognito sessions."
            switchProps={{
              testID: 'memory-master-switch',
              value: memoryEnabled,
              onValueChange: updateMemoryEnabled,
              accessibilityLabel: 'Use saved instructions in chat',
            }}
          />
        </GroupedList>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Add Note or Preference</Text>
          <TextInput
            testID="memory-draft-input"
            value={draft}
            onChangeText={setDraft}
            placeholder="e.g. Answer in bullet points with metric units"
            placeholderTextColor={mutedColor}
            style={styles.input}
          />
          <View style={styles.catRow}>
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <Pressable
                  key={cat}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setCategory(cat)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{cat}</Text>
                </Pressable>
              );
            })}
          </View>
          <AppButton
            testID="memory-add-btn"
            title="Save Instruction"
            disabled={!draft.trim()}
            icon={<Icon icon={Plus} size="md" color={onPrimaryColor} />}
            onPress={handleAdd}
          />
        </View>

        {entries.length > 0 ? (
          <GroupedList label="Saved instructions">
            {entries.map((item) => (
              <ListRow
                key={item.id}
                testID={`memory-row-${item.id}`}
                title={item.content}
                subtitle={item.category}
                trailing={
                  <View style={styles.rowTrailing}>
                    <Switch
                      value={Boolean(item.enabled)}
                      onValueChange={() => handleToggle(item)}
                      accessibilityLabel={`Enable memory ${item.content}`}
                      trackColor={{ false: sunkenColor, true: theme.colors.primary }}
                      thumbColor={onPrimaryColor}
                    />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Delete saved instruction"
                      onPress={() => handleDelete(item.id)}
                      style={({ pressed }) => [styles.delBtn, pressed && styles.delBtnPressed]}
                    >
                      <Icon icon={Trash2} size="md" color={theme.colors.danger} />
                    </Pressable>
                  </View>
                }
              />
            ))}
          </GroupedList>
        ) : (
          <Text style={styles.caption}>No saved instructions yet.</Text>
        )}

        {entries.length > 0 ? (
          <AppButton title="Clear All Memories" variant="danger" onPress={handleClearAll} />
        ) : null}
      </ScrollView>
    </ScreenContainer>
  );
}
