import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { BookOpen, MessageSquare, Search, X } from 'lucide-react-native';

import { useApp } from '../context/AppContext';
import { packSearchService } from '../services/PackSearchService';
import { searchThreadsAndMessages } from '../storage/sqlite';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { ScreenContainer } from '../components/ScreenContainer';
import { createSearchStyles } from './SearchScreen.styles';

const DEBOUNCE_MS = 180;

export function SearchScreen() {
  const router = useRouter();
  const { activeProfile, installedPacks } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createSearchStyles(theme), [theme]);

  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState({ threads: [], messages: [], packs: [] });

  const runSearch = useCallback(
    async (raw) => {
      const trimmed = raw.trim();
      if (!trimmed) {
        setResults({ threads: [], messages: [], packs: [] });
        setSearching(false);
        return;
      }
      setSearching(true);
      try {
        const [chatHits, packHits] = await Promise.all([
          searchThreadsAndMessages(trimmed, { limit: 20, profileId: activeProfile.id }),
          packSearchService.searchAllPacks({ packs: installedPacks, query: trimmed, topK: 4 }),
        ]);
        setResults({
          threads: Array.isArray(chatHits?.threads) ? chatHits.threads : [],
          messages: Array.isArray(chatHits?.messages) ? chatHits.messages : [],
          packs: Array.isArray(packHits) ? packHits : [],
        });
      } catch {
        setResults({ threads: [], messages: [], packs: [] });
      } finally {
        setSearching(false);
      }
    },
    [activeProfile.id, installedPacks],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      runSearch(query);
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query, runSearch]);

  const totalHits = results.threads.length + results.messages.length + results.packs.length;

  return (
    <ScreenContainer padded>
      <View style={styles.searchBar}>
        <Search size={18} color={theme.colors.textSecondary} />
        <TextInput
          testID="global-search-input"
          value={query}
          onChangeText={setQuery}
          placeholder="Search threads, messages & life packs…"
          placeholderTextColor={theme.colors.textSecondary}
          returnKeyType="search"
          autoCorrect={false}
          accessibilityLabel="Global offline search"
          style={styles.input}
        />
        {query ? (
          <Pressable
            testID="global-search-clear"
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            onPress={() => setQuery('')}
            style={styles.clearBtn}
          >
            <X size={18} color={theme.colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>

      {searching ? <Text style={styles.statusText}>Searching local SQLite indexes…</Text> : null}

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {!query.trim() ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyTitle}>Search Everything Offline</Text>
            <Text style={styles.emptyBody}>
              Find past conversations, messages, and Life Pack articles with zero internet access.
            </Text>
          </View>
        ) : totalHits === 0 && !searching ? (
          <View testID="global-search-empty" style={styles.emptyWrap}>
            <Text style={styles.emptyTitle}>No matches found</Text>
            <Text style={styles.emptyBody}>Try a shorter keyword or check installed packs.</Text>
          </View>
        ) : null}

        {results.threads.length > 0 ? (
          <View testID="search-section-threads" style={styles.section}>
            <Text style={styles.sectionTitle}>Conversations ({results.threads.length})</Text>
            {results.threads.map((thread) => (
              <Pressable
                key={thread.id}
                testID={`search-thread-${thread.id}`}
                accessibilityRole="button"
                onPress={() => {
                  triggerHaptic('selection');
                  router.navigate({ pathname: '/chat', params: { threadId: thread.id } });
                }}
                style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
              >
                <View style={styles.cardHeader}>
                  <MessageSquare size={16} color={theme.colors.primary} />
                  <Text numberOfLines={1} style={styles.cardTitle}>
                    {thread.title || 'Untitled chat'}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}

        {results.messages.length > 0 ? (
          <View testID="search-section-messages" style={styles.section}>
            <Text style={styles.sectionTitle}>Messages ({results.messages.length})</Text>
            {results.messages.map((msg) => (
              <Pressable
                key={msg.id}
                testID={`search-message-${msg.id}`}
                accessibilityRole="button"
                onPress={() => {
                  triggerHaptic('selection');
                  router.navigate({ pathname: '/chat', params: { threadId: msg.thread_id } });
                }}
                style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
              >
                <Text numberOfLines={1} style={styles.cardMeta}>
                  {msg.thread_title || 'Conversation'} · {msg.role === 'user' ? 'You' : 'Vedok'}
                </Text>
                <Text numberOfLines={2} style={styles.cardSnippet}>
                  {msg.content}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {results.packs.length > 0 ? (
          <View testID="search-section-packs" style={styles.section}>
            <Text style={styles.sectionTitle}>Life Pack Articles ({results.packs.length})</Text>
            {results.packs.map((hit) => (
              <Pressable
                key={`${hit.packId}-${hit.id}`}
                testID={`search-pack-${hit.packId}-${hit.id}`}
                accessibilityRole="button"
                onPress={() => {
                  triggerHaptic('selection');
                  router.push({
                    pathname: '/packs/reader',
                    params: { packId: hit.packId, entryId: hit.id },
                  });
                }}
                style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
              >
                <View style={styles.cardHeader}>
                  <BookOpen size={16} color={theme.colors.accent} />
                  <Text numberOfLines={1} style={styles.cardTitle}>
                    {hit.title}
                  </Text>
                </View>
                <Text numberOfLines={1} style={styles.cardMeta}>
                  {hit.packTitle || hit.packId}
                </Text>
                <Text numberOfLines={2} style={styles.cardSnippet}>
                  {hit.snippet}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </ScreenContainer>
  );
}
