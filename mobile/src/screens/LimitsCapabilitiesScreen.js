import React, { useMemo } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Check, Cpu, Gauge, LifeBuoy, TriangleAlert, WifiOff } from 'lucide-react-native';

import { useApp } from '../context/AppContext';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { AppButton } from '../components/AppButton';
import { GroupedList } from '../components/GroupedList';
import { Icon } from '../components/Icon';
import { ListRow } from '../components/ListRow';
import { ScreenContainer } from '../components/ScreenContainer';
import { createLimitsCapabilitiesStyles } from './LimitsCapabilitiesScreen.styles';

const CAPABILITIES = [
  {
    id: 'pdf-qa',
    title: 'Document & PDF Q&A',
    subtitle:
      'Generate student Q&As, exam checklists, mock quizzes, and executive overviews from local files up to 120 pages.',
  },
  {
    id: 'sheets-forms',
    title: 'Local sheets & forms',
    subtitle:
      'Update Excel, CSV, and Google Sheet attendance files directly, and build custom fillable form templates.',
  },
  {
    id: 'packs-stories',
    title: 'Verified Life Packs & stories',
    subtitle:
      'Answer First Aid questions from on-device packs and create bedtime, mythological, or inspirational stories.',
  },
  {
    id: 'family-voice',
    title: 'Family modes & voice',
    subtitle:
      'Switch between Standard, Kid Mode (with Parent PIN), and high-contrast Elder Mode with offline speech input.',
  },
];

const LIMITS = [
  {
    id: 'no-web',
    icon: WifiOff,
    title: 'No live web or real-time facts',
    subtitle:
      "Vedok cannot look up today's news, live prices, or external links because it never connects to the internet.",
  },
  {
    id: 'context-window',
    icon: Gauge,
    title: '4,096-token memory per turn',
    subtitle:
      'Very long chats (~3,000+ words) trim older messages from active memory. Start a fresh chat for a new topic.',
  },
  {
    id: 'verify-critical',
    icon: TriangleAlert,
    title: 'Verify critical medical or legal advice',
    subtitle:
      'Compact 1.5B models can occasionally misread numbers or complex math. Always double-check life-safety steps.',
  },
];

export function LimitsCapabilitiesScreen() {
  const router = useRouter();
  const { activeModel, diagnostics } = useApp();
  const theme = useTheme();
  const styles = useMemo(() => createLimitsCapabilitiesStyles(theme), [theme]);

  const modelShortName = activeModel?.name
    ? activeModel.name.replace(/\s+Instruct$/i, '')
    : 'Not loaded';
  const contextTokens = Number(diagnostics?.contextLength || 4096).toLocaleString();

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View testID="limits-engine-card" style={styles.engineSection}>
          <View style={styles.engineHeaderRow}>
            <Icon icon={Cpu} size="sm" color={theme.colors.primary} />
            <Text style={styles.engineHeaderText}>On-device engine</Text>
          </View>
          <View style={styles.specsCard}>
            <View style={styles.specCol}>
              <Text style={styles.specLabel}>Model</Text>
              <Text testID="limits-model-name" numberOfLines={1} style={styles.specValue}>
                {modelShortName}
              </Text>
            </View>
            <View style={styles.specCol}>
              <Text style={styles.specLabel}>Context</Text>
              <Text testID="limits-context-tokens" style={styles.specValue}>
                {contextTokens} tok
              </Text>
            </View>
            <View style={styles.specCol}>
              <Text style={styles.specLabel}>Network</Text>
              <Text testID="limits-network-usage" style={styles.specValuePrimary}>
                0% used
              </Text>
            </View>
          </View>
        </View>

        <GroupedList label="What Vedok can do offline">
          {CAPABILITIES.map((item) => (
            <ListRow
              key={item.id}
              testID={`capability-row-${item.id}`}
              icon={Check}
              iconColor={theme.colors.primary}
              title={item.title}
              subtitle={item.subtitle}
            />
          ))}
        </GroupedList>

        <GroupedList label="Known limits & guardrails">
          {LIMITS.map((item) => (
            <ListRow
              key={item.id}
              testID={`limit-row-${item.id}`}
              icon={item.icon}
              iconColor={theme.colors.warning}
              title={item.title}
              subtitle={item.subtitle}
            />
          ))}
        </GroupedList>

        <View style={styles.supportRow}>
          <AppButton
            testID="limits-support-btn"
            title="Report a limit or request support"
            variant="secondary"
            icon={<Icon icon={LifeBuoy} size="md" color={theme.colors.primary} />}
            onPress={() => {
              triggerHaptic('selection');
              router.push('/support-request');
            }}
          />
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}
