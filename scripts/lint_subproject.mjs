import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const [, , dir, bin, ...rest] = process.argv;
if (!dir || !bin) {
  console.error('Usage: node scripts/lint_subproject.mjs <dir> <bin> [args...]');
  process.exit(1);
}

const isWindows = process.platform === 'win32';
const binName = isWindows && !bin.toLowerCase().endsWith('.cmd') ? `${bin}.cmd` : bin;
const binPath = path.resolve(dir, 'node_modules', '.bin', binName);

if (!existsSync(binPath)) {
  console.error(`Missing executable: ${binPath} (run npm ci inside ${dir})`);
  process.exit(1);
}

const result = spawnSync(binPath, rest, {
  cwd: dir,
  stdio: 'inherit',
  shell: isWindows,
});
if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}
process.exit(result.status ?? 1);
