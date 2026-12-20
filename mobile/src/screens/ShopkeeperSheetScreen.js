import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useNavigation, useRouter } from 'expo-router';
import { ArrowLeft, Mic, ScanLine, Sparkles } from 'lucide-react-native';

import { AppButton } from '../components/AppButton';
import { CapturedNoteBox } from '../components/CapturedNoteBox';
import { Icon } from '../components/Icon';
import { LocalAiResultCard } from '../components/LocalAiResultCard';
import { ScreenContainer } from '../components/ScreenContainer';
import { SegmentedControl } from '../components/SegmentedControl';
import { useLocalToolAi } from '../hooks/useLocalToolAi';
import { subscribePendingToolInput } from '../services/ToolInputBridge';
import { getPrefsStorage } from '../storage/mmkv';
import { useTheme } from '../theme/ThemeProvider';
import { computeDailyLedger, formatINR } from '../utils/fieldMath';
import { triggerHaptic } from '../utils/haptics';
import { buildShopkeeperTask } from '../utils/toolPrompts';
import { createShopkeeperSheetStyles } from './ShopkeeperSheetScreen.styles';

const SHOPKEEPER_STATE_KEY = 'shopkeeper_sheet_state_json';

export const DEFAULT_INVENTORY_ITEMS = Object.freeze([
  { id: 'rice', name: 'Basmati Rice 5kg', stock: 12, price: 420, cost: 375, unitLabel: 'bag' },
  { id: 'oil', name: 'Cooking Oil 1L', stock: 4, price: 155, cost: 137, unitLabel: 'btl' },
  { id: 'sugar', name: 'Sugar 1kg Pack', stock: 19, price: 48, cost: 42, unitLabel: 'pack' },
  { id: 'soap', name: 'Bath Soap (4-pack)', stock: 3, price: 120, cost: 106, unitLabel: 'pack' },
]);

export const DEFAULT_UDHAR_ACCOUNTS = Object.freeze([
  { id: 'u1', customer: 'Ramesh Kumar', ageLabel: '3 days', initialAmount: 450 },
  { id: 'u2', customer: 'Meena Devi', ageLabel: 'Today', initialAmount: 180 },
  { id: 'u3', customer: 'Suresh Patel', ageLabel: '6 days', initialAmount: 320 },
]);

export const DEFAULT_LEDGER_ENTRIES = Object.freeze([
  { id: 'opening-sales', type: 'sale', amount: 6850, cost: 5430 },
  { id: 'udhar-u1', type: 'udhar_add', customer: 'Ramesh Kumar', amount: 450 },
  { id: 'udhar-u2', type: 'udhar_add', customer: 'Meena Devi', amount: 180 },
  { id: 'udhar-u3', type: 'udhar_add', customer: 'Suresh Patel', amount: 320 },
]);

function createInitialState() {
  return {
    inventory: DEFAULT_INVENTORY_ITEMS.map((item) => ({ ...item })),
    entries: DEFAULT_LEDGER_ENTRIES.map((entry) => ({ ...entry })),
  };
}

function loadShopkeeperState() {
  try {
    const raw = getPrefsStorage()?.getString?.(SHOPKEEPER_STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.inventory) && Array.isArray(parsed.entries)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to initial defaults.
  }
  return createInitialState();
}

function persistShopkeeperState(state) {
  try {
    getPrefsStorage()?.set?.(SHOPKEEPER_STATE_KEY, JSON.stringify(state));
  } catch {
    // Safe no-op.
  }
}

export function ShopkeeperSheetScreen({ initialEntries, initialInventory }) {
  const router = useRouter();
  const navigation = useNavigation();
  const theme = useTheme();
  const styles = useMemo(() => createShopkeeperSheetStyles(theme), [theme]);

  const [activeTab, setActiveTab] = useState('inventory');
  const [capturedNote, setCapturedNote] = useState({ kind: 'voice', text: '' });
  const toolAi = useLocalToolAi();
  const [sheetState, setSheetState] = useState(() => {
    if (Array.isArray(initialEntries) || Array.isArray(initialInventory)) {
      return {
        inventory: Array.isArray(initialInventory)
          ? initialInventory
          : DEFAULT_INVENTORY_ITEMS.map((item) => ({ ...item })),
        entries: Array.isArray(initialEntries)
          ? initialEntries
          : DEFAULT_LEDGER_ENTRIES.map((entry) => ({ ...entry })),
      };
    }
    return loadShopkeeperState();
  });

  useEffect(() => {
    if (typeof navigation?.setOptions === 'function') {
      navigation.setOptions({ headerShown: false });
    }
  }, [navigation]);

  useEffect(() => {
    return subscribePendingToolInput('shopkeeper', (payload) => {
      setCapturedNote({ kind: payload.kind, text: payload.text });
    });
  }, []);

  const ledgerSummary = useMemo(() => computeDailyLedger(sheetState.entries), [sheetState.entries]);

  const handleBack = useCallback(() => {
    triggerHaptic('light');
    if (router.canGoBack?.()) {
      router.back();
    } else {
      router.replace('/profession-tools');
    }
  }, [router]);

  const handleSellItem = useCallback((itemId) => {
    triggerHaptic('selection');
    setSheetState((prev) => {
      const target = prev.inventory.find((i) => i.id === itemId);
      if (!target || target.stock <= 0) return prev;
      const nextInventory = prev.inventory.map((item) =>
        item.id === itemId ? { ...item, stock: Math.max(0, item.stock - 1) } : item,
      );
      const nextEntries = [
        ...prev.entries,
        {
          id: `sale-${itemId}-${Date.now()}`,
          type: 'sale',
          amount: target.price,
          cost: target.cost,
          itemId,
        },
      ];
      const next = { inventory: nextInventory, entries: nextEntries };
      persistShopkeeperState(next);
      return next;
    });
  }, []);

  const handleMarkUdharPaid = useCallback((customerName, amountDue) => {
    if (amountDue <= 0) return;
    triggerHaptic('success');
    setSheetState((prev) => {
      const nextEntries = [
        ...prev.entries,
        {
          id: `collect-${customerName}-${Date.now()}`,
          type: 'udhar_collect',
          customer: customerName,
          amount: amountDue,
        },
      ];
      const next = { ...prev, entries: nextEntries };
      persistShopkeeperState(next);
      return next;
    });
  }, []);

  const handleRunShopAi = useCallback(
    async (mode) => {
      triggerHaptic('selection');
      const task = buildShopkeeperTask({
        mode,
        ledgerSummary,
        inventory: sheetState.inventory,
        udharAccounts: DEFAULT_UDHAR_ACCOUNTS,
        noteText: capturedNote.text,
      });
      await toolAi.runTask(task);
    },
    [capturedNote.text, ledgerSummary, sheetState.inventory, toolAi],
  );

  const tabOptions = useMemo(
    () => [
      {
        id: 'inventory',
        value: 'inventory',
        label: `Inventory (${sheetState.inventory.length})`,
        testID: 'shopkeeper-tab-inventory',
      },
      {
        id: 'credit',
        value: 'credit',
        label: `Credit ledger (${DEFAULT_UDHAR_ACCOUNTS.length})`,
        testID: 'shopkeeper-tab-credit',
      },
    ],
    [sheetState.inventory.length],
  );

  return (
    <ScreenContainer edges={['top', 'left', 'right', 'bottom']}>
      <View testID="shopkeeper-top-bar" style={styles.topBar}>
        <Pressable
          testID="shopkeeper-back-btn"
          accessibilityRole="button"
          accessibilityLabel="Back to Everyday Professions"
          onPress={handleBack}
          style={({ pressed }) => [styles.navBtn, pressed && styles.navBtnPressed]}
        >
          <Icon icon={ArrowLeft} size="lg" color={theme.colors.text} />
        </Pressable>

        <Text testID="shopkeeper-header-title" numberOfLines={1} style={styles.topTitle}>
          Daily Sheet
        </Text>

        <View style={styles.offlineBadge}>
          <Text style={styles.offlineBadgeText}>Offline</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View testID="shopkeeper-summary-card" style={styles.summaryCard}>
          <View style={styles.summaryHeader}>
            <Text style={styles.summaryLabel}>Today&apos;s net profit</Text>
            <Text style={styles.summaryHint}>Local math · Exact</Text>
          </View>

          <Text
            testID="shopkeeper-net-profit"
            style={[styles.netProfitValue, ledgerSummary.netProfit < 0 && styles.netProfitNegative]}
          >
            {formatINR(ledgerSummary.netProfit)}
          </Text>

          <View style={styles.summaryMetricsRow}>
            <View style={styles.summaryMetricCol}>
              <Text style={styles.metricCaption}>Sales</Text>
              <Text testID="shopkeeper-total-sales" style={styles.metricMono}>
                {formatINR(ledgerSummary.totalSales)}
              </Text>
            </View>
            <View style={styles.summaryMetricCol}>
              <Text style={styles.metricCaption}>Cost</Text>
              <Text testID="shopkeeper-total-expenses" style={styles.metricMono}>
                {formatINR(ledgerSummary.totalExpenses)}
              </Text>
            </View>
            <View style={styles.summaryMetricCol}>
              <Text style={styles.metricCaption}>Udhar due</Text>
              <Text testID="shopkeeper-total-udhar" style={styles.metricMonoWarning}>
                {formatINR(ledgerSummary.netUdharBalance)}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.quickActionsRow}>
          <Pressable
            testID="shopkeeper-voice-btn"
            accessibilityRole="button"
            accessibilityLabel="Speak entry"
            onPress={() => {
              triggerHaptic('light');
              router.push({
                pathname: '/voice-input',
                params: {
                  returnTo: '/shopkeeper-sheet',
                  returnTarget: 'shopkeeper',
                  returnLabel: 'Daily Sheet',
                },
              });
            }}
            style={({ pressed }) => [styles.quickActionBtn, pressed && styles.quickActionPressed]}
          >
            <Icon icon={Mic} size="md" color={theme.colors.primary} />
            <Text style={styles.quickActionText}>Speak entry</Text>
          </Pressable>

          <Pressable
            testID="shopkeeper-scan-btn"
            accessibilityRole="button"
            accessibilityLabel="Scan bill"
            onPress={() => {
              triggerHaptic('light');
              router.push({
                pathname: '/scan-ocr',
                params: {
                  returnTo: '/shopkeeper-sheet',
                  returnTarget: 'shopkeeper',
                  returnLabel: 'Daily Sheet',
                },
              });
            }}
            style={({ pressed }) => [styles.quickActionBtn, pressed && styles.quickActionPressed]}
          >
            <Icon icon={ScanLine} size="md" color={theme.colors.primary} />
            <Text style={styles.quickActionText}>Scan bill</Text>
          </Pressable>
        </View>

        <CapturedNoteBox
          testID="shopkeeper-captured-note"
          kind={capturedNote.kind}
          value={capturedNote.text}
          onChangeText={(text) => setCapturedNote((prev) => ({ ...prev, text }))}
          onClear={() => setCapturedNote({ kind: 'voice', text: '' })}
        />

        <View style={styles.aiActionsRow}>
          <AppButton
            testID="shopkeeper-ai-summary-btn"
            title="Day Summary"
            variant="secondary"
            loading={toolAi.loading}
            icon={<Icon icon={Sparkles} size="sm" color={theme.colors.text} />}
            onPress={() => handleRunShopAi('summary')}
            style={styles.aiActionBtn}
          />
          <AppButton
            testID="shopkeeper-ai-restock-btn"
            title="Restock List"
            variant="secondary"
            disabled={toolAi.loading}
            onPress={() => handleRunShopAi('restock')}
            style={styles.aiActionBtn}
          />
          <AppButton
            testID="shopkeeper-ai-reminder-btn"
            title="Udhar Draft"
            variant="secondary"
            disabled={toolAi.loading}
            onPress={() => handleRunShopAi('reminder')}
            style={styles.aiActionBtn}
          />
        </View>

        {toolAi.loading || toolAi.result ? (
          <LocalAiResultCard
            testID="shopkeeper-ai-card"
            title="Shop Assistant Draft"
            result={toolAi.result}
            streamText={toolAi.streamText}
            loading={toolAi.loading}
            hasModel={toolAi.hasModel}
            disclaimer="Totals above use exact local math; review drafts before sending."
            onCancel={toolAi.cancel}
            onOpenLibrary={toolAi.openLibrary}
          />
        ) : null}

        <View style={styles.tabsSection}>
          <SegmentedControl
            testID="shopkeeper-tabs"
            accessibilityLabel="Shopkeeper sections"
            options={tabOptions}
            value={activeTab}
            onChange={setActiveTab}
          />

          {activeTab === 'inventory' ? (
            <View testID="shopkeeper-panel-inventory" style={styles.listContainer}>
              {sheetState.inventory.map((item, idx) => {
                const isLow = item.stock <= 4;
                const isEmpty = item.stock <= 0;
                const margin = Math.max(0, item.price - item.cost);
                const stockLabel = isEmpty
                  ? 'Out of stock'
                  : isLow
                    ? `${item.stock} left · Low`
                    : `${item.stock} left`;

                return (
                  <React.Fragment key={item.id}>
                    {idx > 0 ? <View style={styles.rowDivider} /> : null}
                    <View testID={`shopkeeper-inv-row-${item.id}`} style={styles.ledgerRow}>
                      <View style={styles.rowTextCol}>
                        <Text numberOfLines={1} style={styles.rowTitle}>
                          {item.name}
                        </Text>
                        <View style={styles.rowMetaRow}>
                          <Text
                            testID={`shopkeeper-stock-${item.id}`}
                            style={isLow ? styles.stockMonoLow : styles.stockMono}
                          >
                            {stockLabel}
                          </Text>
                          <Text style={styles.marginText}>
                            +{formatINR(margin)}/{item.unitLabel}
                          </Text>
                        </View>
                      </View>

                      <Pressable
                        testID={`shopkeeper-sell-${item.id}`}
                        accessibilityRole="button"
                        accessibilityLabel={`Sell one ${item.name}`}
                        disabled={isEmpty}
                        onPress={() => handleSellItem(item.id)}
                        style={[styles.sellBtn, isEmpty && styles.sellBtnEmpty]}
                      >
                        <Text style={[styles.sellBtnText, isEmpty && styles.sellBtnTextEmpty]}>
                          {isEmpty ? 'Empty' : '+1 Sold'}
                        </Text>
                      </Pressable>
                    </View>
                  </React.Fragment>
                );
              })}
            </View>
          ) : (
            <View testID="shopkeeper-panel-credit" style={styles.listContainer}>
              {DEFAULT_UDHAR_ACCOUNTS.map((account, idx) => {
                const balance =
                  ledgerSummary.customerBalances[account.customer] ?? account.initialAmount;
                const settled = balance <= 0;
                return (
                  <React.Fragment key={account.id}>
                    {idx > 0 ? <View style={styles.rowDivider} /> : null}
                    <View testID={`shopkeeper-udhar-row-${account.id}`} style={styles.ledgerRow}>
                      <View style={styles.rowTextCol}>
                        <Text numberOfLines={1} style={styles.rowTitle}>
                          {account.customer}
                        </Text>
                        <Text style={settled ? styles.udharSettledMono : styles.udharStatusMono}>
                          {settled
                            ? 'Settled today'
                            : `${formatINR(balance)} due · ${account.ageLabel}`}
                        </Text>
                      </View>

                      <Pressable
                        testID={`shopkeeper-paid-${account.id}`}
                        accessibilityRole="button"
                        accessibilityLabel={`Mark ${account.customer} paid`}
                        disabled={settled}
                        onPress={() => handleMarkUdharPaid(account.customer, balance)}
                        style={[styles.paidBtn, settled && styles.paidBtnSettled]}
                      >
                        <Text style={[styles.paidBtnText, settled && styles.paidBtnTextSettled]}>
                          {settled ? 'Paid' : 'Mark paid'}
                        </Text>
                      </Pressable>
                    </View>
                  </React.Fragment>
                );
              })}
            </View>
          )}
        </View>

        <Text style={styles.footerNote}>
          Totals are computed by exact local math, never guessed by AI. Voice and paper-bill scans
          create draft rows for your review. No live UPI, bank sync, or online tax filing.
        </Text>
      </ScrollView>
    </ScreenContainer>
  );
}
