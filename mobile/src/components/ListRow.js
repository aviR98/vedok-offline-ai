import React, { useMemo } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { Check, ChevronRight } from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { triggerHaptic } from '../utils/haptics';
import { Icon } from './Icon';
import { createListRowStyles } from './ListRow.styles';

const BADGE_STYLE_MAP = Object.freeze({
  primary: { container: 'badgePrimary', text: 'badgeTextPrimary' },
  warning: { container: 'badgeWarning', text: 'badgeTextWarning' },
  danger: { container: 'badgeDanger', text: 'badgeTextDanger' },
  neutral: { container: 'badgeNeutral', text: 'badgeTextNeutral' },
});

/**
 * Inset list row: minHeight 52 (56 Elder), leading icon/node, title/subtitle/mono meta,
 * trailing value/badge/Check/ChevronRight/Switch/custom action, and flat sunken press state.
 */
export function ListRow({
  title,
  subtitle,
  meta,
  icon,
  iconColor,
  leading,
  value,
  valueMono = false,
  badge,
  selected = false,
  checkmark,
  chevron = false,
  switchValue,
  onSwitchChange,
  switchProps,
  trailing,
  destructive = false,
  titleTone = 'default',
  disabled = false,
  onPress,
  onLongPress,
  accessibilityLabel,
  accessibilityHint,
  accessibilityRole,
  testID,
  titleNumberOfLines,
  subtitleNumberOfLines,
  style,
  children,
}) {
  const theme = useTheme();
  const styles = useMemo(() => createListRowStyles(theme), [theme]);
  const mutedColor = theme.colors.muted || theme.colors.textSecondary;
  const sunkenColor = theme.colors.sunken || theme.colors.surfaceAlt;

  const hasSwitch =
    switchProps !== undefined || typeof onSwitchChange === 'function' || switchValue !== undefined;
  const effectiveSwitchValue = switchProps ? Boolean(switchProps.value) : Boolean(switchValue);
  const handleSwitchValueChange = (nextVal) => {
    triggerHaptic('selection');
    if (switchProps?.onValueChange) {
      switchProps.onValueChange(nextVal);
    } else if (onSwitchChange) {
      onSwitchChange(nextVal);
    }
  };

  const resolvedTone = destructive ? 'danger' : titleTone;
  const resolvedIconColor =
    iconColor ||
    (resolvedTone === 'danger'
      ? theme.colors.danger
      : resolvedTone === 'primary' || selected
        ? theme.colors.primary
        : theme.colors.text);

  const showCheck =
    checkmark !== undefined
      ? Boolean(checkmark)
      : Boolean(selected && !badge && !trailing && !chevron && !hasSwitch);

  const normalizedBadge =
    typeof badge === 'string'
      ? { label: badge, tone: 'primary' }
      : badge && typeof badge === 'object'
        ? { label: badge.label, tone: badge.tone || 'primary', icon: badge.icon }
        : null;
  const badgeStyleKeys = BADGE_STYLE_MAP[normalizedBadge?.tone] || BADGE_STYLE_MAP.primary;

  const interactive = Boolean((onPress || onLongPress) && !disabled);

  const innerContent = (
    <>
      {leading ? (
        <View style={styles.leading}>{leading}</View>
      ) : icon ? (
        <View style={styles.leading}>
          <Icon icon={icon} size="md" color={resolvedIconColor} />
        </View>
      ) : null}

      <View style={styles.content}>
        {typeof title === 'string' ? (
          <Text
            numberOfLines={titleNumberOfLines}
            style={[
              styles.title,
              resolvedTone === 'primary' && styles.titlePrimary,
              resolvedTone === 'danger' && styles.titleDanger,
              resolvedTone === 'muted' && styles.titleMuted,
            ]}
          >
            {title}
          </Text>
        ) : (
          title
        )}

        {subtitle ? (
          typeof subtitle === 'string' ? (
            <Text numberOfLines={subtitleNumberOfLines} style={styles.subtitle}>
              {subtitle}
            </Text>
          ) : (
            subtitle
          )
        ) : null}

        {meta ? typeof meta === 'string' ? <Text style={styles.meta}>{meta}</Text> : meta : null}

        {children}
      </View>

      {(value !== undefined && value !== null) ||
      normalizedBadge ||
      showCheck ||
      chevron ||
      hasSwitch ||
      trailing ? (
        <View style={styles.trailing}>
          {value !== undefined && value !== null ? (
            typeof value === 'string' || typeof value === 'number' ? (
              <Text style={valueMono ? styles.valueMono : styles.value}>{value}</Text>
            ) : (
              value
            )
          ) : null}

          {normalizedBadge ? (
            <View style={[styles.badge, styles[badgeStyleKeys.container]]}>
              {normalizedBadge.icon ? (
                <Icon
                  icon={normalizedBadge.icon}
                  size="sm"
                  color={
                    normalizedBadge.tone === 'warning'
                      ? theme.colors.warning
                      : normalizedBadge.tone === 'danger'
                        ? theme.colors.danger
                        : normalizedBadge.tone === 'neutral'
                          ? theme.colors.text
                          : theme.colors.primary
                  }
                />
              ) : null}
              <Text style={[styles.badgeText, styles[badgeStyleKeys.text]]}>
                {normalizedBadge.label}
              </Text>
            </View>
          ) : null}

          {trailing}

          {showCheck ? <Icon icon={Check} size="md" color={theme.colors.primary} /> : null}

          {hasSwitch ? (
            <Switch
              testID={switchProps?.testID || (testID ? `${testID}-switch` : undefined)}
              accessibilityLabel={
                switchProps?.accessibilityLabel ||
                accessibilityLabel ||
                (typeof title === 'string' ? title : undefined)
              }
              value={effectiveSwitchValue}
              onValueChange={handleSwitchValueChange}
              disabled={disabled || Boolean(switchProps?.disabled)}
              trackColor={{ false: sunkenColor, true: theme.colors.primary }}
              thumbColor={theme.colors.onPrimary || theme.colors.textInverse}
            />
          ) : null}

          {chevron ? <Icon icon={ChevronRight} size="md" color={mutedColor} /> : null}
        </View>
      ) : null}
    </>
  );

  if (onPress || onLongPress) {
    return (
      <Pressable
        testID={testID}
        disabled={disabled}
        onPress={onPress}
        onLongPress={onLongPress}
        accessibilityRole={accessibilityRole || 'button'}
        accessibilityLabel={accessibilityLabel || (typeof title === 'string' ? title : undefined)}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled: Boolean(disabled), selected: Boolean(selected) }}
        style={({ pressed }) => [
          styles.row,
          selected && styles.rowSelected,
          interactive && pressed && styles.rowPressed,
          disabled && styles.rowDisabled,
          style,
        ]}
      >
        {innerContent}
      </Pressable>
    );
  }

  return (
    <View
      testID={testID}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={selected ? { selected: true, disabled: Boolean(disabled) } : undefined}
      style={[styles.row, selected && styles.rowSelected, disabled && styles.rowDisabled, style]}
    >
      {innerContent}
    </View>
  );
}
