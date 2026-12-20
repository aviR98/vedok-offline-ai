import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, BookOpen, Search, WifiOff, X } from 'lucide-react-native';

import { AppButton } from '../components/AppButton';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { GroupedList } from '../components/GroupedList';
import { Icon } from '../components/Icon';
import { ListRow } from '../components/ListRow';
import { ScreenContainer } from '../components/ScreenContainer';
import { useApp } from '../context/AppContext';
import {
  FIRST_AID_DISCLAIMER,
  FIRST_AID_PACK_ID,
  packSearchService,
} from '../services/PackSearchService';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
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
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;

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
      <ScreenContainer>
        <View style={styles.emptyWrap}>
          <Icon icon={BookOpen} size="xl" color={mutedColor} />
          <Text style={styles.emptyTitle}>No Life Pack Installed</Text>
          <Text style={styles.emptyBody}>
            Download an offline Life Pack from Library to browse articles without AI.
          </Text>
          <AppButton title="Go to Library" onPress={() => router.push('/(tabs)/library')} />
        </View>
      </ScreenContainer>
    );
  }

  const showDisclaimer = pack.id === FIRST_AID_PACK_ID;

  if (activeEntry) {
    return (
      <ScreenContainer>
        <ScrollView
          contentContainerStyle={styles.articleContainer}
          showsVerticalScrollIndicator={false}
        >
          <AppButton
            testID="pack-reader-back-btn"
            title="Back to Articles"
            variant="secondary"
            icon={<Icon icon={ArrowLeft} size="sm" color={theme.colors.text} />}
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
    <ScreenContainer>
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <Text numberOfLines={1} style={styles.packLabel}>
            {pack.title || pack.id}
          </Text>
          <View style={styles.offlineTag}>
            <Icon icon={WifiOff} size="sm" color={mutedColor} />
            <Text style={styles.badge}>On this phone</Text>
          </View>
        </View>

        {showDisclaimer ? (
          <DisclaimerBanner
            text={FIRST_AID_DISCLAIMER}
            acknowledged={firstAidAck}
            onAcknowledge={acknowledgeFirstAid}
          />
        ) : null}

        <View style={styles.searchBar}>
          <Icon icon={Search} size="md" color={mutedColor} />
          <TextInput
            testID="pack-reader-search"
            value={query}
            onChangeText={setQuery}
            placeholder="Filter articles offline…"
            placeholderTextColor={mutedColor}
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
              <Icon icon={X} size="md" color={mutedColor} />
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {entries.length === 0 && !loading ? (
            <View testID="pack-reader-empty" style={styles.emptyWrap}>
              <Icon icon={BookOpen} size="xl" color={mutedColor} />
              <Text style={styles.emptyTitle}>No articles found</Text>
              <Text style={styles.emptyBody}>Try clearing your filter keyword.</Text>
            </View>
          ) : (
            <GroupedList>
              {entries.map((item) => (
                <ListRow
                  key={item.id}
                  testID={`pack-reader-item-${item.id}`}
                  title={item.title}
                  titleNumberOfLines={2}
                  subtitle={item.snippet}
                  subtitleNumberOfLines={2}
                  chevron
                  onPress={() => {
                    triggerHaptic('selection');
                    setActiveEntry(item);
                  }}
                />
              ))}
            </GroupedList>
          )}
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
      </View>
    </ScreenContainer>
  );
}
