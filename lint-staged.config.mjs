import { existsSync } from 'node:fs';
import path from 'node:path';

const q = (arg) => JSON.stringify(arg);

function subprojectCmd(dir, bin, args, files) {
  const relFiles = files.map((file) => q(path.relative(dir, file))).join(' ');
  const prefix = args.length ? `${args.join(' ')} ` : '';
  return `node scripts/lint_subproject.mjs ${dir} ${bin} ${prefix}${relFiles}`;
}

export default {
  'backend/**/*.py': (files) => {
    const ruff = existsSync('backend/.venv/bin/ruff') ? 'backend/.venv/bin/ruff' : 'ruff';
    const quoted = files.map(q).join(' ');
    return [`${ruff} check --fix ${quoted}`, `${ruff} format --check ${quoted}`];
  },
  'mobile/**/*.{js,jsx}': (files) => [
    subprojectCmd('mobile', 'eslint', [], files),
    subprojectCmd('mobile', 'prettier', ['--check'], files),
  ],
  'web/**/*.{ts,tsx}': (files) => [
    subprojectCmd('web', 'eslint', [], files),
    subprojectCmd('web', 'prettier', ['--check'], files),
  ],
};
