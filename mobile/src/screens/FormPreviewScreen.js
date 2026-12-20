import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as LegacyFS from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Check,
  Copy,
  LockKeyhole,
  Share2,
  SlidersHorizontal,
} from 'lucide-react-native';

import { Icon } from '../components/Icon';
import { ScreenContainer } from '../components/ScreenContainer';
import { StatusToast } from '../components/StatusToast';
import {
  buildOfflineForm,
  deleteSavedForm,
  formatFormExportText,
  getCurrentForm,
  getSavedForms,
  isFormSaved,
  saveForm,
  setCurrentForm,
} from '../services/StoryFormStore';
import { getActiveProfileId } from '../storage/mmkv';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { resolveStoryFormPalette } from './BedtimeStoriesScreen.styles';
import { createFormPreviewStyles } from './FormPreviewScreen.styles';

function readSafeProfileId() {
  try {
    return getActiveProfileId();
  } catch {
    return 'standard';
  }
}

function resolveInitialForm(formIdParam) {
  if (formIdParam) {
    const saved = getSavedForms().find((f) => f.id === formIdParam);
    if (saved) return saved;
  }
  const current = getCurrentForm();
  if (current) return current;
  const fallback = buildOfflineForm({ formTypeId: 'leave-letter' });
  setCurrentForm(fallback);
  return fallback;
}

function slugifyTitle(title) {
  return (
    String(title || 'vedok-form')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'vedok-form'
  );
}

export function FormPreviewScreen({ profileId: profileIdOverride = null }) {
  const router = useRouter();
  const params = useLocalSearchParams();
  const formIdParam = Array.isArray(params?.formId) ? params.formId[0] : params?.formId;
  const theme = useTheme();
  const styles = useMemo(() => createFormPreviewStyles(theme), [theme]);
  const palette = useMemo(() => resolveStoryFormPalette(theme), [theme]);
  const isKidMode = (profileIdOverride || readSafeProfileId()) === 'kid';

  const [form] = useState(() => resolveInitialForm(formIdParam));
  const [saved, setSaved] = useState(() => isFormSaved(resolveInitialForm(formIdParam)?.id));
  const [fieldValues, setFieldValues] = useState({});
  const [toast, setToast] = useState({ visible: false, message: '', tone: 'success' });

  const exportText = useMemo(() => formatFormExportText(form, fieldValues), [fieldValues, form]);

  const handleBack = useCallback(() => {
    triggerHaptic('light');
    if (router.canGoBack?.()) {
      router.back();
    } else {
      router.replace('/form-generator');
    }
  }, [router]);

  const handleFieldChange = useCallback((fieldId, value) => {
    setFieldValues((prev) => ({ ...prev, [fieldId]: value }));
  }, []);

  const handleCopy = useCallback(async () => {
    try {
      await Clipboard.setStringAsync(exportText);
      triggerHaptic('selection');
      setToast({ visible: true, message: 'Copied form to clipboard.', tone: 'success' });
    } catch {
      setToast({ visible: true, message: 'Unable to copy to clipboard.', tone: 'warning' });
    }
  }, [exportText]);

  const handleShareExport = useCallback(async () => {
    try {
      const dir = LegacyFS.cacheDirectory || LegacyFS.documentDirectory || 'file:///mock-cache/';
      const fileUri = `${dir}vedok-${slugifyTitle(form.title)}.txt`;
      await LegacyFS.writeAsStringAsync(fileUri, exportText);
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'text/plain',
          dialogTitle: form.title,
        });
        triggerHaptic('success');
        setToast({ visible: true, message: 'Exported .txt form ready to share.', tone: 'success' });
      } else {
        triggerHaptic('selection');
        setToast({ visible: true, message: 'Saved .txt file locally.', tone: 'success' });
      }
    } catch {
      setToast({ visible: true, message: 'Unable to export .txt file.', tone: 'warning' });
    }
  }, [exportText, form.title]);

  const handleToggleSave = useCallback(() => {
    if (!form) return;
    triggerHaptic('selection');
    if (saved) {
      deleteSavedForm(form.id);
      setSaved(false);
      setToast({ visible: true, message: 'Removed form from saved templates.', tone: 'success' });
    } else {
      saveForm(form);
      setSaved(true);
      triggerHaptic('success');
      setToast({ visible: true, message: 'Saved form template offline.', tone: 'success' });
    }
  }, [form, saved]);

  const customFields = useMemo(
    () => (Array.isArray(form?.customFields) ? form.customFields : []),
    [form],
  );

  return (
    <ScreenContainer edges={['top', 'left', 'right', 'bottom']}>
      <View testID="form-preview-top-bar" style={styles.topBar}>
        <Pressable
          testID="form-preview-back-btn"
          accessibilityRole="button"
          accessibilityLabel="Back to Form Generator"
          onPress={handleBack}
          style={({ pressed }) => [
            styles.topIconBtn,
            styles.topIconBtnLeft,
            pressed && styles.topIconBtnPressed,
          ]}
        >
          <Icon icon={ArrowLeft} size="lg" color={palette.onBackground} />
        </Pressable>

        <View style={styles.topCenter}>
          <Text testID="form-preview-header-title" style={styles.topTitle}>
            Generated Form
          </Text>
          <Text testID="form-preview-subtitle" style={styles.topSubText}>
            {customFields.length} custom fields · Ready offline
          </Text>
        </View>

        <Pressable
          testID="form-preview-edit-icon-btn"
          accessibilityRole="button"
          accessibilityLabel="Edit fields"
          onPress={() => {
            triggerHaptic('light');
            router.replace('/form-generator');
          }}
          style={({ pressed }) => [
            styles.topIconBtn,
            styles.topIconBtnRight,
            pressed && styles.topIconBtnPressed,
          ]}
        >
          <Icon icon={SlidersHorizontal} size="md" color={palette.onBackground} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {isKidMode ? (
          <View testID="form-preview-kid-banner" style={styles.kidBanner}>
            <Icon icon={LockKeyhole} size="sm" color={palette.primary} />
            <Text style={styles.kidBannerText}>
              Kid Mode: Show this preview to a parent or teacher before exporting.
            </Text>
          </View>
        ) : null}

        <View testID="form-preview-document" style={styles.documentSurface}>
          <View style={styles.documentHeader}>
            <Text style={styles.documentBadge}>
              {form.source === 'on-device-ai' ? 'On-Device AI Draft' : 'Offline Template'} ·{' '}
              {form.formTypeLabel}
            </Text>
            <Text testID="form-preview-title" style={styles.documentTitle}>
              {form.title}
            </Text>
          </View>

          <Text testID="form-preview-letter-text" style={styles.letterBody}>
            {form.formattedText}
          </Text>
        </View>

        {customFields.length > 0 ? (
          <View testID="form-preview-fields-card" style={styles.fieldsSurface}>
            <Text accessibilityRole="header" style={styles.fieldsHeader}>
              Fillable custom fields
            </Text>

            {customFields.map((field, index) => (
              <View key={field.id} style={styles.fieldGroup}>
                <View style={styles.fieldLabelRow}>
                  <Text style={styles.fieldLabel}>{field.label}</Text>
                  {field.required ? <Text style={styles.requiredMark}>*</Text> : null}
                </View>

                {field.type === 'Checkbox' ? (
                  <View style={styles.checkboxRow}>
                    <Text style={styles.checkboxText}>
                      {fieldValues[field.id] ? 'Checked' : 'Unchecked'}
                    </Text>
                    <Switch
                      testID={`preview-field-input-${index}`}
                      accessibilityLabel={field.label}
                      value={Boolean(fieldValues[field.id])}
                      onValueChange={(val) => handleFieldChange(field.id, val)}
                      trackColor={{ false: palette.hairline, true: palette.primary }}
                      thumbColor={palette.onPrimary}
                    />
                  </View>
                ) : (
                  <TextInput
                    testID={`preview-field-input-${index}`}
                    accessibilityLabel={field.label}
                    value={String(fieldValues[field.id] ?? '')}
                    onChangeText={(text) => handleFieldChange(field.id, text)}
                    keyboardType={field.type === 'Number' ? 'numeric' : 'default'}
                    placeholder={
                      field.type === 'Date'
                        ? form.dateStr || 'YYYY-MM-DD'
                        : `Enter ${field.label.toLowerCase()}`
                    }
                    placeholderTextColor={theme.isHighContrast ? palette.onSurface : palette.muted}
                    style={[
                      styles.textInput,
                      (field.type === 'Number' || field.type === 'Date') && styles.monoInput,
                    ]}
                  />
                )}
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>

      <View testID="form-preview-footer" style={styles.footerBar}>
        <View style={styles.footerActionRow}>
          <Pressable
            testID="form-copy-btn"
            accessibilityRole="button"
            accessibilityLabel="Copy form text"
            onPress={handleCopy}
            style={({ pressed }) => [styles.secondaryBtn, pressed && styles.secondaryBtnPressed]}
          >
            <Icon icon={Copy} size="sm" color={palette.onSunken} />
            <Text style={styles.secondaryBtnText}>Copy</Text>
          </Pressable>

          <Pressable
            testID="form-export-btn"
            accessibilityRole="button"
            accessibilityLabel="Share or export as text file"
            onPress={handleShareExport}
            style={({ pressed }) => [styles.secondaryBtn, pressed && styles.secondaryBtnPressed]}
          >
            <Icon icon={Share2} size="sm" color={palette.onSunken} />
            <Text style={styles.secondaryBtnText}>Share .txt</Text>
          </Pressable>

          <Pressable
            testID="form-save-btn"
            accessibilityRole="button"
            accessibilityLabel={saved ? 'Saved template' : 'Save template'}
            accessibilityState={{ selected: saved }}
            onPress={handleToggleSave}
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryBtnPressed]}
          >
            <Icon icon={Check} size="sm" color={palette.onPrimary} />
            <Text style={styles.primaryBtnText}>{saved ? 'Saved' : 'Save Template'}</Text>
          </Pressable>
        </View>
      </View>

      <StatusToast
        visible={toast.visible}
        message={toast.message}
        tone={toast.tone}
        placement="aboveTabBar"
        onDismiss={() => setToast((prev) => ({ ...prev, visible: false }))}
      />
    </ScreenContainer>
  );
}
