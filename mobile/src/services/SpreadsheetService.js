import * as DocumentPicker from 'expo-document-picker';
import * as LegacyFS from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as XLSX from '@e965/xlsx';

import { getPrefsStorage } from '../storage/mmkv';
import { normalizeAttendanceStatus } from '../utils/fieldMath';

export const WORKING_SHEET_KEY = 'attendance_working_sheet_json';
export const RECENT_SHEETS_KEY = 'attendance_recent_sheets_json';
export const MAX_RECENT_SHEETS = 5;

export const SPREADSHEET_MIME_TYPES = Object.freeze([
  'text/csv',
  'text/comma-separated-values',
  'application/csv',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
]);

const fallbackMap = new Map();

function readStorage(key) {
  try {
    const storage = getPrefsStorage();
    if (storage && typeof storage.getString === 'function') {
      return storage.getString(key);
    }
  } catch {
    // Fallback to in-memory map if MMKV is unavailable.
  }
  return fallbackMap.get(key);
}

function writeStorage(key, value) {
  try {
    const storage = getPrefsStorage();
    if (storage && typeof storage.set === 'function') {
      storage.set(key, value);
    }
  } catch {
    // Fallback below.
  }
  fallbackMap.set(key, value);
}

function removeStorage(key) {
  try {
    const storage = getPrefsStorage();
    if (storage && typeof storage.remove === 'function') {
      storage.remove(key);
    }
  } catch {
    // Fallback below.
  }
  fallbackMap.delete(key);
}

export function detectSpreadsheetFormat(nameOrUri = '', mimeType = '') {
  const lowerName = String(nameOrUri).split('?')[0].toLowerCase();
  const lowerMime = String(mimeType).toLowerCase();
  if (lowerName.endsWith('.csv') || lowerMime.includes('csv')) {
    return 'csv';
  }
  return 'xlsx';
}

function findColumnKey(headers, candidates) {
  const lowerMap = new Map();
  headers.forEach((h) => {
    lowerMap.set(String(h).trim().toLowerCase(), h);
  });
  for (const candidate of candidates) {
    const match = lowerMap.get(candidate.toLowerCase());
    if (match !== undefined) return match;
  }
  for (const h of headers) {
    const norm = String(h).trim().toLowerCase();
    if (candidates.some((c) => norm.includes(c.toLowerCase()))) {
      return h;
    }
  }
  return null;
}

/**
 * Parses a base64-encoded .xlsx or .csv workbook into normalized attendance rows.
 */
export function parseSpreadsheetBase64(base64Content, metadata = {}) {
  if (!base64Content || typeof base64Content !== 'string') {
    throw new Error('Spreadsheet file appears to be empty.');
  }
  const format = detectSpreadsheetFormat(metadata.name || metadata.uri, metadata.mimeType);
  const workbook = XLSX.read(base64Content, { type: 'base64' });
  const sheetName = workbook.SheetNames?.[0] || 'Attendance';
  const worksheet = workbook.Sheets?.[sheetName];
  if (!worksheet) {
    throw new Error('No worksheet found inside this file.');
  }

  const rawRows = XLSX.utils.sheet_to_json(worksheet, { defval: '' });
  const headers = rawRows.length > 0 ? Object.keys(rawRows[0]) : ['Roll', 'Name', 'Status'];

  const rollKey = findColumnKey(headers, ['roll', 'roll no', 'rollno', 's.no', 'id', '#']);
  const nameKey = findColumnKey(headers, ['name', 'student', 'student name', 'member', 'attendee']);
  const statusKey =
    (metadata.dateColumn && headers.includes(metadata.dateColumn) ? metadata.dateColumn : null) ||
    findColumnKey(headers, ['status', 'attendance', 'present', 'today']) ||
    (headers.length >= 3 ? headers[headers.length - 1] : 'Status');

  const rows = rawRows.map((raw, idx) => {
    const rollVal = rollKey ? String(raw[rollKey] ?? '').trim() : '';
    const rollNo = rollVal || String(idx + 1).padStart(2, '0');
    const nameVal = nameKey ? String(raw[nameKey] ?? '').trim() : '';
    const name = nameVal || `Student ${idx + 1}`;
    const status = normalizeAttendanceStatus(raw[statusKey]);
    return {
      id: `${rollNo}-${idx}`,
      rollNo,
      name,
      status: status === 'U' ? 'P' : status,
      rawRow: { ...raw },
    };
  });

  return {
    id: metadata.id || `sheet-${Date.now()}`,
    name: metadata.name || (format === 'csv' ? 'Attendance.csv' : 'Attendance.xlsx'),
    uri: metadata.uri || null,
    format,
    sheetName,
    headers,
    rollKey: rollKey || 'Roll',
    nameKey: nameKey || 'Name',
    statusKey: statusKey || 'Status',
    dateLabel: metadata.dateLabel || 'Dec 19, 2026',
    updatedAt: Date.now(),
    rows,
  };
}

/**
 * Serializes a working attendance sheet object back to base64 (.xlsx or .csv).
 */
export function serializeAttendanceToBase64(sheet, options = {}) {
  if (!sheet || !Array.isArray(sheet.rows)) {
    throw new Error('No attendance sheet data to export.');
  }
  const bookType = options.bookType || (sheet.format === 'csv' ? 'csv' : 'xlsx');
  const rollKey = sheet.rollKey || 'Roll';
  const nameKey = sheet.nameKey || 'Name';
  const statusKey = sheet.statusKey || 'Status';

  const exportRows = sheet.rows.map((row) => {
    const base = row.rawRow && typeof row.rawRow === 'object' ? { ...row.rawRow } : {};
    if (base[rollKey] === undefined || base[rollKey] === '') {
      base[rollKey] = row.rollNo;
    }
    if (base[nameKey] === undefined || base[nameKey] === '') {
      base[nameKey] = row.name;
    }
    base[statusKey] = normalizeAttendanceStatus(row.status);
    return base;
  });

  const worksheet = XLSX.utils.json_to_sheet(exportRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheet.sheetName || 'Attendance');
  return XLSX.write(workbook, { type: 'base64', bookType });
}

export function getWorkingSheet() {
  const raw = readStorage(WORKING_SHEET_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && Array.isArray(parsed.rows) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveWorkingSheet(sheet) {
  if (!sheet) return null;
  const payload = {
    ...sheet,
    updatedAt: Date.now(),
  };
  writeStorage(WORKING_SHEET_KEY, JSON.stringify(payload));
  saveRecentSheet(payload);
  return payload;
}

export function clearWorkingSheet() {
  removeStorage(WORKING_SHEET_KEY);
}

export function getRecentSheets() {
  const raw = readStorage(RECENT_SHEETS_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRecentSheet(sheet) {
  if (!sheet || !sheet.name) return [];
  const summary = {
    id: sheet.id || sheet.name,
    name: sheet.name,
    uri: sheet.uri || null,
    format: sheet.format || detectSpreadsheetFormat(sheet.name),
    studentCount: Array.isArray(sheet.rows) ? sheet.rows.length : sheet.studentCount || 0,
    updatedAt: sheet.updatedAt || Date.now(),
    sourceLabel: sheet.sourceLabel || 'Direct write',
  };
  const existing = getRecentSheets().filter((item) => item.name !== summary.name);
  const next = [summary, ...existing].slice(0, MAX_RECENT_SHEETS);
  writeStorage(RECENT_SHEETS_KEY, JSON.stringify(next));
  return next;
}

export function clearRecentSheets() {
  removeStorage(RECENT_SHEETS_KEY);
}

export function createSampleAttendanceSheet(name = 'Grade_6B_Attendance.xlsx', format = 'xlsx') {
  return {
    id: `sample-${name}`,
    name,
    uri: null,
    format,
    sheetName: 'Attendance',
    headers: ['Roll', 'Name', 'Status'],
    rollKey: 'Roll',
    nameKey: 'Name',
    statusKey: 'Status',
    dateLabel: 'Dec 19, 2026',
    updatedAt: Date.now(),
    rows: [
      { id: '01', rollNo: '01', name: 'Aarav Sharma', status: 'P' },
      { id: '02', rollNo: '02', name: 'Diya Patel', status: 'P' },
      { id: '03', rollNo: '03', name: 'Kabir Verma', status: 'A' },
      { id: '04', rollNo: '04', name: 'Meera Nair', status: 'L' },
      { id: '05', rollNo: '05', name: 'Rohan Gupta', status: 'P' },
      { id: '06', rollNo: '06', name: 'Sana Khan', status: 'P' },
    ],
  };
}

export async function importAttendanceSheetFromUri({ uri, name, mimeType } = {}) {
  if (!uri) {
    throw new Error('No file URI provided.');
  }
  const base64 = await LegacyFS.readAsStringAsync(uri, { encoding: 'base64' });
  const parsed = parseSpreadsheetBase64(base64, { uri, name, mimeType });
  return saveWorkingSheet(parsed);
}

export async function pickAndImportAttendanceSheet() {
  const result = await DocumentPicker.getDocumentAsync({
    type: SPREADSHEET_MIME_TYPES,
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result?.canceled || !Array.isArray(result?.assets) || result.assets.length === 0) {
    return null;
  }
  const asset = result.assets[0];
  return importAttendanceSheetFromUri({
    uri: asset.uri,
    name: asset.name,
    mimeType: asset.mimeType,
  });
}

function buildExportFilename(baseName, bookType) {
  const clean = String(baseName || 'Attendance')
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_');
  return `${clean}.${bookType}`;
}

export async function exportWorkingSheet(sheet, options = {}) {
  const bookType = options.bookType || (sheet?.format === 'csv' ? 'csv' : 'xlsx');
  const base64 = serializeAttendanceToBase64(sheet, { bookType });
  const fileName = options.fileName || buildExportFilename(sheet?.name, bookType);
  const dir = LegacyFS.documentDirectory || LegacyFS.cacheDirectory || 'file:///mock-documents/';
  const normalizedDir = dir.endsWith('/') ? dir : `${dir}/`;
  const outputUri = `${normalizedDir}${fileName}`;

  await LegacyFS.writeAsStringAsync(outputUri, base64, { encoding: 'base64' });

  const updated = saveWorkingSheet({
    ...sheet,
    name: fileName,
    uri: outputUri,
    format: bookType,
  });

  let shared = false;
  if (options.share && typeof Sharing.isAvailableAsync === 'function') {
    const canShare = await Sharing.isAvailableAsync();
    if (canShare && typeof Sharing.shareAsync === 'function') {
      const mimeType =
        bookType === 'csv'
          ? 'text/csv'
          : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      await Sharing.shareAsync(outputUri, {
        mimeType,
        dialogTitle: `Share ${fileName}`,
      });
      shared = true;
    }
  }

  return {
    uri: outputUri,
    fileName,
    bookType,
    base64,
    shared,
    sheet: updated,
  };
}
