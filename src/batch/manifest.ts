/**
 * Манифесты и резервные копии пакетной обработки (RFC 0001, Фаза 7).
 *
 * Бэкапы — в системном tmp (не в vault, не в синхронизации):
 *   <tmp>/rutypograph-ob-backups/<id>.json      — манифест
 *   <tmp>/rutypograph-ob-backups/<id>/<path>    — копии «до»
 *
 * Retention: N последних операций и лимит объёма; старые удаляются.
 */
// Node.js-модули — через require(), а не статический import: ревью каталога
// Obsidian помечает статические импорты встроенных модулей как несовместимые
// с мобильными. Пакетная обработка — desktop-only; этот модуль подгружается
// динамически под Platform.isDesktopApp (см. main.ts).
const { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } =
	require('fs') as typeof import('fs');
const { dirname, join } = require('path') as typeof import('path');
const { tmpdir } = require('os') as typeof import('os');
import type { BatchManifest } from './types';

export function defaultBackupRoot(): string {
	return join(tmpdir(), 'rutypograph-ob-backups');
}

function manifestPath(root: string, id: string): string {
	return join(root, `${id}.json`);
}

function backupDir(root: string, id: string): string {
	return join(root, id);
}

export function writeManifest(manifest: BatchManifest, root = defaultBackupRoot()): void {
	mkdirSync(root, { recursive: true });
	writeFileSync(manifestPath(root, manifest.id), JSON.stringify(manifest, null, 2), 'utf8');
}

export function writeBackup(id: string, path: string, content: string, root = defaultBackupRoot()): void {
	const full = join(backupDir(root, id), path);
	mkdirSync(dirname(full), { recursive: true });
	writeFileSync(full, content, 'utf8');
}

export function readBackup(id: string, path: string, root = defaultBackupRoot()): string | null {
	const full = join(backupDir(root, id), path);
	if (!existsSync(full)) return null;
	return readFileSync(full, 'utf8');
}

/** Манифесты, свежие сверху. */
export function listManifests(root = defaultBackupRoot()): BatchManifest[] {
	if (!existsSync(root)) return [];
	const manifests: BatchManifest[] = [];
	for (const name of readdirSync(root)) {
		if (!name.endsWith('.json')) continue;
		try {
			manifests.push(JSON.parse(readFileSync(join(root, name), 'utf8')) as BatchManifest);
		} catch {
			/* повреждённый манифест игнорируем */
		}
	}
	return manifests.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function readManifest(id: string, root = defaultBackupRoot()): BatchManifest | null {
	const path = manifestPath(root, id);
	if (!existsSync(path)) return null;
	try {
		return JSON.parse(readFileSync(path, 'utf8')) as BatchManifest;
	} catch {
		return null;
	}
}

function dirSize(dir: string): number {
	let total = 0;
	for (const name of readdirSync(dir)) {
		const full = join(dir, name);
		const stat = statSync(full);
		total += stat.isDirectory() ? dirSize(full) : stat.size;
	}
	return total;
}

export function backupRootSize(root = defaultBackupRoot()): number {
	return existsSync(root) ? dirSize(root) : 0;
}

/** Удаляет старые операции: оставляет не больше `maxRuns` и `maxBytes`. */
export function pruneManifests(
	maxRuns = 5,
	maxBytes = 50 * 1024 * 1024,
	root = defaultBackupRoot()
): void {
	if (!existsSync(root)) return;
	const manifests = listManifests(root);

	const remove = (id: string): void => {
		rmSync(manifestPath(root, id), { force: true });
		rmSync(backupDir(root, id), { recursive: true, force: true });
	};

	// 1. Ограничение по количеству запусков.
	for (const manifest of manifests.slice(maxRuns)) remove(manifest.id);

	// 2. Ограничение по объёму (удаляем самые старые).
	let remaining = listManifests(root);
	let size = backupRootSize(root);
	while (size > maxBytes && remaining.length > 0) {
		const oldest = remaining.pop();
		if (!oldest) break;
		remove(oldest.id);
		size = backupRootSize(root);
	}
}

export function clearManifests(root = defaultBackupRoot()): void {
	rmSync(root, { recursive: true, force: true });
}
