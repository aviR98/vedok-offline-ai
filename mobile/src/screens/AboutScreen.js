import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronDown, ChevronUp, Gauge, ShieldCheck } from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { AppButton } from '../components/AppButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { createAboutStyles } from './AboutScreen.styles';

const FAQ_ITEMS = [
  {
    id: 'offline',
    q: 'Does Vedok send my chats to the internet?',
    a: 'No. After you download a verified model once, answers run strictly on your device CPU/GPU in Airplane Mode. Chats are stored locally in SQLite.',
  },
  {
    id: 'verify',
    q: 'How do I know a model or Life Pack is safe?',
    a: 'Every catalog envelope is verified against pinned Ed25519 keys, and every downloaded file passes SHA-256 verification before activation.',
  },
  {
    id: 'elder-pin',
    q: 'How do Family Profiles and Parent PIN work?',
    a: 'Elder Mode enlarges text and adds high contrast plus the simplified home screen. Kid Mode uses a Socratic tutor prompt and requires your PBKDF2-hashed Parent PIN to exit or change settings.',
  },
  {
    id: 'telemetry',
    q: 'What does optional anonymous benchmarking share?',
    a: 'Off by default. When enabled, it posts only model ID, quant, RAM bucket, tokens/sec, TTFT, and coarse OS major version—never prompts, responses, or identifiers.',
  },
];

const OSS_LICENSES = [
  { name: 'React Native & React', license: 'MIT' },
  { name: 'Expo SDK', license: 'MIT' },
  { name: 'llama.rn', license: 'MIT' },
  { name: '@noble/ed25519 & @noble/hashes', license: 'MIT' },
  { name: 'canonicalize (RFC 8785)', license: 'Apache-2.0' },
  { name: 'lucide-react-native', license: 'ISC' },
  { name: 'react-native-mmkv', license: 'MIT' },
  { name: 'react-native-marked', license: 'MIT' },
  { name: '@shopify/flash-list', license: 'MIT' },
];

export function AboutScreen() {
  const router = useRouter();
  const theme = useTheme();
  const styles = useMemo(() => createAboutStyles(theme), [theme]);
  const [openFaqId, setOpenFaqId] = useState(FAQ_ITEMS[0].id);

  return (
    <ScreenContainer padded>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.headline}>About Vedok</Text>
        <Text style={styles.subtitle}>
          Vedok Offline AI v1.0.0 — Private, verified, family-ready AI that runs locally without
          accounts or cloud tracking.
        </Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Offline FAQ</Text>
          {FAQ_ITEMS.map((item) => {
            const expanded = openFaqId === item.id;
            return (
              <View key={item.id}>
                <Pressable
                  testID={`faq-toggle-${item.id}`}
                  accessibilityRole="button"
                  accessibilityState={{ expanded }}
                  onPress={() => {
                    triggerHaptic('selection');
                    setOpenFaqId(expanded ? null : item.id);
                  }}
                  style={styles.faqRow}
                >
                  <Text style={styles.faqQ}>{item.q}</Text>
                  {expanded ? (
                    <ChevronUp size={18} color={theme.colors.textSecondary} />
                  ) : (
                    <ChevronDown size={18} color={theme.colors.textSecondary} />
                  )}
                </Pressable>
                {expanded ? <Text style={styles.faqA}>{item.a}</Text> : null}
              </View>
            );
          })}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Open-Source Licenses</Text>
          {OSS_LICENSES.map((pkg) => (
            <View key={pkg.name} style={styles.licenseRow}>
              <Text style={styles.licenseName}>{pkg.name}</Text>
              <Text style={styles.licenseType}>{pkg.license}</Text>
            </View>
          ))}
        </View>

        <AppButton
          title="Privacy, Trust & Security Center"
          variant="secondary"
          icon={<ShieldCheck size={18} color={theme.colors.text} />}
          onPress={() => router.push('/privacy-trust')}
        />
        <AppButton
          title="Device Health & Speed Test"
          variant="ghost"
          icon={<Gauge size={18} color={theme.colors.text} />}
          onPress={() => router.push('/device-health')}
        />
      </ScrollView>
    </ScreenContainer>
  );
}
