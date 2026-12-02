import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

try {
  process.umask(0o022);
} catch {
  // Ignore on platforms where umask is unsupported.
}

const VALID_OUTPUT_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

const GATE_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function ensureDirReadable(dirPath: string): void {
  mkdirSync(dirPath, { recursive: true, mode: 0o755 });
  try {
    chmodSync(dirPath, 0o755);
  } catch {
    // Windows or mount points may ignore POSIX mode bits.
  }
}

function writeReadableFile(destPath: string, data: Uint8Array): void {
  writeFileSync(destPath, data, { mode: 0o644 });
  try {
    chmodSync(destPath, 0o644);
  } catch {
    // Windows may ignore POSIX mode bits.
  }
}

function clearOutputChildren(outputDir: string): void {
  if (!existsSync(outputDir)) {
    mkdirSync(outputDir, { recursive: true, mode: 0o755 });
    return;
  }
  const existing = readdirSync(outputDir);
  existing.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  for (const entryName of existing) {
    rmSync(join(outputDir, entryName), { recursive: true, force: true });
  }
}

function copyCleanDirectory(sourceDir: string, targetDir: string): void {
  ensureDirReadable(targetDir);
  if (!existsSync(sourceDir)) {
    throw new Error(`Missing required repository directory: ${sourceDir}`);
  }
  const entries = readdirSync(sourceDir, { withFileTypes: true });
  entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

  for (const entry of entries) {
    if (entry.name.startsWith('.')) {
      continue;
    }
    if (!VALID_OUTPUT_NAME.test(entry.name)) {
      throw new Error(`Invalid output filename "${entry.name}" in ${sourceDir}`);
    }
    const srcPath = join(sourceDir, entry.name);
    const dstPath = join(targetDir, entry.name);
    const stat = lstatSync(srcPath);
    if (stat.isDirectory()) {
      copyCleanDirectory(srcPath, dstPath);
    } else if (stat.isFile()) {
      writeReadableFile(dstPath, readFileSync(srcPath));
    } else {
      throw new Error(`Unsupported special file or symlink at ${srcPath}`);
    }
  }
}

function main(): void {
  const repoRoot = fileURLToPath(new URL('.', import.meta.url));
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

  clearOutputChildren(outputDir);
  copyCleanDirectory(join(repoRoot, 'game'), join(outputDir, 'game'));
  copyCleanDirectory(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'));

  const dossierBytes = buildDossier(outputDir, GATE_CAPS);
  writeReadableFile(join(outputDir, 'dossier.json'), dossierBytes);
}

try {
  main();
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`Dossier validation failed (${err.limit ?? 'input'}): ${err.message}`);
  } else {
    console.error(err instanceof Error ? err.message : String(err));
  }
  process.exitCode = 1;
}
