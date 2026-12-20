import React from 'react';
import renderer, { act } from 'react-test-renderer';
import * as DocumentPicker from 'expo-document-picker';
import * as LegacyFS from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as XLSX from '@e965/xlsx';

import { ThemeProvider } from '../src/theme/ThemeProvider';
import { setPrefsStorageForTests } from '../src/storage/mmkv';
import {
  computeAttendanceStats,
  computeCropInputs,
  computeDailyLedger,
  computeMedicineScheduleStats,
  computeSprayDose,
  formatINR,
} from '../src/utils/fieldMath';
import {
  clearRecentSheets,
  clearWorkingSheet,
  createSampleAttendanceSheet,
  exportWorkingSheet,
  getRecentSheets,
  getWorkingSheet,
  parseSpreadsheetBase64,
  pickAndImportAttendanceSheet,
  serializeAttendanceToBase64,
} from '../src/services/SpreadsheetService';
import { ProfessionToolsScreen } from '../src/screens/ProfessionToolsScreen';
import { FarmerCompanionScreen } from '../src/screens/FarmerCompanionScreen';
import { ElderMedicineScreen } from '../src/screens/ElderMedicineScreen';
import { ShopkeeperSheetScreen } from '../src/screens/ShopkeeperSheetScreen';
import { AttendanceImportScreen } from '../src/screens/AttendanceImportScreen';
import { AttendanceTrackerScreen } from '../src/screens/AttendanceTrackerScreen';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockSetOptions = jest.fn();

jest.mock('expo-router', () => ({
  Stack: {
    Screen: () => null,
  },
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: mockBack,
    canGoBack: () => true,
  }),
  useNavigation: () => ({
    setOptions: mockSetOptions,
  }),
}));

function makeMemoryStorage() {
  const map = new Map();
  return {
    getBoolean: (k) => (map.has(k) ? map.get(k) : undefined),
    getString: (k) => (map.has(k) ? map.get(k) : undefined),
    set: (k, v) => map.set(k, v),
    remove: (k) => map.delete(k),
    __map: map,
  };
}

function collectText(node) {
  if (!node) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node.children)) {
    return node.children.map(collectText).join(' ');
  }
  return '';
}

const mountedTrees = [];

async function renderWithTheme(element, { preference = 'light', profileId = 'standard' } = {}) {
  let tree;
  await act(async () => {
    tree = renderer.create(
      React.createElement(
        ThemeProvider,
        { initialPreference: preference, activeProfileId: profileId },
        element,
      ),
    );
  });
  mountedTrees.push(tree);
  return tree;
}

afterEach(async () => {
  while (mountedTrees.length > 0) {
    const tree = mountedTrees.pop();
    await act(async () => {
      tree?.unmount?.();
    });
  }
});

describe('M3 Pure JS Arithmetic (fieldMath)', () => {
  it('computes shopkeeper daily ledger totals, expenses, negative profit, and per-customer udhar', () => {
    expect(computeDailyLedger([])).toEqual({
      totalSales: 0,
      totalExpenses: 0,
      netProfit: 0,
      totalUdharAdded: 0,
      totalUdharCollected: 0,
      netUdharBalance: 0,
      customerBalances: {},
      customers: [],
      entryCount: 0,
    });

    const summary = computeDailyLedger([
      { type: 'sale', amount: 1200.1, cost: 800 },
      { type: 'sale', unitPrice: 150.2, qty: 2 },
      { type: 'expense', amount: 100 },
      { type: 'udhar_add', customer: 'Ramesh', amount: 450 },
      { type: 'udhar_add', customer: 'Meena', amount: 200 },
      { type: 'udhar_collect', customer: 'Ramesh', amount: 150 },
      { type: 'sale', amount: -50 },
      null,
      { type: 'unknown', amount: 999 },
    ]);

    expect(summary.totalSales).toBe(1500.5);
    expect(summary.totalExpenses).toBe(900);
    expect(summary.netProfit).toBe(600.5);
    expect(summary.totalUdharAdded).toBe(650);
    expect(summary.totalUdharCollected).toBe(150);
    expect(summary.netUdharBalance).toBe(500);
    expect(summary.customerBalances).toEqual({ Ramesh: 300, Meena: 200 });
    expect(summary.entryCount).toBe(7);

    const loss = computeDailyLedger([
      { type: 'sale', amount: 300 },
      { type: 'expense', amount: 550 },
    ]);
    expect(loss.netProfit).toBe(-250);
  });

  it('computes farmer spray doses across units and handles edge cases', () => {
    const exact = computeSprayDose({
      areaValue: 2,
      areaUnit: 'acre',
      dosePerLitreMl: 2,
      waterPerAcreLitres: 400,
      tankCapacityLitres: 16,
    });
    expect(exact).toEqual({
      areaInAcres: 2,
      totalWaterLitres: 800,
      totalChemicalMl: 1600,
      totalTanks: 50,
      exactTanks: 50,
      chemicalPerTankMl: 32,
      lastTankWaterLitres: 16,
      lastTankChemicalMl: 32,
    });

    const partial = computeSprayDose({
      areaValue: 1,
      areaUnit: 'hectare',
      dosePerLitreMl: 3,
      waterPerAcreLitres: 200,
      tankCapacityLitres: 20,
    });
    expect(partial.areaInAcres).toBeCloseTo(2.47, 2);
    expect(partial.totalWaterLitres).toBeCloseTo(494.21, 1);
    expect(partial.totalTanks).toBe(25);
    expect(partial.chemicalPerTankMl).toBe(60);
    expect(partial.lastTankWaterLitres).toBeLessThan(20);

    expect(
      computeSprayDose({
        areaValue: 0,
        areaUnit: 'acre',
        dosePerLitreMl: 5,
        waterPerAcreLitres: 200,
        tankCapacityLitres: 16,
      }).totalTanks,
    ).toBe(0);

    expect(computeCropInputs(2, 'wheat', 'acre')).toMatchObject({
      ureaKg: 90,
      dapKg: 50,
      waterLitres: 800,
    });
  });

  it('computes attendance stats for single-day and multi-day records', () => {
    expect(computeAttendanceStats([])).toEqual({
      totalStudents: 0,
      totalMarks: 0,
      presentCount: 0,
      absentCount: 0,
      lateCount: 0,
      unmarkedCount: 0,
      attendancePercent: 0,
      strictPresentPercent: 0,
      perStudent: [],
    });

    const flat = computeAttendanceStats([
      { id: '1', rollNo: '01', name: 'Aarav', status: 'P' },
      { id: '2', rollNo: '02', name: 'Diya', status: 'present' },
      { id: '3', rollNo: '03', name: 'Kabir', status: 'A' },
      { id: '4', rollNo: '04', name: 'Meera', status: 'late' },
      { id: '5', rollNo: '05', name: 'Rohan', status: '' },
    ]);
    expect(flat.totalStudents).toBe(5);
    expect(flat.presentCount).toBe(2);
    expect(flat.absentCount).toBe(1);
    expect(flat.lateCount).toBe(1);
    expect(flat.unmarkedCount).toBe(1);
    expect(flat.attendancePercent).toBe(75);
    expect(flat.strictPresentPercent).toBe(50);

    const strict = computeAttendanceStats(
      [{ id: '1', name: 'Aarav', statuses: ['P', 'L', 'A', 'P'] }],
      { countLateAsPresent: false },
    );
    expect(strict.perStudent[0].attendancePercent).toBe(50);
  });

  it('computes elder medicine adherence schedule stats and INR formatting', () => {
    expect(computeMedicineScheduleStats([])).toEqual({
      totalMedicines: 0,
      dailyDoses: 0,
      takenCount: 0,
      remainingCount: 0,
      adherencePercent: 0,
    });

    const stats = computeMedicineScheduleStats([
      {
        id: 'm1',
        name: 'Metformin',
        slots: [
          { id: 'am', taken: true },
          { id: 'pm', taken: false },
        ],
      },
      { id: 'm2', name: 'Amlodipine', dosesPerDay: 1, takenDoses: 1 },
      { id: 'm3', name: 'Vitamin D', dosesPerDay: 2, takenDoses: 99 },
    ]);
    expect(stats).toEqual({
      totalMedicines: 3,
      dailyDoses: 5,
      takenCount: 4,
      remainingCount: 1,
      adherencePercent: 80,
    });

    expect(formatINR(1420)).toBe('₹1,420');
    expect(formatINR(125000)).toBe('₹1,25,000');
    expect(formatINR(-450)).toBe('-₹450');
  });
});

describe('M3 SpreadsheetService CSV/XLSX roundtrip', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setPrefsStorageForTests(makeMemoryStorage());
    clearWorkingSheet();
    clearRecentSheets();
  });

  it('roundtrips XLSX and CSV sheets via base64 preserving columns and updating status', () => {
    const rows = [
      { Roll: '01', Name: 'Aarav Sharma', Section: '6B', Status: 'P' },
      { Roll: '02', Name: 'Diya Patel', Section: '6B', Status: 'A' },
    ];
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Class6B');
    const xlsxB64 = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });

    const parsed = parseSpreadsheetBase64(xlsxB64, { name: 'Class6B.xlsx' });
    expect(parsed.format).toBe('xlsx');
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[1].status).toBe('A');

    parsed.rows[1].status = 'L';
    const updatedCsvB64 = serializeAttendanceToBase64(parsed, { bookType: 'csv' });
    const reparsedCsv = parseSpreadsheetBase64(updatedCsvB64, { name: 'Class6B.csv' });
    expect(reparsedCsv.format).toBe('csv');
    expect(reparsedCsv.rows[0].name).toBe('Aarav Sharma');
    expect(reparsedCsv.rows[1].status).toBe('L');
    expect(reparsedCsv.rows[1].rawRow.Section).toBe('6B');
  });

  it('imports via DocumentPicker + LegacyFS, persists to MMKV, and exports/shares locally', async () => {
    const sample = createSampleAttendanceSheet('Roster.csv', 'csv');
    const csvB64 = serializeAttendanceToBase64(sample, { bookType: 'csv' });

    DocumentPicker.getDocumentAsync.mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'file:///cache/Roster.csv', name: 'Roster.csv', mimeType: 'text/csv' }],
    });
    LegacyFS.readAsStringAsync.mockResolvedValueOnce(csvB64);

    const imported = await pickAndImportAttendanceSheet();
    expect(imported.name).toBe('Roster.csv');
    expect(imported.rows).toHaveLength(6);
    expect(getWorkingSheet()?.name).toBe('Roster.csv');
    expect(getRecentSheets()).toHaveLength(1);

    const exported = await exportWorkingSheet(imported, { bookType: 'xlsx', share: true });
    expect(exported.fileName).toBe('Roster.xlsx');
    expect(LegacyFS.writeAsStringAsync).toHaveBeenCalledWith(
      expect.stringContaining('Roster.xlsx'),
      expect.any(String),
      { encoding: 'base64' },
    );
    expect(Sharing.shareAsync).toHaveBeenCalledTimes(1);
  });

  it('throws on empty spreadsheet payload', () => {
    expect(() => parseSpreadsheetBase64('')).toThrow('empty');
  });
});

describe('M3 Screens across Light, Dark, Elder, and Kid modes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setPrefsStorageForTests(makeMemoryStorage());
    clearWorkingSheet();
    clearRecentSheets();
  });

  it('renders ProfessionToolsScreen, filters rows, and routes to M3 tools', async () => {
    const tree = await renderWithTheme(<ProfessionToolsScreen />);
    expect(collectText(tree.root.findByProps({ testID: 'professions-header-title' }))).toContain(
      'By Profession',
    );
    expect(
      tree.root.findAllByProps({ testID: 'professions-row-farmer' }).length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      tree.root.findAllByProps({ testID: 'professions-row-shop' }).length,
    ).toBeGreaterThanOrEqual(1);

    await act(async () => {
      tree.root.findByProps({ testID: 'professions-filter-farmer' }).props.onPress();
    });
    expect(tree.root.findAllByProps({ testID: 'professions-row-shop' })).toHaveLength(0);

    await act(async () => {
      tree.root.findByProps({ testID: 'professions-row-farmer' }).props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith('/farmer-companion');
  });

  it('renders FarmerCompanionScreen in Dark and Kid modes and recalculates pure JS doses', async () => {
    const darkTree = await renderWithTheme(<FarmerCompanionScreen />, {
      preference: 'dark',
      profileId: 'kid',
    });
    expect(collectText(darkTree.root.findByProps({ testID: 'farmer-urea-out' }))).toBe('90 kg');
    expect(collectText(darkTree.root.findByProps({ testID: 'farmer-water-out' }))).toBe('800 L');

    await act(async () => {
      darkTree.root.findByProps({ testID: 'farmer-area-input' }).props.onChangeText('3');
    });
    expect(collectText(darkTree.root.findByProps({ testID: 'farmer-urea-out' }))).toBe('135 kg');
    expect(collectText(darkTree.root.findByProps({ testID: 'farmer-water-out' }))).toBe('1200 L');

    await act(async () => {
      darkTree.root.findByProps({ testID: 'farmer-mark-done-btn' }).props.onPress();
    });
    expect(collectText(darkTree.root.findByProps({ testID: 'farmer-streak-title' }))).toContain(
      'Day 7 Field Streak',
    );
    expect(
      darkTree.root.findAllByProps({ testID: 'farmer-win-banner' }).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it('renders ElderMedicineScreen in Elder High Contrast mode and tracks adherence', async () => {
    const elderTree = await renderWithTheme(<ElderMedicineScreen />, {
      preference: 'light',
      profileId: 'elder',
    });
    expect(collectText(elderTree.root.findByProps({ testID: 'elder-med-daily' }))).toBe('2');
    expect(collectText(elderTree.root.findByProps({ testID: 'elder-med-taken' }))).toBe('0');
    expect(collectText(elderTree.root.findByProps({ testID: 'elder-med-adherence' }))).toBe('0%');

    await act(async () => {
      elderTree.root.findByProps({ testID: 'elder-med-take-btn' }).props.onPress();
    });
    expect(collectText(elderTree.root.findByProps({ testID: 'elder-med-taken' }))).toBe('1');
    expect(collectText(elderTree.root.findByProps({ testID: 'elder-med-adherence' }))).toBe('50%');
    expect(
      elderTree.root.findAllByProps({ testID: 'elder-med-done-banner' }).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it('renders ShopkeeperSheetScreen, sells inventory, and settles credit ledger', async () => {
    const tree = await renderWithTheme(<ShopkeeperSheetScreen />);
    expect(collectText(tree.root.findByProps({ testID: 'shopkeeper-net-profit' }))).toBe('₹1,420');
    expect(collectText(tree.root.findByProps({ testID: 'shopkeeper-total-sales' }))).toBe('₹6,850');
    expect(collectText(tree.root.findByProps({ testID: 'shopkeeper-total-udhar' }))).toBe('₹950');

    await act(async () => {
      tree.root.findByProps({ testID: 'shopkeeper-sell-rice' }).props.onPress();
    });
    expect(collectText(tree.root.findByProps({ testID: 'shopkeeper-stock-rice' }))).toBe('11 left');
    expect(collectText(tree.root.findByProps({ testID: 'shopkeeper-net-profit' }))).toBe('₹1,465');

    await act(async () => {
      tree.root.findByProps({ testID: 'shopkeeper-tab-credit' }).props.onPress();
    });
    await act(async () => {
      tree.root.findByProps({ testID: 'shopkeeper-paid-u1' }).props.onPress();
    });
    expect(collectText(tree.root.findByProps({ testID: 'shopkeeper-total-udhar' }))).toBe('₹500');
  });

  it('renders AttendanceImportScreen and imports local spreadsheets', async () => {
    const sample = createSampleAttendanceSheet('Class_8A.xlsx', 'xlsx');
    const b64 = serializeAttendanceToBase64(sample, { bookType: 'xlsx' });
    DocumentPicker.getDocumentAsync.mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'file:///cache/Class_8A.xlsx', name: 'Class_8A.xlsx' }],
    });
    LegacyFS.readAsStringAsync.mockResolvedValueOnce(b64);

    const tree = await renderWithTheme(<AttendanceImportScreen />);
    expect(collectText(tree.root.findByProps({ testID: 'att-import-header-title' }))).toBe(
      'Attendance Tracker',
    );

    await act(async () => {
      await tree.root.findByProps({ testID: 'att-import-upload-btn' }).props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith('/attendance-tracker');
    expect(getWorkingSheet()?.name).toBe('Class_8A.xlsx');
  });

  it('renders AttendanceTrackerScreen, marks P/A/L, filters search, and exports locally', async () => {
    const sheet = createSampleAttendanceSheet('Grade_6B_Attendance.xlsx', 'xlsx');
    const tree = await renderWithTheme(<AttendanceTrackerScreen initialSheet={sheet} />);

    expect(collectText(tree.root.findByProps({ testID: 'att-tracker-count-present' }))).toBe('4');
    expect(collectText(tree.root.findByProps({ testID: 'att-tracker-count-absent' }))).toBe('1');
    expect(collectText(tree.root.findByProps({ testID: 'att-tracker-count-late' }))).toBe('1');

    await act(async () => {
      tree.root.findByProps({ testID: 'att-btn-01-A' }).props.onPress();
    });
    expect(collectText(tree.root.findByProps({ testID: 'att-tracker-count-present' }))).toBe('3');
    expect(collectText(tree.root.findByProps({ testID: 'att-tracker-count-absent' }))).toBe('2');

    await act(async () => {
      tree.root.findByProps({ testID: 'att-tracker-search' }).props.onChangeText('Sana');
    });
    expect(tree.root.findAllByProps({ testID: 'att-row-01' })).toHaveLength(0);
    expect(tree.root.findAllByProps({ testID: 'att-row-06' }).length).toBeGreaterThanOrEqual(1);

    await act(async () => {
      tree.root.findByProps({ testID: 'att-tracker-all-present' }).props.onPress();
    });
    expect(collectText(tree.root.findByProps({ testID: 'att-tracker-count-present' }))).toBe('6');
    expect(collectText(tree.root.findByProps({ testID: 'att-tracker-percent' }))).toBe('100%');

    await act(async () => {
      await tree.root.findByProps({ testID: 'att-tracker-done-btn' }).props.onPress();
    });
    expect(LegacyFS.writeAsStringAsync).toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith('/attendance-import');
  });
});
