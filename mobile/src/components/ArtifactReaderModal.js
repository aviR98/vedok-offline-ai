import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, Copy, Share2, X } from 'lucide-react-native';

import { useReduceMotion } from '../hooks/useReduceMotion';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';

export function extractCodeArtifacts(markdownText) {
  const text = String(markdownText || '');
  const regex = /```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g;
  const blocks = [];
  let match = regex.exec(text);
  while (match) {
    blocks.push({
      language: match[1]?.trim() || 'text',
      code: match[2] || '',
    });
    match = regex.exec(text);
  }
  return blocks;
}

export function ArtifactReaderModal({ visible, message, onClose }) {
  const theme = useTheme();
  const reduceMotion = useReduceMotion();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [selectedTab, setSelectedTab] = useState(0);
  const [copied, setCopied] = useState(false);

  const blocks = useMemo(() => extractCodeArtifacts(message?.content || ''), [message?.content]);
  const tabs = useMemo(() => {
    const items = blocks.map((b, i) => ({
      id: `code-${i}`,
      label: `${b.language.toUpperCase()} #${i + 1}`,
      content: b.code,
      isCode: true,
    }));
    items.push({
      id: 'full',
      label: 'Full Text',
      content: String(message?.content || ''),
      isCode: false,
    });
    return items;
  }, [blocks, message?.content]);

  const activeTab = tabs[selectedTab] || tabs[0];

  const handleCopy = async () => {
    await Clipboard.setStringAsync(activeTab?.content || '');
    triggerHaptic('selection');
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleShare = async () => {
    try {
      await Share.share({ message: activeTab?.content || '' });
    } catch {
      // Ignore canceled share sheet.
    }
  };

  const lines = useMemo(() => String(activeTab?.content || '').split('\n'), [activeTab?.content]);

  return (
    <Modal
      visible={Boolean(visible)}
      animationType={reduceMotion ? 'none' : 'slide'}
      onRequestClose={onClose}
    >
      <SafeAreaView testID="artifact-reader-modal" style={styles.root}>
        <View style={styles.header}>
          <Text style={styles.title}>Artifact & Code Reader</Text>
          <View style={styles.headerActions}>
            <Pressable
              testID="artifact-copy-btn"
              accessibilityRole="button"
              accessibilityLabel="Copy content"
              onPress={handleCopy}
              style={styles.iconBtn}
            >
              {copied ? (
                <Check size={20} color={theme.colors.success} />
              ) : (
                <Copy size={20} color={theme.colors.text} />
              )}
            </Pressable>
            <Pressable
              testID="artifact-share-btn"
              accessibilityRole="button"
              accessibilityLabel="Share content"
              onPress={handleShare}
              style={styles.iconBtn}
            >
              <Share2 size={20} color={theme.colors.text} />
            </Pressable>
            <Pressable
              testID="artifact-close-btn"
              accessibilityRole="button"
              accessibilityLabel="Close reader"
              onPress={onClose}
              style={styles.iconBtn}
            >
              <X size={20} color={theme.colors.text} />
            </Pressable>
          </View>
        </View>

        {tabs.length > 1 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.tabStrip}
            contentContainerStyle={styles.tabStripContent}
          >
            {tabs.map((tab, idx) => {
              const active = idx === selectedTab;
              return (
                <Pressable
                  key={tab.id}
                  testID={`artifact-tab-${tab.id}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setSelectedTab(idx)}
                  style={[styles.tabChip, active && styles.tabChipActive]}
                >
                  <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        <ScrollView contentContainerStyle={styles.bodyContent}>
          {activeTab?.isCode ? (
            <ScrollView horizontal contentContainerStyle={styles.codeCard}>
              <View>
                {lines.map((line, i) => (
                  <View key={`line-${i}`} style={styles.lineRow}>
                    <Text style={styles.lineNum}>{String(i + 1).padStart(3, ' ')}</Text>
                    <Text selectable style={styles.codeLine}>
                      {line}
                    </Text>
                  </View>
                ))}
              </View>
            </ScrollView>
          ) : (
            <View style={styles.textCard}>
              <Text selectable style={styles.fullText}>
                {activeTab?.content || ''}
              </Text>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderBottomColor: theme.colors.border,
      borderBottomWidth: theme.metrics.borderWidth.hairline,
      backgroundColor: theme.colors.surface,
    },
    title: {
      ...theme.typography.subtitle,
      color: theme.colors.text,
      flex: 1,
    },
    headerActions: {
      flexDirection: 'row',
      gap: theme.spacing.xs,
    },
    iconBtn: {
      minWidth: theme.minTouchTarget,
      minHeight: theme.minTouchTarget,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radii.sm,
      backgroundColor: theme.colors.surfaceAlt,
    },
    tabStrip: {
      flexGrow: 0,
      backgroundColor: theme.colors.surface,
      borderBottomColor: theme.colors.border,
      borderBottomWidth: theme.metrics.borderWidth.hairline,
    },
    tabStripContent: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      gap: theme.spacing.xs,
    },
    tabChip: {
      minHeight: theme.minTouchTarget,
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.surfaceAlt,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
    },
    tabChipActive: {
      backgroundColor: theme.colors.primarySoft,
      borderColor: theme.colors.primary,
    },
    tabText: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
    tabTextActive: {
      color: theme.colors.primary,
    },
    bodyContent: {
      padding: theme.spacing.md,
      paddingBottom: theme.spacing.xxl,
    },
    codeCard: {
      backgroundColor: theme.colors.codeBackground,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.md,
      padding: theme.spacing.md,
      minWidth: '100%',
    },
    lineRow: {
      flexDirection: 'row',
      gap: theme.spacing.md,
    },
    lineNum: {
      ...theme.typography.mono,
      color: theme.colors.textSecondary,
      userSelect: 'none',
    },
    codeLine: {
      ...theme.typography.mono,
      color: theme.colors.codeText,
    },
    textCard: {
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      borderWidth: theme.metrics.borderWidth.hairline,
      borderRadius: theme.radii.md,
      padding: theme.spacing.lg,
    },
    fullText: {
      ...theme.typography.body,
      color: theme.colors.text,
    },
  });
