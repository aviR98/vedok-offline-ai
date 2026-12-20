import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useNavigation, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Briefcase,
  Camera,
  ClipboardCheck,
  ClipboardList,
  FileQuestion,
  FileSpreadsheet,
  FileText,
  FileUp,
  GraduationCap,
  Info,
  Layers,
  MessageSquare,
  Mic,
  Moon,
  Pill,
  ShieldAlert,
  Smile,
  Sprout,
  Store,
  TriangleAlert,
  WifiOff,
} from 'lucide-react-native';

import { GroupedList } from '../components/GroupedList';
import { Icon } from '../components/Icon';
import { ListRow } from '../components/ListRow';
import { ScreenContainer } from '../components/ScreenContainer';
import { StatusToast } from '../components/StatusToast';
import { useTranslation } from '../i18n';
import { FIRST_AID_PACK_ID } from '../services/PackSearchService';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { createFeaturesHubStyles } from './FeaturesHubScreen.styles';

const AUDIENCE_FILTERS = Object.freeze([
  { id: 'all', label: 'All' },
  { id: 'study', label: 'Study' },
  { id: 'family', label: 'Family' },
  { id: 'work', label: 'Work' },
  { id: 'safety', label: 'Field & Care' },
]);

const TOOL_GROUPS = Object.freeze([
  {
    id: 'study',
    label: 'Students & exams',
    items: [
      {
        id: 'exam-prep',
        title: 'Exam Prep & Quizzes',
        subtitle: 'Upload notes, set marks, practice offline',
        icon: ClipboardCheck,
        tone: 'primary',
        route: '/exam-prep',
      },
      {
        id: 'syllabus-tracker',
        title: 'Competitive Syllabus Tracker',
        subtitle: 'UPSC, JEE, NEET, GATE, SSC revision',
        icon: GraduationCap,
        tone: 'default',
        route: '/syllabus-tracker',
      },
      {
        id: 'exam-mock-quiz',
        title: 'Offline Mock Quiz',
        subtitle: 'Timed practice test & offline answer check',
        icon: ClipboardCheck,
        tone: 'default',
        route: '/exam-mock-quiz',
      },
      {
        id: 'exam-results',
        title: 'Mock Test Results',
        subtitle: 'Score breakdown, weak topics & explanations',
        icon: Award,
        tone: 'default',
        route: '/exam-results',
      },
      {
        id: 'student-pdf-qa',
        title: 'Student PDF Q&A',
        subtitle: 'Page-cited questions & answers from PDFs',
        icon: FileQuestion,
        tone: 'default',
        route: {
          pathname: '/(tabs)/chat',
          params: {
            docMode: 'student',
            prefill: 'Give me study questions and answers from this PDF.',
          },
        },
      },
      {
        id: 'scan-ocr',
        title: 'Scan Page & OCR',
        subtitle: 'Turn printed textbook pages into Q&A',
        icon: Camera,
        tone: 'default',
        route: '/scan-ocr',
      },
    ],
  },
  {
    id: 'family',
    label: 'Parents & family',
    items: [
      {
        id: 'bedtime-stories',
        title: 'Bedtime Stories',
        subtitle: 'Mythology, fun, sports & inspirational tales',
        icon: Moon,
        tone: 'primary',
        route: '/bedtime-stories',
      },
      {
        id: 'story-reader',
        title: 'Story Reader',
        subtitle: 'Saved bedtime stories with offline read-aloud',
        icon: BookOpen,
        tone: 'default',
        route: '/story-reader',
      },
      {
        id: 'kid-elder-mode',
        title: 'Kid Mode & Elder Mode',
        subtitle: 'Parent PIN safety & high-contrast large type',
        icon: Smile,
        tone: 'default',
        route: '/elder',
      },
      {
        id: 'scam-check',
        title: 'Scam Check',
        subtitle: 'Verify suspicious SMS or WhatsApp messages offline',
        icon: ShieldAlert,
        tone: 'default',
        route: '/scam-check',
      },
    ],
  },
  {
    id: 'work',
    label: 'Work & productivity',
    items: [
      {
        id: 'attendance-import',
        title: 'Import Attendance Sheet',
        subtitle: 'Load Excel, CSV, or sample roster offline',
        icon: FileUp,
        tone: 'default',
        route: '/attendance-import',
      },
      {
        id: 'attendance-tracker',
        title: 'Attendance Tracker',
        subtitle: 'Edit Excel, CSV & Google Sheets directly',
        icon: FileSpreadsheet,
        tone: 'primary',
        route: '/attendance-tracker',
      },
      {
        id: 'form-builder',
        title: 'Custom Form Builder',
        subtitle: 'Define fields & fill offline templates',
        icon: ClipboardList,
        tone: 'default',
        route: '/form-generator',
      },
      {
        id: 'form-preview',
        title: 'Generated Form Preview',
        subtitle: 'Copy, share & export saved offline forms',
        icon: FileText,
        tone: 'default',
        route: '/form-preview',
      },
      {
        id: 'pro-doc-overview',
        title: 'Pro Document Overview',
        subtitle: 'Executive summary, key points & risks',
        icon: Briefcase,
        tone: 'default',
        route: {
          pathname: '/(tabs)/chat',
          params: {
            docMode: 'pro',
            prefill: 'Give me a complete overview with key points.',
          },
        },
      },
      {
        id: 'templates',
        title: 'Prompt Templates',
        subtitle: 'Fast offline workflows & reusable prompts',
        icon: MessageSquare,
        tone: 'default',
        route: '/templates',
      },
      {
        id: 'voice-input',
        title: 'Offline Voice Input',
        subtitle: 'Speak questions or listen to answers offline',
        icon: Mic,
        tone: 'default',
        route: '/voice-input',
      },
    ],
  },
  {
    id: 'safety',
    label: 'Field & care',
    items: [
      {
        id: 'farmer-companion',
        title: 'Farmer Field Companion',
        subtitle: 'Acre dose calculator & crop scan',
        icon: Sprout,
        tone: 'primary',
        route: '/farmer-companion',
      },
      {
        id: 'elder-medicine',
        title: 'Elder Medicine Guide',
        subtitle: 'Large-type dosage & meal reminders',
        icon: Pill,
        tone: 'default',
        route: '/elder-medicine',
      },
      {
        id: 'flashcards',
        title: 'Flashcards & Streaks',
        subtitle: 'Tap-to-flip active recall from notes',
        icon: Layers,
        tone: 'default',
        route: '/flashcards',
      },
      {
        id: 'everyday-professions',
        title: 'Everyday Professions',
        subtitle: 'Shopkeeper, nurse, driver & technician',
        icon: Briefcase,
        tone: 'default',
        route: '/profession-tools',
      },
      {
        id: 'shopkeeper-sheet',
        title: 'Shopkeeper Daily Sheet',
        subtitle: 'Daily sales, udhar ledger & profit margin',
        icon: Store,
        tone: 'default',
        route: '/shopkeeper-sheet',
      },
      {
        id: 'first-aid',
        title: 'First Aid & Emergency',
        subtitle: 'Verified life-safety steps without signal',
        icon: TriangleAlert,
        tone: 'warning',
        route: {
          pathname: '/packs/reader',
          params: { packId: FIRST_AID_PACK_ID },
        },
      },
    ],
  },
]);

export function FeaturesHubScreen({ isTab = false }) {
  const router = useRouter();
  const navigation = useNavigation();
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useMemo(() => createFeaturesHubStyles(theme), [theme]);
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const onPrimarySoftColor = theme.colors.onPrimarySoft || theme.colors.primary;
  const onWarningSoftColor = theme.colors.onWarningSoft || theme.colors.warning;

  const [selectedFilter, setSelectedFilter] = useState('all');
  const [toastMessage, setToastMessage] = useState('');

  useEffect(() => {
    if (typeof navigation?.setOptions === 'function') {
      navigation.setOptions({ headerShown: false });
    }
  }, [navigation]);

  const visibleGroups = useMemo(() => {
    if (selectedFilter === 'all') return TOOL_GROUPS;
    return TOOL_GROUPS.filter((group) => group.id === selectedFilter);
  }, [selectedFilter]);

  const handleBack = useCallback(() => {
    triggerHaptic('light');
    if (typeof router.canGoBack === 'function') {
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/(tabs)/chat');
      }
    } else if (typeof router.back === 'function') {
      router.back();
    } else {
      router.replace('/(tabs)/chat');
    }
  }, [router]);

  const handleOpenInfo = useCallback(() => {
    triggerHaptic('light');
    router.push('/limits-capabilities');
  }, [router]);

  const handleSelectTool = useCallback(
    (tool) => {
      triggerHaptic('selection');
      if (tool.comingNextUpdate) {
        setToastMessage(`${tool.title} — Coming in next update`);
        return;
      }
      if (tool.route) {
        router.push(tool.route);
      }
    },
    [router],
  );

  return (
    <ScreenContainer edges={isTab ? ['top', 'left', 'right'] : ['top', 'left', 'right', 'bottom']}>
      <View testID="tools-top-bar" style={styles.topBar}>
        {isTab ? (
          <View style={styles.navSpacer} />
        ) : (
          <Pressable
            testID="tools-back-btn"
            accessibilityRole="button"
            accessibilityLabel="Back to Chat"
            onPress={handleBack}
            style={({ pressed }) => [styles.navBtn, pressed && styles.navBtnPressed]}
          >
            <Icon icon={ArrowLeft} size="lg" color={theme.colors.text} />
          </Pressable>
        )}

        <View style={styles.titleCenter}>
          <Text testID="tools-header-title" style={styles.titleText}>
            {t('tools.title')}
          </Text>
          <View style={styles.subtitleRow}>
            <Icon icon={WifiOff} size={14} color={mutedColor} />
            <Text style={styles.subtitleText}>{t('tools.subtitle')}</Text>
          </View>
        </View>

        <Pressable
          testID="tools-info-btn"
          accessibilityRole="button"
          accessibilityLabel="Limits and capabilities"
          onPress={handleOpenInfo}
          style={({ pressed }) => [styles.navBtn, pressed && styles.navBtnPressed]}
        >
          <Icon icon={Info} size="md" color={theme.colors.text} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterStrip}
          contentContainerStyle={styles.filterStripContent}
        >
          {AUDIENCE_FILTERS.map((filter) => {
            const active = selectedFilter === filter.id;
            return (
              <Pressable
                key={filter.id}
                testID={`tools-filter-${filter.id}`}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  triggerHaptic('selection');
                  setSelectedFilter(filter.id);
                }}
                style={({ pressed }) => [
                  styles.filterChip,
                  active && styles.filterChipActive,
                  !active && pressed && styles.filterChipPressed,
                ]}
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {filter.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {visibleGroups.map((group) => (
          <GroupedList key={group.id} testID={`tools-group-${group.id}`} label={group.label}>
            {group.items.map((tool) => {
              const boxStyle =
                tool.tone === 'primary'
                  ? styles.iconBoxPrimary
                  : tool.tone === 'warning'
                    ? styles.iconBoxWarning
                    : styles.iconBoxDefault;
              const iconColor =
                tool.tone === 'primary'
                  ? onPrimarySoftColor
                  : tool.tone === 'warning'
                    ? onWarningSoftColor
                    : theme.colors.text;

              return (
                <ListRow
                  key={tool.id}
                  testID={`tools-row-${tool.id}`}
                  title={tool.title}
                  subtitle={tool.subtitle}
                  badge={tool.comingNextUpdate ? { label: 'Next update', tone: 'neutral' } : null}
                  chevron={!tool.comingNextUpdate}
                  leading={
                    <View style={[styles.iconBox, boxStyle]}>
                      <Icon icon={tool.icon} size="md" color={iconColor} />
                    </View>
                  }
                  onPress={() => handleSelectTool(tool)}
                />
              );
            })}
          </GroupedList>
        ))}
      </ScrollView>

      <StatusToast
        testID="tools-status-toast"
        visible={Boolean(toastMessage)}
        message={toastMessage}
        tone="warning"
        placement="bottom"
        style={styles.toastPosition}
        onDismiss={() => setToastMessage('')}
      />
    </ScreenContainer>
  );
}
