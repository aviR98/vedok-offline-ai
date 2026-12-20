import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { BookOpen, MessageSquare, Search, X } from 'lucide-react-native';

import { useApp } from '../context/AppContext';
import { packSearchService } from '../services/PackSearchService';
import { searchThreadsAndMessages } from '../storage/sqlite';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { GroupedList } from '../components/GroupedList';
import { Icon } from '../components/Icon';
import { ListRow } from '../components/ListRow';
import { ScreenContainer } from '../components/ScreenContainer';
import { createSearchStyles } from './SearchScreen.styles';

const DEBOUNCE_MS = 180;

export function SearchScreen() {
  const router = useRouter();
  const { activeProfile, installedPacks } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createSearchStyles(theme), [theme]);
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;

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
        <Icon icon={Search} size="md" color={mutedColor} />
        <TextInput
          testID="global-search-input"
          value={query}
          onChangeText={setQuery}
          placeholder="Search threads, messages & life packs…"
          placeholderTextColor={mutedColor}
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
            style={({ pressed }) => [styles.clearBtn, pressed && styles.clearBtnPressed]}
          >
            <Icon icon={X} size="md" color={mutedColor} />
          </Pressable>
        ) : null}
      </View>

      {searching ? <Text style={styles.statusText}>Searching on this phone…</Text> : null}

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {!query.trim() ? (
          <View style={styles.emptyWrap}>
            <Icon icon={Search} size="xl" color={mutedColor} />
            <Text style={styles.emptyTitle}>Search everything offline</Text>
            <Text style={styles.emptyBody}>
              Find past conversations, messages, and Life Pack articles with zero internet access.
            </Text>
          </View>
        ) : totalHits === 0 && !searching ? (
          <View testID="global-search-empty" style={styles.emptyWrap}>
            <Icon icon={Search} size="xl" color={mutedColor} />
            <Text style={styles.emptyTitle}>No matches found</Text>
            <Text style={styles.emptyBody}>Try a shorter keyword or check installed packs.</Text>
          </View>
        ) : null}

        {results.threads.length > 0 ? (
          <GroupedList
            testID="search-section-threads"
            label={`Conversations (${results.threads.length})`}
          >
            {results.threads.map((thread) => (
              <ListRow
                key={thread.id}
                testID={`search-thread-${thread.id}`}
                icon={MessageSquare}
                iconColor={theme.colors.primary}
                title={thread.title || 'Untitled chat'}
                titleNumberOfLines={1}
                chevron
                onPress={() => {
                  triggerHaptic('selection');
                  router.navigate({ pathname: '/(tabs)/chat', params: { threadId: thread.id } });
                }}
              />
            ))}
          </GroupedList>
        ) : null}

        {results.messages.length > 0 ? (
          <GroupedList
            testID="search-section-messages"
            label={`Messages (${results.messages.length})`}
          >
            {results.messages.map((msg) => (
              <ListRow
                key={msg.id}
                testID={`search-message-${msg.id}`}
                title={`${msg.thread_title || 'Conversation'} · ${msg.role === 'user' ? 'You' : 'Vedok'}`}
                titleNumberOfLines={1}
                subtitle={msg.content}
                subtitleNumberOfLines={2}
                chevron
                onPress={() => {
                  triggerHaptic('selection');
                  router.navigate({
                    pathname: '/(tabs)/chat',
                    params: { threadId: msg.thread_id },
                  });
                }}
              />
            ))}
          </GroupedList>
        ) : null}

        {results.packs.length > 0 ? (
          <GroupedList
            testID="search-section-packs"
            label={`Life Pack articles (${results.packs.length})`}
          >
            {results.packs.map((hit) => (
              <ListRow
                key={`${hit.packId}-${hit.id}`}
                testID={`search-pack-${hit.packId}-${hit.id}`}
                icon={BookOpen}
                iconColor={theme.colors.primary}
                title={hit.title}
                titleNumberOfLines={1}
                meta={hit.packTitle || hit.packId}
                subtitle={hit.snippet}
                subtitleNumberOfLines={2}
                chevron
                onPress={() => {
                  triggerHaptic('selection');
                  router.push({
                    pathname: '/packs/reader',
                    params: { packId: hit.packId, entryId: hit.id },
                  });
                }}
              />
            ))}
          </GroupedList>
        ) : null}
      </ScrollView>
    </ScreenContainer>
  );
}
