import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Check, Languages, Mic, ScanText, Search, X } from 'lucide-react-native';

import { GroupedList } from '../components/GroupedList';
import { Icon } from '../components/Icon';
import { ListRow } from '../components/ListRow';
import { ScreenContainer } from '../components/ScreenContainer';
import { StatusToast } from '../components/StatusToast';
import { useTranslation } from '../i18n';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { createLanguagesStyles } from './LanguagesScreen.styles';

export function LanguagesScreen() {
  const router = useRouter();
  const theme = useTheme();
  const styles = useMemo(() => createLanguagesStyles(theme), [theme]);
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const onPrimarySoft = theme.colors.onPrimarySoft || theme.colors.primary;

  const { t, language, setLanguage, currentLanguageMeta, languages } = useTranslation();
  const [query, setQuery] = useState('');
  const [toastMessage, setToastMessage] = useState('');

  const filteredLanguages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return languages;
    return languages.filter((item) => {
      const haystack = `${item.code} ${item.name} ${item.nativeName} ${item.label}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [languages, query]);

  const handleBack = () => {
    if (router.canGoBack?.()) {
      router.back();
    } else {
      router.replace('/(tabs)/settings');
    }
  };

  const handleSelectLanguage = (item) => {
    if (item.code === language) return;
    triggerHaptic('selection');
    setLanguage(item.code);
    setToastMessage(t('languages.activeSuffix', { name: item.name }));
  };

  return (
    <ScreenContainer edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.topBar}>
        <Pressable
          testID="languages-back-btn"
          accessibilityRole="button"
          accessibilityLabel="Back to Settings"
          onPress={handleBack}
          style={({ pressed }) => [styles.backBtn, pressed && styles.backBtnPressed]}
        >
          <Icon icon={ArrowLeft} size="lg" color={theme.colors.text} />
        </Pressable>
        <Text testID="languages-title" style={styles.topTitle}>
          {t('languages.title')}
        </Text>
        <Text testID="languages-count-badge" style={styles.countBadge}>
          {t('languages.badgeCount')}
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.summaryCard}>
          <View style={styles.summaryIconWrap}>
            <Icon icon={Languages} size="md" color={theme.colors.primary} />
          </View>
          <View style={styles.summaryTextWrap}>
            <Text style={styles.summaryTitle}>{t('languages.summaryTitle')}</Text>
            <Text style={styles.summaryBody}>{t('languages.summaryBody')}</Text>
          </View>
        </View>

        <View style={styles.searchBox}>
          <Icon icon={Search} size="md" color={mutedColor} />
          <TextInput
            testID="languages-search-input"
            value={query}
            onChangeText={setQuery}
            placeholder={t('languages.searchPlaceholder')}
            placeholderTextColor={mutedColor}
            accessibilityLabel="Search languages"
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.searchInput}
          />
          {query ? (
            <Pressable
              testID="languages-search-clear"
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              onPress={() => setQuery('')}
              style={styles.clearSearchBtn}
            >
              <Icon icon={X} size="sm" color={mutedColor} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionLabel}>{t('languages.sectionLabel')}</Text>
            <Text testID="languages-active-badge" style={styles.activeBadgeText}>
              {t('languages.activeSuffix', { name: currentLanguageMeta.name })}
            </Text>
          </View>

          {filteredLanguages.length > 0 ? (
            <GroupedList testID="languages-list">
              {filteredLanguages.map((item) => {
                const isActive = item.code === language;
                const subtitle =
                  item.code === 'en'
                    ? t('languages.defaultBuiltIn')
                    : item.isRtl
                      ? t('languages.appUiBuiltInRtl')
                      : t('languages.appUiBuiltIn');

                return (
                  <ListRow
                    key={item.code}
                    testID={`language-row-${item.code}`}
                    title={item.label}
                    subtitle={subtitle}
                    onPress={() => handleSelectLanguage(item)}
                    trailing={
                      isActive ? (
                        <View testID={`language-active-${item.code}`} style={styles.pillActive}>
                          <Icon icon={Check} size="sm" color={onPrimarySoft} />
                          <Text style={styles.pillActiveText}>{t('common.active')}</Text>
                        </View>
                      ) : (
                        <View testID={`language-select-${item.code}`} style={styles.pillSelect}>
                          <Text style={styles.pillSelectText}>{t('common.select')}</Text>
                        </View>
                      )
                    }
                  />
                );
              })}
            </GroupedList>
          ) : (
            <Text testID="languages-no-match" style={styles.noMatchText}>
              {t('languages.noMatch')}
            </Text>
          )}
        </View>

        <GroupedList testID="languages-coming-later" label={t('languages.comingLater')}>
          <ListRow
            icon={Mic}
            iconColor={mutedColor}
            title={t('languages.voiceInputTitle')}
            subtitle={t('languages.voiceInputSubtitle')}
            badge={{ label: t('languages.laterBadge'), tone: 'neutral' }}
          />
          <ListRow
            icon={ScanText}
            iconColor={mutedColor}
            title={t('languages.ocrTitle')}
            subtitle={t('languages.ocrSubtitle')}
            badge={{ label: t('languages.laterBadge'), tone: 'neutral' }}
          />
        </GroupedList>
      </ScrollView>

      <StatusToast
        testID="languages-toast"
        visible={Boolean(toastMessage)}
        message={toastMessage}
        tone="success"
        placement="bottom"
        onDismiss={() => setToastMessage('')}
      />
    </ScreenContainer>
  );
}
