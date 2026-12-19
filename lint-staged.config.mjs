import { existsSync } from 'node:fs';
import path from 'node:path';

const q = (arg) => JSON.stringify(arg);

function subprojectCmd(dir, bin, args, files) {
  const relFiles = files.map((file) => q(path.relative(dir, file))).join(' ');
  const prefix = args.length ? `${args.join(' ')} ` : '';
  return `node scripts/lint_subproject.mjs ${dir} ${bin} ${prefix}${relFiles}`;
}

function backendPython() {
  if (existsSync('backend/.venv/Scripts/python.exe')) return 'backend/.venv/Scripts/python.exe';
  if (existsSync('backend/.venv/bin/python')) return 'backend/.venv/bin/python';
  return 'python3';
}

function backendRuff() {
  if (existsSync('backend/.venv/Scripts/ruff.exe')) return 'backend/.venv/Scripts/ruff.exe';
  if (existsSync('backend/.venv/bin/ruff')) return 'backend/.venv/bin/ruff';
  return 'ruff';
}

export default {
  'backend/**/*.py': (files) => {
    const ruff = backendRuff();
    const quoted = files.map(q).join(' ');
    return [`${ruff} check --fix ${quoted}`, `${ruff} format --check ${quoted}`];
  },
  'backend/app/data/*.json': (files) => {
    const py = backendPython();
    const cmds = [];
    for (const file of files) {
      const base = path.basename(file);
      if (base === 'manifest.json' || base === 'packs.json') {
        cmds.push(
          `${py} -c "import subprocess, sys; sys.exit(subprocess.call([sys.executable, '-m', 'scripts.sign_manifest', 'verify', '--input', 'app/data/${base}', '--pubkey', 'app/data/public_keys.json'], cwd='backend'))"`,
        );
      } else {
        cmds.push(
          `${py} -c "import json, sys; json.load(open(sys.argv[1], encoding='utf-8'))" ${q(file)}`,
        );
      }
    }
    return cmds;
  },
  'mobile/**/*.{js,jsx,ts,tsx,mjs}': (files) => [
    subprojectCmd('mobile', 'eslint', [], files),
    subprojectCmd('mobile', 'prettier', ['--check'], files),
  ],
  'web/**/*.{ts,tsx}': (files) => [
    subprojectCmd('web', 'eslint', [], files),
    subprojectCmd('web', 'prettier', ['--check'], files),
    'node scripts/lint_subproject.mjs web tsc --noEmit',
  ],
};
