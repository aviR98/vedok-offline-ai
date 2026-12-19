import React, { useMemo } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { BookOpen } from 'lucide-react-native';

import { useApp } from '../context/AppContext';
import { getCachedPacks } from '../services/CatalogService';
import { FIRST_AID_DISCLAIMER, FIRST_AID_PACK_ID } from '../services/PackSearchService';
import { useTheme } from '../theme/ThemeProvider';
import { unwrapCatalogResult } from '../utils/catalogCompat';
import { formatBytes } from '../utils/formatters';
import { AppButton } from '../components/AppButton';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { ScreenContainer } from '../components/ScreenContainer';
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
      <ScreenContainer padded>
        <View style={styles.hero}>
          <Text style={styles.title}>Life Pack not found</Text>
          <Text style={styles.summary}>
            Refresh the signed catalog in Models & Packs to inspect this Life Pack.
          </Text>
          <AppButton title="Back" onPress={() => router.back()} />
        </View>
      </ScreenContainer>
    );
  }

  const shaPreview = pack.sha256 ? `${String(pack.sha256).slice(0, 12)}…` : 'Verified locally';
  const showDisclaimer = pack.id === FIRST_AID_PACK_ID;

  return (
    <ScreenContainer padded>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <Text testID="pack-detail-title" style={styles.title}>
            {pack.title || pack.id}
          </Text>
          <Text style={styles.summary}>
            {pack.summary || 'Curated read-only SQLite + FTS5 knowledge pack for offline use.'}
          </Text>
        </View>

        {showDisclaimer ? (
          <DisclaimerBanner
            text={FIRST_AID_DISCLAIMER}
            acknowledged={firstAidAck}
            onAcknowledge={acknowledgeFirstAid}
          />
        ) : null}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Pack Details</Text>
          <View style={styles.specRow}>
            <Text style={styles.specLabel}>Pack ID</Text>
            <Text style={styles.specValue}>{pack.id}</Text>
          </View>
          <View style={styles.specRow}>
            <Text style={styles.specLabel}>Size</Text>
            <Text style={styles.specValue}>{formatBytes(pack.size_bytes)}</Text>
          </View>
          <View style={styles.specRow}>
            <Text style={styles.specLabel}>License</Text>
            <Text style={styles.specValue}>{pack.license || 'See catalog metadata'}</Text>
          </View>
          <View style={styles.specRow}>
            <Text style={styles.specLabel}>Recommended Model</Text>
            <Text style={styles.specValue}>
              {pack.recommended_model_id || 'Any installed model'}
            </Text>
          </View>
          <View style={styles.specRow}>
            <Text style={styles.specLabel}>Min App Version</Text>
            <Text style={styles.specValue}>{pack.min_app_version || '1.0.0'}</Text>
          </View>
          <View style={styles.specRowLast}>
            <Text style={styles.specLabel}>SHA-256</Text>
            <Text style={styles.specValue}>{shaPreview}</Text>
          </View>
        </View>

        <View style={styles.actions}>
          {installedPack ? (
            <>
              <AppButton
                testID="pack-detail-browse-btn"
                title="Browse Offline (Instant, No AI)"
                variant="primary"
                icon={<BookOpen size={18} color={theme.colors.textInverse} />}
                onPress={() =>
                  router.push({ pathname: '/packs/reader', params: { packId: pack.id } })
                }
              />
              <AppButton
                testID="pack-detail-use-in-chat-btn"
                title="Ground Chat With This Pack"
                variant="secondary"
                onPress={() => {
                  setActivePackId(pack.id);
                  router.navigate('/chat');
                }}
              />
            </>
          ) : (
            <AppButton
              testID="pack-detail-back-btn"
              title="Back to Models & Packs to Download"
              variant="primary"
              onPress={() => router.back()}
            />
          )}
          <Text style={styles.note}>
            Browse Offline reads directly from local SQLite without loading an AI model—ideal on low
            battery.
          </Text>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}
