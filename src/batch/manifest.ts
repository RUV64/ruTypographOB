/**
 * Манифесты и резервные копии пакетной обработки (RFC 0001, Фаза 7).
 *
 * Бэкапы — в системном tmp (не в vault, не в синхронизации):
 *   <tmp>/rutypograph-ob-backups/<id>.json      — манифест
 *   <tmp>/rutypograph-ob-backups/<id>/<path>    — копии «до»
 *
 * Retention: N последних операций и лимит объёма; старые удаляются.
 *
 * Node.js доступен только в десктоп-приложении Obsidian, поэтому к встроенным
 * модулям обращаемся под `Platform.isDesktop` (пакетная обработка — desktop-only;
 * сам модуль импортируется динамически под `Platform.isDesktopApp` в main.ts).
 */
import { Platform } from 'obsidian';
import type { BatchManifest } from './types';

type FsModule = typeof import('fs');
type PathModule = typeof import('path');
type OsModule = typeof import('os');

let fs: FsModule;
let path: PathModule;
let os: OsModule;
if (Platform.isDesktop) {
	fs = require('fs') as FsModule;
	path = require('path') as PathModule;
	os = require('os') as OsModule;
} else {
	throw new Error('Batch processing is available on desktop only.');
}

const { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } = fs;
const { tmpdir } = os;

export function defaultBackupRoot(): string {
	return path.join(tmpdir(), 'rutypograph-ob-backups');
}

function manifestPath(root: string, id: string): string {
	return path.join(root, `${id}.json`);
}

function backupDir(root: string, id: string): string {
	return path.join(root, id);
}

export function writeManifest(manifest: BatchManifest, root = defaultBackupRoot()): void {
	mkdirSync(root, { recursive: true });
	writeFileSync(manifestPath(root, manifest.id), JSON.stringify(manifest, null, 2), 'utf8');
}

export function writeBackup(id: string, filePath: string, content: string, root = defaultBackupRoot()): void {
	const full = path.join(backupDir(root, id), filePath);
	mkdirSync(path.dirname(full), { recursive: true });
	writeFileSync(full, content, 'utf8');
}

export function readBackup(id: string, filePath: string, root = defaultBackupRoot()): string | null {
	const full = path.join(backupDir(root, id), filePath);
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
			manifests.push(JSON.parse(readFileSync(path.join(root, name), 'utf8')) as BatchManifest);
		} catch {
			/* повреждённый манифест игнорируем */
		}
	}
	return manifests.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function readManifest(id: string, root = defaultBackupRoot()): BatchManifest | null {
	const file = manifestPath(root, id);
	if (!existsSync(file)) return null;
	try {
		return JSON.parse(readFileSync(file, 'utf8')) as BatchManifest;
	} catch {
		return null;
	}
}

function dirSize(dir: string): number {
	let total = 0;
	for (const name of readdirSync(dir)) {
		const full = path.join(dir, name);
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
