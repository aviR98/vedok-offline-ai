const fs = require('fs');
const os = require('os');
const path = require('path');

const {
  applyManifestNoBackup,
  writeBackupXmlFiles,
  DATA_EXTRACTION_RULES_XML,
  BACKUP_RULES_XML,
} = require('../plugins/withNoBackup');

describe('withNoBackup config plugin', () => {
  it('sets android:allowBackup=false and backup rule attributes on application', () => {
    const manifest = { manifest: { application: [{ $: { 'android:name': '.MainApplication' } }] } };
    applyManifestNoBackup(manifest);
    expect(manifest.manifest.application[0].$).toMatchObject({
      'android:allowBackup': 'false',
      'android:dataExtractionRules': '@xml/data_extraction_rules',
      'android:fullBackupContent': '@xml/backup_rules',
      'android:usesCleartextTraffic': 'false',
    });
  });

  it('writes data_extraction_rules.xml and backup_rules.xml', () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'vedok-nobackup-'));
    try {
      writeBackupXmlFiles(tmpRoot);
      const xmlDir = path.join(tmpRoot, 'app', 'src', 'main', 'res', 'xml');
      expect(fs.readFileSync(path.join(xmlDir, 'data_extraction_rules.xml'), 'utf8')).toBe(
        DATA_EXTRACTION_RULES_XML,
      );
      expect(fs.readFileSync(path.join(xmlDir, 'backup_rules.xml'), 'utf8')).toBe(BACKUP_RULES_XML);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});
