import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { BookOpen, HeartPulse, History, Mic, ShieldAlert, Users } from 'lucide-react-native';

import { useApp } from '../context/AppContext';
import { FIRST_AID_PACK_ID } from '../services/PackSearchService';
import { listThreads } from '../storage/sqlite';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { AppButton } from '../components/AppButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { createElderHomeStyles } from './ElderHomeScreen.styles';

const TILES = [
  {
    id: 'scam',
    title: 'Scam Check',
    subtitle: 'Check a suspicious SMS or WhatsApp message',
    Icon: ShieldAlert,
    tone: 'danger',
  },
  {
    id: 'voice',
    title: 'Talk to Vedok',
    subtitle: 'Speak or listen to answers out loud',
    Icon: Mic,
    tone: 'accent',
  },
  {
    id: 'first-aid',
    title: 'First Aid Guide',
    subtitle: 'Read emergency steps offline instantly',
    Icon: HeartPulse,
    tone: 'default',
  },
  {
    id: 'explain',
    title: 'Explain Simply',
    subtitle: 'Paste a bill, letter, or note for plain words',
    Icon: BookOpen,
    tone: 'default',
  },
  {
    id: 'recent',
    title: 'Recent Chats',
    subtitle: 'Open your previous saved questions',
    Icon: History,
    tone: 'default',
  },
];

export function ElderHomeScreen() {
  const router = useRouter();
  const { activeProfileId } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createElderHomeStyles(theme), [theme]);
  const [recentThreads, setRecentThreads] = useState([]);

  useEffect(() => {
    let active = true;
    listThreads(activeProfileId)
      .then((rows) => {
        if (active) setRecentThreads((rows || []).slice(0, 3));
      })
      .catch(() => {
        if (active) setRecentThreads([]);
      });
    return () => {
      active = false;
    };
  }, [activeProfileId]);

  const handleTilePress = (id) => {
    triggerHaptic('selection');
    if (id === 'scam') {
      router.push('/scam-check');
    } else if (id === 'voice') {
      router.push({ pathname: '/chat', params: { openVoice: '1' } });
    } else if (id === 'first-aid') {
      router.push({ pathname: '/packs/reader', params: { packId: FIRST_AID_PACK_ID } });
    } else if (id === 'explain') {
      router.push({
        pathname: '/chat',
        params: {
          prefill: 'Please explain this in simple, large-print friendly steps:\n\n',
        },
      });
    } else if (id === 'recent') {
      router.push('/search');
    }
  };

  return (
    <ScreenContainer padded>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text testID="elder-home-headline" style={styles.headline}>
            How can Vedok help?
          </Text>
          <Text style={styles.subtitle}>Large print · High contrast · Works offline</Text>
        </View>

        <View testID="elder-home-tiles" style={styles.grid}>
          {TILES.map((tile) => {
            const TileIcon = tile.Icon;
            const iconColor =
              tile.tone === 'danger'
                ? theme.colors.danger
                : tile.tone === 'accent'
                  ? theme.colors.primary
                  : theme.colors.text;
            return (
              <Pressable
                key={tile.id}
                testID={`elder-tile-${tile.id}`}
                accessibilityRole="button"
                accessibilityLabel={tile.title}
                onPress={() => handleTilePress(tile.id)}
                style={({ pressed }) => [
                  styles.tile,
                  tile.tone === 'accent' && styles.tileAccent,
                  tile.tone === 'danger' && styles.tileDanger,
                  pressed && styles.tilePressed,
                ]}
              >
                <View style={styles.tileIcon}>
                  <TileIcon size={28} color={iconColor} />
                </View>
                <View style={styles.tileText}>
                  <Text style={styles.tileTitle}>{tile.title}</Text>
                  <Text style={styles.tileSub}>{tile.subtitle}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        {recentThreads.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Continue Reading</Text>
            {recentThreads.map((t) => (
              <Pressable
                key={t.id}
                testID={`elder-recent-${t.id}`}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/chat', params: { threadId: t.id } })}
                style={styles.recentRow}
              >
                <History size={20} color={theme.colors.primary} />
                <Text numberOfLines={1} style={styles.recentTitle}>
                  {t.title || 'Saved conversation'}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        <AppButton
          testID="elder-open-chat-btn"
          title="Open Full Chat"
          variant="secondary"
          onPress={() => router.push('/chat')}
        />
        <AppButton
          testID="elder-switch-profile-btn"
          title="Profiles & Settings"
          variant="ghost"
          icon={<Users size={20} color={theme.colors.text} />}
          onPress={() => router.push('/profiles')}
        />
      </ScrollView>
    </ScreenContainer>
  );
}
