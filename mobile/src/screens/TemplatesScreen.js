import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';

import { Icon } from '../components/Icon';
import { ScreenContainer } from '../components/ScreenContainer';
import { PROMPT_TEMPLATES, TEMPLATE_CATEGORIES } from '../config/promptTemplates';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { createTemplatesStyles } from './TemplatesScreen.styles';

export function TemplatesScreen() {
  const router = useRouter();
  const theme = useTheme();
  const styles = useMemo(() => createTemplatesStyles(theme), [theme]);
  const [category, setCategory] = useState('all');

  const visibleTemplates = useMemo(
    () =>
      category === 'all'
        ? PROMPT_TEMPLATES
        : PROMPT_TEMPLATES.filter((t) => t.category === category),
    [category],
  );

  const handleUseTemplate = (tpl) => {
    triggerHaptic('selection');
    router.push({
      pathname: '/chat',
      params: {
        prefill: tpl.prompt,
        ...(tpl.incognito ? { incognito: '1' } : {}),
        ...(tpl.packId ? { packId: tpl.packId } : {}),
      },
    });
  };

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.headline}>Templates & Workflows</Text>
          <Text style={styles.subtitle}>
            Start fast offline tasks with one tap. Templates open directly in your chat composer.
          </Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.strip}
          contentContainerStyle={styles.stripContent}
        >
          {TEMPLATE_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <Pressable
                key={cat.id}
                testID={`template-cat-${cat.id}`}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  triggerHaptic('selection');
                  setCategory(cat.id);
                }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{cat.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.listWrap}>
          {visibleTemplates.map((tpl) => (
            <Pressable
              key={tpl.id}
              testID={`template-card-${tpl.id}`}
              accessibilityRole="button"
              onPress={() => handleUseTemplate(tpl)}
              style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
            >
              <Text style={styles.cardTitle}>{tpl.title}</Text>
              <Text style={styles.cardSummary}>{tpl.summary}</Text>
              <View style={styles.metaRow}>
                <Text style={styles.badge}>
                  {tpl.incognito
                    ? 'Opens in Incognito'
                    : tpl.packId
                      ? `Uses ${tpl.packId}`
                      : 'Offline prompt'}
                </Text>
                <Icon icon={ArrowRight} size="md" color={theme.colors.primary} />
              </View>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}
