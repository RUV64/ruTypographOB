/**
 * Откат пакетной обработки (RFC 0001, Фаза 7).
 *
 * Восстанавливает файлы из резервных копий в tmp. Файлы, изменённые вручную
 * после обработки (sha не совпадает с afterSha), пропускаются, если не
 * передан `force: true`.
 *
 * Чтение/запись передаются вызывающим кодом. Node.js (crypto) доступен только
 * в десктоп-приложении — обращаемся под `Platform.isDesktop` (см. manifest.ts).
 */
import { Platform } from 'obsidian';
import type { BatchManifest } from './types';
import { readBackup } from './manifest';

type CryptoModule = typeof import('node:crypto');

let crypto: CryptoModule;
if (Platform.isDesktop) {
	crypto = require('node:crypto') as CryptoModule;
} else {
	throw new Error('Batch processing is available on desktop only.');
}

export interface RollbackIO {
	read(path: string): Promise<string>;
	write(path: string, content: string): Promise<void>;
}

export interface RollbackResult {
	restored: string[];
	skipped: string[];
	missing: string[];
}

export function sha256(text: string): string {
	return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

export async function rollbackManifest(
	manifest: BatchManifest,
	io: RollbackIO,
	options: { force?: boolean; backupRoot?: string } = {}
): Promise<RollbackResult> {
	const result: RollbackResult = { restored: [], skipped: [], missing: [] };

	for (const file of manifest.files) {
		const backup = readBackup(manifest.id, file.path, options.backupRoot);
		if (backup === null) {
			result.missing.push(file.path);
			continue;
		}

		if (!options.force) {
			let current: string;
			try {
				current = await io.read(file.path);
			} catch {
				result.missing.push(file.path);
				continue;
			}
			// Файл правили вручную после обработки — не затираем.
			if (sha256(current) !== file.afterSha) {
				result.skipped.push(file.path);
				continue;
			}
		}

		await io.write(file.path, backup);
		result.restored.push(file.path);
	}

	return result;
}
