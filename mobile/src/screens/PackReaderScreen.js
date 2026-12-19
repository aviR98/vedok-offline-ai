import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Search, X } from 'lucide-react-native';

import { useApp } from '../context/AppContext';
import {
  FIRST_AID_DISCLAIMER,
  FIRST_AID_PACK_ID,
  packSearchService,
} from '../services/PackSearchService';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { AppButton } from '../components/AppButton';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { ScreenContainer } from '../components/ScreenContainer';
import { createPackReaderStyles } from './PackReaderScreen.styles';

const PAGE_SIZE = 30;

export function PackReaderScreen() {
  const params = useLocalSearchParams();
  const packId = Array.isArray(params.packId) ? params.packId[0] : params.packId;
  const entryId = Array.isArray(params.entryId) ? params.entryId[0] : params.entryId;
  const router = useRouter();
  const { installedPacks, firstAidAck, acknowledgeFirstAid } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createPackReaderStyles(theme), [theme]);

  const pack = useMemo(
    () => installedPacks.find((p) => p.id === packId) || installedPacks[0] || null,
    [installedPacks, packId],
  );

  const [query, setQuery] = useState('');
  const [entries, setEntries] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeEntry, setActiveEntry] = useState(null);

  const loadList = useCallback(
    async (searchText, offset = 0, append = false) => {
      if (!pack) return;
      setLoading(true);
      try {
        const res = await packSearchService.browseEntries({
          pack,
          query: searchText,
          offset,
          limit: PAGE_SIZE,
        });
        setEntries((prev) => (append ? [...prev, ...res.entries] : res.entries));
        setHasMore(Boolean(res.hasMore));
      } catch {
        if (!append) setEntries([]);
        setHasMore(false);
      } finally {
        setLoading(false);
      }
    },
    [pack],
  );

  useEffect(() => {
    if (!pack || !entryId) return undefined;
    let active = true;
    packSearchService
      .getEntryById({ pack, entryId })
      .then((item) => {
        if (active && item) setActiveEntry(item);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pack, entryId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadList(query, 0, false);
    }, 150);
    return () => clearTimeout(timer);
  }, [query, loadList]);

  if (!pack) {
    return (
      <ScreenContainer padded>
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyTitle}>No Life Pack Installed</Text>
          <Text style={styles.emptyBody}>
            Download an offline Life Pack from Models & Packs to browse articles without AI.
          </Text>
          <AppButton title="Go to Models & Packs" onPress={() => router.push('/models')} />
        </View>
      </ScreenContainer>
    );
  }

  const showDisclaimer = pack.id === FIRST_AID_PACK_ID;

  if (activeEntry) {
    return (
      <ScreenContainer padded>
        <ScrollView
          contentContainerStyle={styles.articleContainer}
          showsVerticalScrollIndicator={false}
        >
          <AppButton
            testID="pack-reader-back-btn"
            title="Back to Articles"
            variant="secondary"
            icon={<ArrowLeft size={16} color={theme.colors.text} />}
            onPress={() => setActiveEntry(null)}
          />
          {showDisclaimer ? (
            <DisclaimerBanner
              text={FIRST_AID_DISCLAIMER}
              acknowledged={firstAidAck}
              onAcknowledge={acknowledgeFirstAid}
            />
          ) : null}
          <Text testID="pack-reader-article-title" style={styles.articleTitle}>
            {activeEntry.title}
          </Text>
          <Text style={styles.articleSource}>
            {pack.title || pack.id} · {activeEntry.source}
          </Text>
          <View style={styles.articleBodyBox}>
            <Text selectable testID="pack-reader-article-body" style={styles.articleBody}>
              {activeEntry.body || activeEntry.snippet}
            </Text>
          </View>
        </ScrollView>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer padded>
      <View style={styles.headerRow}>
        <Text numberOfLines={1} style={styles.packLabel}>
          {pack.title || pack.id}
        </Text>
        <Text style={styles.badge}>Offline · Zero LLM</Text>
      </View>

      {showDisclaimer ? (
        <DisclaimerBanner
          text={FIRST_AID_DISCLAIMER}
          acknowledged={firstAidAck}
          onAcknowledge={acknowledgeFirstAid}
        />
      ) : null}

      <View style={styles.searchBar}>
        <Search size={18} color={theme.colors.textSecondary} />
        <TextInput
          testID="pack-reader-search"
          value={query}
          onChangeText={setQuery}
          placeholder="Filter articles offline…"
          placeholderTextColor={theme.colors.textSecondary}
          accessibilityLabel="Search inside Life Pack"
          style={styles.input}
        />
        {query ? (
          <Pressable
            testID="pack-reader-clear"
            accessibilityRole="button"
            accessibilityLabel="Clear filter"
            onPress={() => setQuery('')}
            style={styles.clearBtn}
          >
            <X size={18} color={theme.colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {entries.length === 0 && !loading ? (
          <View testID="pack-reader-empty" style={styles.emptyWrap}>
            <Text style={styles.emptyTitle}>No articles found</Text>
            <Text style={styles.emptyBody}>Try clearing your filter keyword.</Text>
          </View>
        ) : null}
        {entries.map((item) => (
          <Pressable
            key={item.id}
            testID={`pack-reader-item-${item.id}`}
            accessibilityRole="button"
            onPress={() => {
              triggerHaptic('selection');
              setActiveEntry(item);
            }}
            style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
          >
            <Text numberOfLines={2} style={styles.cardTitle}>
              {item.title}
            </Text>
            <Text numberOfLines={2} style={styles.cardSnippet}>
              {item.snippet}
            </Text>
          </Pressable>
        ))}
        {hasMore ? (
          <AppButton
            testID="pack-reader-load-more"
            title="Load More Articles"
            variant="secondary"
            loading={loading}
            onPress={() => loadList(query, entries.length, true)}
          />
        ) : null}
      </ScrollView>
    </ScreenContainer>
  );
}
