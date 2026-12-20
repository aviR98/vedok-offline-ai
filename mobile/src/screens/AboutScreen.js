import React, { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Gauge,
  LifeBuoy,
  Mail,
  ShieldCheck,
} from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { GroupedList } from '../components/GroupedList';
import { Icon } from '../components/Icon';
import { ListRow } from '../components/ListRow';
import { ScreenContainer } from '../components/ScreenContainer';
import { createAboutStyles } from './AboutScreen.styles';

const APP_VERSION = Constants?.expoConfig?.version || '1.1.1';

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
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const [openFaqId, setOpenFaqId] = useState(FAQ_ITEMS[0].id);

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.headerSection}>
          <View style={styles.brandRow}>
            <Icon icon={BookOpen} size="sm" color={theme.colors.primary} />
            <Text style={styles.brandLabel}>Vedok {APP_VERSION} · Runs fully offline</Text>
          </View>
          <Text style={styles.headline}>About Vedok</Text>
          <Text style={styles.subtitle}>
            Private, verified, family-ready AI that runs locally on your phone without accounts or
            cloud tracking.
          </Text>
        </View>

        <GroupedList label="Offline FAQ">
          {FAQ_ITEMS.map((item) => {
            const expanded = openFaqId === item.id;
            return (
              <View key={item.id} style={styles.faqItemWrap}>
                <ListRow
                  testID={`faq-toggle-${item.id}`}
                  title={item.q}
                  trailing={
                    <Icon icon={expanded ? ChevronUp : ChevronDown} size="md" color={mutedColor} />
                  }
                  onPress={() => {
                    triggerHaptic('selection');
                    setOpenFaqId(expanded ? null : item.id);
                  }}
                />
                {expanded ? <Text style={styles.faqAnswer}>{item.a}</Text> : null}
              </View>
            );
          })}
        </GroupedList>

        <GroupedList label="Compliance & support">
          <ListRow
            testID="about-legal-row"
            icon={ShieldCheck}
            title="Legal & Privacy"
            chevron
            onPress={() => {
              triggerHaptic('selection');
              router.push('/privacy-trust');
            }}
          />
          <ListRow
            testID="about-limits-row"
            icon={Gauge}
            title="Limits & Capabilities"
            chevron
            onPress={() => {
              triggerHaptic('selection');
              router.push('/limits-capabilities');
            }}
          />
          <ListRow
            testID="about-developer-row"
            icon={Mail}
            title="Developer Message"
            chevron
            onPress={() => {
              triggerHaptic('selection');
              router.push('/developer-message');
            }}
          />
          <ListRow
            testID="about-support-row"
            icon={LifeBuoy}
            title="Support Request"
            chevron
            onPress={() => {
              triggerHaptic('selection');
              router.push('/support-request');
            }}
          />
          <ListRow
            testID="about-health-row"
            icon={Gauge}
            title="Device Health & Speed Test"
            chevron
            onPress={() => {
              triggerHaptic('selection');
              router.push('/device-health');
            }}
          />
        </GroupedList>

        <GroupedList label="Open-source licenses">
          {OSS_LICENSES.map((pkg) => (
            <ListRow key={pkg.name} title={pkg.name} value={pkg.license} valueMono />
          ))}
        </GroupedList>
      </ScrollView>
    </ScreenContainer>
  );
}
