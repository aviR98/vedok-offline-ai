import React, { useMemo } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { Mail } from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { AppButton } from '../components/AppButton';
import { GroupedList } from '../components/GroupedList';
import { Icon } from '../components/Icon';
import { ListRow } from '../components/ListRow';
import { ScreenContainer } from '../components/ScreenContainer';
import { createDeveloperMessageStyles } from './DeveloperMessageScreen.styles';

const APP_VERSION = Constants?.expoConfig?.version || '1.1.0';

export function DeveloperMessageScreen() {
  const router = useRouter();
  const theme = useTheme();
  const styles = useMemo(() => createDeveloperMessageStyles(theme), [theme]);
  const onPrimaryColor = theme.colors.onPrimary || theme.colors.textInverse;

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.headerSection}>
          <Text testID="developer-message-version" style={styles.versionLabel}>
            Version {APP_VERSION} · December 2026
          </Text>
          <Text testID="developer-message-title" style={styles.headline}>
            Why we built Vedok to stay on your phone
          </Text>
        </View>

        <View testID="developer-letter-card" style={styles.letterCard}>
          <Text style={styles.letterParagraph}>Hello,</Text>
          <Text style={styles.letterParagraph}>
            Most AI tools assume fast internet, a paid subscription, and a willingness to send your
            notes, family questions, and documents to a remote server. We wanted the opposite: a
            quiet, dependable companion that works on a train, in a classroom, or during a power
            cut.
          </Text>
          <Text style={styles.letterParagraph}>
            Everything in Vedok — from PDF study Q&amp;As and exam prep quizzes to bedtime stories,
            attendance sheets, and First Aid packs — runs locally on your device. Your files never
            leave your phone, and there are no ads or hidden accounts.
          </Text>
          <Text style={styles.letterParagraph}>
            Thank you for trusting an independent offline-first tool. Tell us what helps you most
            and where the local models fall short.
          </Text>
          <View style={styles.signatureBlock}>
            <Text style={styles.signatureLead}>With gratitude,</Text>
            <Text style={styles.signatureName}>The Vedok Builders</Text>
          </View>
        </View>

        <GroupedList label="On our offline roadmap">
          <ListRow
            testID="roadmap-regional-packs"
            title="Regional language study packs"
            badge={{ label: 'Next', tone: 'primary' }}
          />
          <ListRow
            testID="roadmap-battery-model"
            title="Ultra-light 0.5B battery-saver model"
            badge={{ label: 'Testing', tone: 'neutral' }}
          />
        </GroupedList>

        <AppButton
          testID="developer-write-btn"
          title="Write to the developers"
          variant="primary"
          icon={<Icon icon={Mail} size="md" color={onPrimaryColor} />}
          onPress={() => {
            triggerHaptic('selection');
            router.push('/support-request');
          }}
        />
      </ScrollView>
    </ScreenContainer>
  );
}
