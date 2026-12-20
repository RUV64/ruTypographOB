#!/usr/bin/env node
/**
 * Генератор тела релиза из CHANGELOG.md (релиз 3.0, §7 — дистрибуция).
 *
 * Берёт секцию `## [<version>]` и пишет `release/notes.md`, который
 * release-workflow подставляет в тело GitHub/GitLab-релиза.
 *
 * Запуск: pnpm run release:notes [<version>]
 */
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// pnpm передаёт `--` как обычный аргумент (npm его отбрасывает) — пропускаем его.
const arg = process.argv.slice(2).find((a) => a !== '--');
const version = (arg || JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8')).version).trim();

const lines = readFileSync(join(root, 'CHANGELOG.md'), 'utf8').split('\n');
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const headerRe = new RegExp(`^## \\[${escape(version)}\\]`);

const start = lines.findIndex((line) => headerRe.test(line));
if (start < 0) {
	console.error(`В CHANGELOG.md нет секции для версии ${version}`);
	process.exit(1);
}

let end = lines.findIndex((line, index) => index > start && line.startsWith('## ['));
if (end < 0) end = lines.length;

const body = lines.slice(start + 1, end).join('\n').trim();
mkdirSync(join(root, 'release'), { recursive: true });
const out = join(root, 'release', 'notes.md');
writeFileSync(out, `# ruTypographOB ${version}\n\n${body}\n`, 'utf8');
console.log(`[release:notes] ${version} → ${out}`);
