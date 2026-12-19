import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const backendDir = path.resolve('backend');
const candidates = [
  path.join(backendDir, '.venv', 'Scripts', 'pytest.exe'),
  path.join(backendDir, '.venv', 'bin', 'pytest'),
  'pytest',
];

const pytestBin = candidates.find((candidate) => candidate === 'pytest' || existsSync(candidate));
if (!pytestBin) {
  console.error('Could not find pytest executable.');
  process.exit(1);
}

const result = spawnSync(pytestBin, ['-q', 'tests/test_contracts.py'], {
  cwd: backendDir,
  env: { ...process.env, ENV: process.env.ENV || 'test' },
  stdio: 'inherit',
  shell: process.platform === 'win32' && pytestBin === 'pytest',
});

if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}
process.exit(result.status ?? 1);
