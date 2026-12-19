import { spawnSync } from 'node:child_process';
import path from 'node:path';

const [, , dir, bin, ...rest] = process.argv;
if (!dir || !bin) {
  console.error('Usage: node scripts/lint_subproject.mjs <dir> <bin> [args...]');
  process.exit(1);
}

const binPath = path.resolve(dir, 'node_modules', '.bin', bin);
const result = spawnSync(binPath, rest, { cwd: dir, stdio: 'inherit' });
if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}
process.exit(result.status ?? 1);
