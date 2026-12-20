import React, { useMemo } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { BookOpen, MessageSquare } from 'lucide-react-native';

import { AppButton } from '../components/AppButton';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { GroupedList } from '../components/GroupedList';
import { Icon } from '../components/Icon';
import { ListRow } from '../components/ListRow';
import { ScreenContainer } from '../components/ScreenContainer';
import { useApp } from '../context/AppContext';
import { getCachedPacks } from '../services/CatalogService';
import { FIRST_AID_DISCLAIMER, FIRST_AID_PACK_ID } from '../services/PackSearchService';
import { useTheme } from '../theme/ThemeProvider';
import { unwrapCatalogResult } from '../utils/catalogCompat';
import { formatBytes } from '../utils/formatters';
import { createPackDetailStyles } from './PackDetailScreen.styles';

export function PackDetailScreen() {
  const { id } = useLocalSearchParams();
  const packId = Array.isArray(id) ? id[0] : id;
  const router = useRouter();
  const { installedPacks, firstAidAck, acknowledgeFirstAid, setActivePackId } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createPackDetailStyles(theme), [theme]);

  const { envelope } = useMemo(() => unwrapCatalogResult(getCachedPacks()), []);
  const catalogPack = useMemo(
    () => (envelope?.payload?.packs || []).find((p) => p.id === packId) || null,
    [envelope, packId],
  );
  const installedPack = useMemo(
    () => installedPacks.find((p) => p.id === packId) || null,
    [installedPacks, packId],
  );
  const pack = catalogPack || installedPack;

  if (!pack) {
    return (
      <ScreenContainer>
        <View style={styles.scrollContent}>
          <View style={styles.hero}>
            <Text style={styles.title}>Life Pack not found</Text>
            <Text style={styles.summary}>
              Refresh the signed catalog in Library to inspect this Life Pack.
            </Text>
            <AppButton title="Back" onPress={() => router.back()} />
          </View>
        </View>
      </ScreenContainer>
    );
  }

  const shaPreview = pack.sha256 ? `${String(pack.sha256).slice(0, 12)}…` : 'Verified locally';
  const showDisclaimer = pack.id === FIRST_AID_PACK_ID;

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <Text testID="pack-detail-title" style={styles.title}>
            {pack.title || pack.id}
          </Text>
          <Text style={styles.summary}>
            {pack.summary || 'Curated offline knowledge pack ready for instant search.'}
          </Text>
        </View>

        {showDisclaimer ? (
          <DisclaimerBanner
            text={FIRST_AID_DISCLAIMER}
            acknowledged={firstAidAck}
            onAcknowledge={acknowledgeFirstAid}
          />
        ) : null}

        <GroupedList label="Pack Details">
          <ListRow title="Pack ID" value={pack.id} valueMono />
          <ListRow title="Size" value={formatBytes(pack.size_bytes)} valueMono />
          <ListRow title="License" value={pack.license || 'See catalog metadata'} />
          <ListRow
            title="Recommended Model"
            value={pack.recommended_model_id || 'Any installed model'}
          />
          <ListRow title="Min App Version" value={pack.min_app_version || '1.0.0'} valueMono />
          <ListRow title="Fingerprint" value={shaPreview} valueMono />
        </GroupedList>

        <View style={styles.actions}>
          {installedPack ? (
            <>
              <AppButton
                testID="pack-detail-browse-btn"
                title="Browse Offline (Instant, No AI)"
                variant="primary"
                icon={
                  <Icon
                    icon={BookOpen}
                    size="md"
                    color={theme.colors.onPrimary || theme.colors.textInverse}
                  />
                }
                onPress={() =>
                  router.push({ pathname: '/packs/reader', params: { packId: pack.id } })
                }
              />
              <AppButton
                testID="pack-detail-use-in-chat-btn"
                title="Use in Chat"
                variant="secondary"
                icon={<Icon icon={MessageSquare} size="md" color={theme.colors.text} />}
                onPress={() => {
                  setActivePackId(pack.id);
                  router.navigate('/chat');
                }}
              />
            </>
          ) : (
            <AppButton
              testID="pack-detail-back-btn"
              title="Back to Library to Download"
              variant="primary"
              onPress={() => router.back()}
            />
          )}
          <Text style={styles.note}>
            Browse Offline reads directly from this phone without loading an AI model—ideal on low
            battery.
          </Text>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}
