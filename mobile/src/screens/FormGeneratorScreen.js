import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  Eye,
  FileCheck2,
  LockKeyhole,
  Plus,
  Trash2,
  WifiOff,
} from 'lucide-react-native';

import { AppButton } from '../components/AppButton';
import { GroupedList } from '../components/GroupedList';
import { Icon } from '../components/Icon';
import { ListRow } from '../components/ListRow';
import { ScreenContainer } from '../components/ScreenContainer';
import { StatusToast } from '../components/StatusToast';
import {
  FIELD_TYPES,
  FORM_TYPES,
  generateFormOfflineOrAi,
  getCurrentForm,
  getFormTypeMeta,
  setCurrentForm,
} from '../services/StoryFormStore';
import { getActiveProfileId } from '../storage/mmkv';
import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { resolveStoryFormPalette } from './BedtimeStoriesScreen.styles';
import { createFormGeneratorStyles } from './FormGeneratorScreen.styles';

function readSafeProfileId() {
  try {
    return getActiveProfileId();
  } catch {
    return 'standard';
  }
}

export function FormGeneratorScreen({ profileId: profileIdOverride = null }) {
  const router = useRouter();
  const theme = useTheme();
  const styles = useMemo(() => createFormGeneratorStyles(theme), [theme]);
  const palette = useMemo(() => resolveStoryFormPalette(theme), [theme]);
  const isKidMode = (profileIdOverride || readSafeProfileId()) === 'kid';

  const initialDraft = useMemo(() => {
    const existing = getCurrentForm();
    if (existing) {
      return {
        formTypeId: existing.formTypeId || 'leave-letter',
        title: existing.title || '',
        recipient: existing.recipient || '',
        applicantName: existing.applicantName || '',
        subject: existing.subject || '',
        details: existing.details || '',
        customFields: Array.isArray(existing.customFields) ? existing.customFields : [],
      };
    }
    const meta = getFormTypeMeta('leave-letter');
    return {
      formTypeId: meta.id,
      title: meta.defaultTitle,
      recipient: meta.defaultRecipient,
      applicantName: '',
      subject: meta.defaultSubject,
      details: meta.defaultDetails,
      customFields: meta.defaultFields.map((f) => ({ ...f })),
    };
  }, []);

  const [formTypeId, setFormTypeId] = useState(initialDraft.formTypeId);
  const [templateTitle, setTemplateTitle] = useState(initialDraft.title);
  const [recipient, setRecipient] = useState(initialDraft.recipient);
  const [applicantName, setApplicantName] = useState(initialDraft.applicantName);
  const [subject, setSubject] = useState(initialDraft.subject);
  const [details, setDetails] = useState(initialDraft.details);
  const [customFields, setCustomFields] = useState(initialDraft.customFields);

  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState('Text');
  const [newFieldRequired, setNewFieldRequired] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [toast, setToast] = useState({ visible: false, message: '', tone: 'success' });

  const handleBack = useCallback(() => {
    triggerHaptic('light');
    if (router.canGoBack?.()) {
      router.back();
    } else {
      router.replace('/(tabs)/chat');
    }
  }, [router]);

  const handleSelectFormType = useCallback((nextId) => {
    triggerHaptic('selection');
    const meta = getFormTypeMeta(nextId);
    setFormTypeId(meta.id);
    setTemplateTitle(meta.defaultTitle);
    setRecipient(meta.defaultRecipient);
    setSubject(meta.defaultSubject);
    setDetails(meta.defaultDetails);
    setCustomFields(meta.defaultFields.map((f) => ({ ...f })));
  }, []);

  const handleAddField = useCallback(() => {
    const label = newFieldLabel.trim();
    if (!label) {
      setToast({ visible: true, message: 'Enter a field label first.', tone: 'warning' });
      return;
    }
    triggerHaptic('selection');
    setCustomFields((prev) => [
      ...prev,
      {
        id: `cf-${Date.now()}-${prev.length + 1}`,
        label,
        type: newFieldType,
        required: newFieldRequired,
      },
    ]);
    setNewFieldLabel('');
  }, [newFieldLabel, newFieldRequired, newFieldType]);

  const handleRemoveField = useCallback((fieldId) => {
    triggerHaptic('selection');
    setCustomFields((prev) => prev.filter((item) => item.id !== fieldId));
  }, []);

  const handleGenerate = useCallback(async () => {
    if (isGenerating) return;
    triggerHaptic('light');
    setIsGenerating(true);
    try {
      const generated = await generateFormOfflineOrAi({
        formTypeId,
        templateTitle,
        recipient,
        applicantName,
        subject,
        details,
        customFields,
      });
      setCurrentForm(generated);
      triggerHaptic('success');
      router.push({ pathname: '/form-preview', params: { formId: generated.id } });
    } catch {
      setToast({ visible: true, message: 'Unable to generate form offline.', tone: 'warning' });
    } finally {
      setIsGenerating(false);
    }
  }, [
    applicantName,
    customFields,
    details,
    formTypeId,
    isGenerating,
    recipient,
    router,
    subject,
    templateTitle,
  ]);

  return (
    <ScreenContainer edges={['top', 'left', 'right', 'bottom']}>
      <View testID="form-gen-top-bar" style={styles.topBar}>
        <Pressable
          testID="form-gen-back-btn"
          accessibilityRole="button"
          accessibilityLabel="Back to previous screen"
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
          <Text testID="form-gen-header-title" style={styles.topTitle}>
            Form Generator
          </Text>
          <View style={styles.topSubRow}>
            <Icon icon={WifiOff} size={12} color={palette.muted} />
            <Text style={styles.topSubText}>Offline · Custom fields</Text>
          </View>
        </View>

        <Pressable
          testID="form-gen-preview-icon-btn"
          accessibilityRole="button"
          accessibilityLabel="Preview generated form"
          onPress={handleGenerate}
          style={({ pressed }) => [
            styles.topIconBtn,
            styles.topIconBtnRight,
            pressed && styles.topIconBtnPressed,
          ]}
        >
          <Icon icon={Eye} size="md" color={palette.onBackground} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {isKidMode ? (
          <View testID="form-gen-kid-banner" style={styles.kidBanner}>
            <Icon icon={LockKeyhole} size="sm" color={palette.primary} />
            <Text style={styles.kidBannerText}>
              Kid Mode: Ask a parent or guardian to review official letters before sharing.
            </Text>
          </View>
        ) : null}

        <View style={styles.sectionGroup}>
          <Text accessibilityRole="header" style={styles.sectionLabel}>
            Form type
          </Text>
          <View style={styles.presetWrap}>
            {FORM_TYPES.map((typeItem) => {
              const selected = typeItem.id === formTypeId;
              return (
                <Pressable
                  key={typeItem.id}
                  testID={`form-type-${typeItem.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={typeItem.label}
                  accessibilityState={{ selected }}
                  onPress={() => handleSelectFormType(typeItem.id)}
                  style={[styles.presetChip, selected && styles.presetChipSelected]}
                >
                  <Text
                    style={[styles.presetChipLabel, selected && styles.presetChipLabelSelected]}
                  >
                    {typeItem.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.formCard}>
          <Text style={styles.cardTitle}>Recipient &amp; details</Text>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Template name</Text>
            <TextInput
              testID="form-title-input"
              accessibilityLabel="Template name"
              value={templateTitle}
              onChangeText={setTemplateTitle}
              placeholder="e.g. Leave Application Letter"
              placeholderTextColor={theme.isHighContrast ? palette.onSurface : palette.muted}
              style={styles.textInput}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Recipient / Authority</Text>
            <TextInput
              testID="form-recipient-input"
              accessibilityLabel="Recipient or authority"
              value={recipient}
              onChangeText={setRecipient}
              placeholder="e.g. The Branch Manager"
              placeholderTextColor={theme.isHighContrast ? palette.onSurface : palette.muted}
              style={styles.textInput}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Applicant / Sender name</Text>
            <TextInput
              testID="form-applicant-input"
              accessibilityLabel="Applicant or sender name"
              value={applicantName}
              onChangeText={setApplicantName}
              placeholder="Your full name"
              placeholderTextColor={theme.isHighContrast ? palette.onSurface : palette.muted}
              style={styles.textInput}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Subject</Text>
            <TextInput
              testID="form-subject-input"
              accessibilityLabel="Subject"
              value={subject}
              onChangeText={setSubject}
              placeholder="Subject line"
              placeholderTextColor={theme.isHighContrast ? palette.onSurface : palette.muted}
              style={styles.textInput}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Details / Reason</Text>
            <TextInput
              testID="form-details-input"
              accessibilityLabel="Details or reason"
              value={details}
              onChangeText={setDetails}
              multiline
              placeholder="Key facts, dates, or request details"
              placeholderTextColor={theme.isHighContrast ? palette.onSurface : palette.muted}
              style={[styles.textInput, styles.textArea]}
            />
          </View>
        </View>

        <View style={styles.sectionGroup}>
          <View style={styles.sectionHeaderRow}>
            <Text accessibilityRole="header" style={styles.sectionLabel}>
              Defined custom fields
            </Text>
            <Text testID="form-field-count" style={styles.sectionMeta}>
              {customFields.length} fields
            </Text>
          </View>

          <GroupedList testID="form-custom-fields-list">
            {customFields.length === 0 ? (
              <ListRow
                title="No custom fields"
                subtitle="Add a field below to include fillable inputs in preview."
              />
            ) : (
              customFields.map((field, index) => (
                <ListRow
                  key={field.id}
                  testID={`custom-field-row-${index}`}
                  title={field.label}
                  meta={`${field.type} · ${field.required ? 'Required' : 'Optional'}`}
                  trailing={
                    <Pressable
                      testID={`remove-field-btn-${index}`}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${field.label}`}
                      onPress={() => handleRemoveField(field.id)}
                      style={({ pressed }) => [
                        styles.removeFieldBtn,
                        pressed && styles.removeFieldBtnPressed,
                      ]}
                    >
                      <Icon icon={Trash2} size="sm" color={palette.muted} />
                    </Pressable>
                  }
                />
              ))
            )}
          </GroupedList>
        </View>

        <View style={styles.formCard}>
          <Text style={styles.cardTitle}>Add custom field</Text>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Field label</Text>
            <TextInput
              testID="new-field-label-input"
              accessibilityLabel="New field label"
              value={newFieldLabel}
              onChangeText={setNewFieldLabel}
              placeholder="e.g. Reference Number or Notes"
              placeholderTextColor={theme.isHighContrast ? palette.onSurface : palette.muted}
              style={styles.textInput}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Field type</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.typeChipStrip}
            >
              {FIELD_TYPES.map((typeOption) => {
                const selected = typeOption === newFieldType;
                return (
                  <Pressable
                    key={typeOption}
                    testID={`new-field-type-${typeOption}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Field type ${typeOption}`}
                    accessibilityState={{ selected }}
                    onPress={() => {
                      triggerHaptic('selection');
                      setNewFieldType(typeOption);
                    }}
                    style={[styles.typeChip, selected && styles.typeChipSelected]}
                  >
                    <Text style={[styles.typeChipLabel, selected && styles.typeChipLabelSelected]}>
                      {typeOption}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <View style={styles.requiredToggleRow}>
            <Text style={styles.requiredLabel}>Required field</Text>
            <Switch
              testID="new-field-required-switch"
              accessibilityLabel="Required field"
              value={newFieldRequired}
              onValueChange={setNewFieldRequired}
              trackColor={{ false: palette.hairline, true: palette.primary }}
              thumbColor={palette.onPrimary}
            />
          </View>

          <Pressable
            testID="add-field-btn"
            accessibilityRole="button"
            accessibilityLabel="Add custom field"
            onPress={handleAddField}
            style={({ pressed }) => [styles.addFieldBtn, pressed && styles.addFieldBtnPressed]}
          >
            <Icon icon={Plus} size="sm" color={palette.onPrimarySoft} />
            <Text style={styles.addFieldText}>Add field</Text>
          </Pressable>
        </View>

        <AppButton
          testID="generate-form-btn"
          title={isGenerating ? 'Generating Form...' : 'Generate Form'}
          loading={isGenerating}
          onPress={handleGenerate}
          icon={<Icon icon={FileCheck2} size="md" color={palette.onPrimary} />}
        />
      </ScrollView>

      <StatusToast
        visible={toast.visible}
        message={toast.message}
        tone={toast.tone}
        placement="bottom"
        onDismiss={() => setToast((prev) => ({ ...prev, visible: false }))}
      />
    </ScreenContainer>
  );
}
