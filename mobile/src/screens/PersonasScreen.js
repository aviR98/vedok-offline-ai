import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, ScrollView, Text, TextInput, View } from 'react-native';
import { CircleCheck, Plus, Trash2 } from 'lucide-react-native';

import { AppButton } from '../components/AppButton';
import { AppSheet } from '../components/AppSheet';
import { Icon } from '../components/Icon';
import { ScreenContainer } from '../components/ScreenContainer';
import { useApp } from '../context/AppContext';
import { deletePersona, listPersonas, upsertPersona } from '../storage/sqlite';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { createPersonasStyles } from './PersonasScreen.styles';

function makePersonaId() {
  return `persona-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function PersonasScreen() {
  const { activePersonaId, updateActivePersonaId } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createPersonasStyles(theme), [theme]);
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const onPrimaryColor = theme.colors.onPrimary || theme.colors.textInverse;
  const onDangerColor = theme.colors.onDanger || theme.colors.textInverse;

  const [personas, setPersonas] = useState([]);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState({ id: null, name: '', description: '', systemPrompt: '' });

  const load = useCallback(async () => {
    try {
      const rows = await listPersonas();
      setPersonas(rows || []);
    } catch {
      setPersonas([]);
    }
  }, []);

  useEffect(() => {
    let active = true;
    listPersonas()
      .then((rows) => {
        if (active) setPersonas(rows || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const openNew = () => {
    setEditing({ id: null, name: '', description: '', systemPrompt: '' });
    setSheetOpen(true);
  };

  const openEdit = (p) => {
    setEditing({
      id: p.id,
      name: p.name || '',
      description: p.description || '',
      systemPrompt: p.system_prompt || '',
    });
    setSheetOpen(true);
  };

  const handleSave = async () => {
    if (!editing.name.trim()) {
      Alert.alert('Name required', 'Enter a short name for this persona.');
      return;
    }
    await upsertPersona({
      id: editing.id || makePersonaId(),
      name: editing.name.trim(),
      description: editing.description.trim(),
      system_prompt: editing.systemPrompt.trim(),
    });
    setSheetOpen(false);
    triggerHaptic('success');
    await load();
  };

  const handleDelete = (p) => {
    Alert.alert('Delete persona?', `Remove "${p.name}" from this device?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deletePersona(p.id);
          if (activePersonaId === p.id) {
            updateActivePersonaId(null);
          }
          await load();
        },
      },
    ]);
  };

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.headline}>Personas & Projects</Text>
          <Text style={styles.subtitle}>
            Save custom offline system instructions for study coaches, writing helpers, or field
            checklists.
          </Text>
        </View>

        <AppButton
          testID="personas-new-btn"
          title="New Custom Persona"
          icon={<Icon icon={Plus} size="md" color={onPrimaryColor} />}
          onPress={openNew}
        />

        <View style={[styles.card, !activePersonaId && styles.cardActive]}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>Profile Default</Text>
            {!activePersonaId ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>Active</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.body}>
            Uses the built-in system prompt for your current Family Profile.
          </Text>
          <AppButton
            title={!activePersonaId ? 'Using Default' : 'Use Default Prompt'}
            variant={!activePersonaId ? 'secondary' : 'ghost'}
            disabled={!activePersonaId}
            onPress={() => {
              triggerHaptic('selection');
              updateActivePersonaId(null);
            }}
          />
        </View>

        {personas.map((p) => {
          const active = activePersonaId === p.id;
          return (
            <View
              key={p.id}
              testID={`persona-card-${p.id}`}
              style={[styles.card, active && styles.cardActive]}
            >
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>{p.name}</Text>
                {active ? <Icon icon={CircleCheck} size="md" color={theme.colors.primary} /> : null}
              </View>
              {p.description ? <Text style={styles.body}>{p.description}</Text> : null}
              {p.system_prompt ? (
                <Text numberOfLines={3} style={styles.promptPreview}>
                  {p.system_prompt}
                </Text>
              ) : null}
              <View style={styles.btnRow}>
                <AppButton
                  title={active ? 'Active' : 'Activate'}
                  variant={active ? 'secondary' : 'primary'}
                  disabled={active}
                  style={styles.flex}
                  onPress={() => {
                    triggerHaptic('selection');
                    updateActivePersonaId(p.id);
                  }}
                />
                <AppButton
                  title="Edit"
                  variant="secondary"
                  style={styles.flex}
                  onPress={() => openEdit(p)}
                />
                {!p.is_builtin ? (
                  <AppButton
                    title="Delete"
                    variant="danger"
                    icon={<Icon icon={Trash2} size="sm" color={onDangerColor} />}
                    onPress={() => handleDelete(p)}
                  />
                ) : null}
              </View>
            </View>
          );
        })}
      </ScrollView>

      <AppSheet
        testID="persona-editor-sheet"
        visible={sheetOpen}
        title={editing.id ? 'Edit Persona' : 'New Persona'}
        subtitle="Stored strictly on-device in SQLite."
        onClose={() => setSheetOpen(false)}
        footer={<AppButton testID="persona-save-btn" title="Save Persona" onPress={handleSave} />}
      >
        <View style={styles.sheetForm}>
          <Text style={styles.label}>Name</Text>
          <TextInput
            testID="persona-name-input"
            value={editing.name}
            onChangeText={(v) => setEditing((prev) => ({ ...prev, name: v }))}
            placeholder="e.g. Concise Engineer"
            placeholderTextColor={mutedColor}
            style={styles.input}
          />
          <Text style={styles.label}>Short description</Text>
          <TextInput
            value={editing.description}
            onChangeText={(v) => setEditing((prev) => ({ ...prev, description: v }))}
            placeholder="Optional note"
            placeholderTextColor={mutedColor}
            style={styles.input}
          />
          <Text style={styles.label}>System instructions</Text>
          <TextInput
            testID="persona-prompt-input"
            value={editing.systemPrompt}
            onChangeText={(v) => setEditing((prev) => ({ ...prev, systemPrompt: v }))}
            multiline
            placeholder="Describe tone, format, and rules…"
            placeholderTextColor={mutedColor}
            style={[styles.input, styles.inputTall]}
          />
        </View>
      </AppSheet>
    </ScreenContainer>
  );
}
