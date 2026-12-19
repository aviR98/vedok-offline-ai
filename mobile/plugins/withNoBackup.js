const fs = require('fs');
const path = require('path');
const { withAndroidManifest, withDangerousMod } = require('@expo/config-plugins');

const DATA_EXTRACTION_RULES_XML = `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
  <cloud-backup disableIfNoEncryptionCapabilities="true">
    <exclude domain="root" path="." />
    <exclude domain="file" path="." />
    <exclude domain="database" path="." />
    <exclude domain="sharedpref" path="." />
    <exclude domain="external" path="." />
  </cloud-backup>
  <device-transfer>
    <exclude domain="root" path="." />
    <exclude domain="file" path="." />
    <exclude domain="database" path="." />
    <exclude domain="sharedpref" path="." />
    <exclude domain="external" path="." />
  </device-transfer>
</data-extraction-rules>
`;

const BACKUP_RULES_XML = `<?xml version="1.0" encoding="utf-8"?>
<full-backup-content>
  <exclude domain="root" path="." />
  <exclude domain="file" path="." />
  <exclude domain="database" path="." />
  <exclude domain="sharedpref" path="." />
  <exclude domain="external" path="." />
</full-backup-content>
`;

function applyManifestNoBackup(androidManifest) {
  const application = androidManifest?.manifest?.application?.[0];
  if (!application) {
    throw new Error('withNoBackup: Missing <application> element in AndroidManifest.xml');
  }
  application.$ = {
    ...application.$,
    'android:allowBackup': 'false',
    'android:dataExtractionRules': '@xml/data_extraction_rules',
    'android:fullBackupContent': '@xml/backup_rules',
    'android:usesCleartextTraffic': 'false',
  };
  return androidManifest;
}

function writeBackupXmlFiles(androidRoot) {
  const xmlDir = path.join(androidRoot, 'app', 'src', 'main', 'res', 'xml');
  fs.mkdirSync(xmlDir, { recursive: true });
  fs.writeFileSync(
    path.join(xmlDir, 'data_extraction_rules.xml'),
    DATA_EXTRACTION_RULES_XML,
    'utf8',
  );
  fs.writeFileSync(path.join(xmlDir, 'backup_rules.xml'), BACKUP_RULES_XML, 'utf8');
}

function withNoBackup(config) {
  config = withAndroidManifest(config, (cfg) => {
    applyManifestNoBackup(cfg.modResults);
    return cfg;
  });

  config = withDangerousMod(config, [
    'android',
    (cfg) => {
      writeBackupXmlFiles(cfg.modRequest.platformProjectRoot);
      return cfg;
    },
  ]);

  return config;
}

module.exports = withNoBackup;
module.exports.applyManifestNoBackup = applyManifestNoBackup;
module.exports.writeBackupXmlFiles = writeBackupXmlFiles;
module.exports.DATA_EXTRACTION_RULES_XML = DATA_EXTRACTION_RULES_XML;
module.exports.BACKUP_RULES_XML = BACKUP_RULES_XML;
