import fs from 'fs';
import path from 'path';

import { LANGUAGES, LOCALES } from '../src/i18n';

const EXPECTED_CODES = ['en', 'hi', 'bn', 'ta', 'mr', 'te', 'kn', 'es', 'fr', 'ar', 'sw'];

function flattenLocale(obj, prefix = '') {
  const result = {};
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(result, flattenLocale(value, fullKey));
    } else {
      result[fullKey] = value;
    }
  }
  return result;
}

function extractVars(template) {
  return [...template.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();
}

describe('11-locale i18n deep parity and interpolation integrity', () => {
  const enFlat = flattenLocale(LOCALES.en);
  const enKeys = Object.keys(enFlat).sort();

  it('registers all 11 expected locales', () => {
    expect(LANGUAGES.map((item) => item.code)).toEqual(EXPECTED_CODES);
    expect(Object.keys(LOCALES).sort()).toEqual([...EXPECTED_CODES].sort());
    expect(enKeys.length).toBeGreaterThanOrEqual(80);
  });

  it('maintains identical flattened key sets, interpolation tokens, and non-empty strings', () => {
    for (const code of EXPECTED_CODES) {
      const flat = flattenLocale(LOCALES[code]);
      const keys = Object.keys(flat).sort();

      expect(keys).toEqual(enKeys);

      for (const key of enKeys) {
        const value = flat[key];
        expect(typeof value).toBe('string');
        expect(value.trim().length).toBeGreaterThan(0);
        expect(value).toBe(value.trim());

        const stripped = value.replace(/\{\{\w+\}\}/g, '');
        expect(stripped).not.toMatch(/[{}]/);

        expect(extractVars(value)).toEqual(extractVars(enFlat[key]));
      }
    }
  });

  it('uses RTL punctuation in Arabic and leaves no stale native-review markers', () => {
    const arFlat = flattenLocale(LOCALES.ar);
    for (const value of Object.values(arFlat)) {
      const stripped = value.replace(/\{\{\w+\}\}/g, '');
      expect(stripped).not.toMatch(/[,;?]/);
    }

    const localesDir = path.join(path.dirname(require.resolve('../src/i18n')), 'locales');
    for (const code of EXPECTED_CODES) {
      if (code === 'en') continue;
      const source = fs.readFileSync(path.join(localesDir, `${code}.js`), 'utf8');
      expect(source).not.toContain('// needs native review');
    }
  });
});
