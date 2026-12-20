import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useNavigation, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Award,
  BookOpenCheck,
  HeartPulse,
  Sprout,
  Store,
  Truck,
  Wrench,
} from 'lucide-react-native';

import { GroupedList } from '../components/GroupedList';
import { Icon } from '../components/Icon';
import { ListRow } from '../components/ListRow';
import { ScreenContainer } from '../components/ScreenContainer';
import { FIRST_AID_PACK_ID } from '../services/PackSearchService';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { createProfessionToolsStyles } from './ProfessionToolsScreen.styles';

const PROFESSION_FILTERS = Object.freeze([
  { id: 'all', label: 'All' },
  { id: 'farmer', label: 'Farmer' },
  { id: 'shop', label: 'Shopkeeper' },
  { id: 'nurse', label: 'Health' },
  { id: 'teacher', label: 'Teacher' },
]);

const PROFESSION_ITEMS = Object.freeze([
  {
    id: 'farmer',
    filter: 'farmer',
    title: 'Farmer · Crop & Dose Guide',
    subtitle: 'Acre calculator & leaf scan offline',
    icon: Sprout,
    tone: 'primary',
    route: '/farmer-companion',
  },
  {
    id: 'shop',
    filter: 'shop',
    title: 'Shopkeeper · Daily Sheet',
    subtitle: 'Update local CSV/Excel stock & credit',
    icon: Store,
    tone: 'default',
    route: '/shopkeeper-sheet',
  },
  {
    id: 'nurse',
    filter: 'nurse',
    title: 'ASHA / Nurse · Field Form',
    subtitle: 'Custom intake forms & First Aid card',
    icon: HeartPulse,
    tone: 'default',
    route: {
      pathname: '/packs/reader',
      params: { packId: FIRST_AID_PACK_ID },
    },
  },
  {
    id: 'teacher',
    filter: 'teacher',
    title: 'Teacher · Class Roll & Quiz',
    subtitle: '1-tap roll call & instant class quizzes',
    icon: BookOpenCheck,
    tone: 'default',
    route: '/attendance-import',
  },
  {
    id: 'driver',
    filter: 'driver',
    title: 'Driver · Trip & Fuel Summary',
    subtitle: 'Summarize receipts & invoices offline',
    icon: Truck,
    tone: 'default',
    route: {
      pathname: '/(tabs)/chat',
      params: {
        docMode: 'pro',
        prefill: 'Summarize my trip and fuel receipts clearly.',
      },
    },
  },
  {
    id: 'artisan',
    filter: 'artisan',
    title: 'Technician · Manual Lookup',
    subtitle: 'Search repair PDFs & parts lists',
    icon: Wrench,
    tone: 'default',
    route: {
      pathname: '/(tabs)/chat',
      params: {
        prefill: 'Look up repair steps and parts from the attached manual.',
      },
    },
  },
]);

export function ProfessionToolsScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const theme = useTheme();
  const styles = useMemo(() => createProfessionToolsStyles(theme), [theme]);
  const onPrimarySoft = theme.colors.onPrimarySoft || theme.colors.primary;

  const [selectedFilter, setSelectedFilter] = useState('all');

  useEffect(() => {
    if (typeof navigation?.setOptions === 'function') {
      navigation.setOptions({ headerShown: false });
    }
  }, [navigation]);

  const visibleItems = useMemo(() => {
    if (selectedFilter === 'all') return PROFESSION_ITEMS;
    return PROFESSION_ITEMS.filter((item) => item.filter === selectedFilter);
  }, [selectedFilter]);

  const handleBack = useCallback(() => {
    triggerHaptic('light');
    if (router.canGoBack?.()) {
      router.back();
    } else {
      router.replace('/tools');
    }
  }, [router]);

  const handleSelectItem = useCallback(
    (item) => {
      triggerHaptic('selection');
      if (item.route) {
        router.push(item.route);
      }
    },
    [router],
  );

  return (
    <ScreenContainer edges={['top', 'left', 'right', 'bottom']}>
      <View testID="professions-top-bar" style={styles.topBar}>
        <Pressable
          testID="professions-back-btn"
          accessibilityRole="button"
          accessibilityLabel="Back to Offline Tools"
          onPress={handleBack}
          style={({ pressed }) => [styles.navBtn, pressed && styles.navBtnPressed]}
        >
          <Icon icon={ArrowLeft} size="lg" color={theme.colors.text} />
        </Pressable>

        <View style={styles.titleCenter}>
          <Text testID="professions-header-title" style={styles.titleText}>
            By Profession
          </Text>
          <Text style={styles.subtitleText}>Simple 1-tap offline helpers</Text>
        </View>

        <View style={styles.navSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View testID="professions-win-banner" style={styles.winBanner}>
          <View style={styles.winLeft}>
            <Icon icon={Award} size="md" color={theme.colors.primary} />
            <Text style={styles.winText}>3 tasks finished offline today</Text>
          </View>
          <Text style={styles.winMeta}>100% local</Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterStrip}
          contentContainerStyle={styles.filterStripContent}
        >
          {PROFESSION_FILTERS.map((filter) => {
            const active = selectedFilter === filter.id;
            return (
              <Pressable
                key={filter.id}
                testID={`professions-filter-${filter.id}`}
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

        <GroupedList testID="professions-list">
          {visibleItems.map((item) => {
            const isPrimary = item.tone === 'primary';
            return (
              <ListRow
                key={item.id}
                testID={`professions-row-${item.id}`}
                title={item.title}
                subtitle={item.subtitle}
                chevron
                leading={
                  <View
                    style={[
                      styles.iconBox,
                      isPrimary ? styles.iconBoxPrimary : styles.iconBoxDefault,
                    ]}
                  >
                    <Icon
                      icon={item.icon}
                      size="md"
                      color={isPrimary ? onPrimarySoft : theme.colors.text}
                    />
                  </View>
                }
                onPress={() => handleSelectItem(item)}
              />
            );
          })}
        </GroupedList>
      </ScrollView>
    </ScreenContainer>
  );
}
