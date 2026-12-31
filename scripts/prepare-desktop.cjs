const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const posRoot = path.resolve(__dirname, '..');
const apiRoot = path.resolve(posRoot, '..', 'mercerie-api');
const stagingRoot = path.join(posRoot, 'desktop-staging');
const stagingApi = path.join(stagingRoot, 'api');
const stagingWeb = path.join(stagingRoot, 'web');
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function run(command, args, cwd) {
  const result = spawnSync(command, args, {
    cwd,
    stdio: 'inherit',
    env: process.env,
    shell: process.platform === 'win32',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`Échec de "${command} ${args.join(' ')}" (code ${result.status})`);
  }
}

function dirSize(dir) {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    total += entry.isDirectory() ? dirSize(full) : fs.statSync(full).size;
  }
  return total;
}

function main() {
  console.log('[desktop] Nettoyage de desktop-staging...');
  fs.rmSync(stagingRoot, { recursive: true, force: true });
  fs.mkdirSync(stagingApi, { recursive: true });
  fs.mkdirSync(stagingWeb, { recursive: true });

  console.log('[desktop] Build de l’API NestJS...');
  run(npmCmd, ['run', 'build'], apiRoot);
  fs.cpSync(path.join(apiRoot, 'dist'), path.join(stagingApi, 'dist'), { recursive: true });
  fs.copyFileSync(path.join(apiRoot, 'package.json'), path.join(stagingApi, 'package.json'));
  fs.copyFileSync(path.join(apiRoot, 'package-lock.json'), path.join(stagingApi, 'package-lock.json'));

  console.log('[desktop] Installation des dépendances API de production...');
  run(
    npmCmd,
    ['ci', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund'],
    stagingApi,
  );

  const sqlWasm = path.join(stagingApi, 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
  if (!fs.existsSync(sqlWasm)) {
    throw new Error(`Fichier WASM sql.js introuvable après installation : ${sqlWasm}`);
  }

  console.log('[desktop] Build de production Angular...');
  run(npmCmd, ['run', 'build:prod'], posRoot);
  const browserDist = path.join(posRoot, 'dist', 'mercerie-pos', 'browser');
  if (!fs.existsSync(path.join(browserDist, 'index.html'))) {
    throw new Error(`Build Angular introuvable : ${browserDist}`);
  }
  fs.cpSync(browserDist, stagingWeb, { recursive: true });

  const apiMb = (dirSize(stagingApi) / 1024 / 1024).toFixed(1);
  const webMb = (dirSize(stagingWeb) / 1024 / 1024).toFixed(1);
  console.log(`[desktop] Prêt : API ${apiMb} Mo, interface ${webMb} Mo dans ${stagingRoot}`);
}

try {
  main();
} catch (err) {
  console.error('[desktop] Échec :', err.message || err);
  process.exit(1);
}
