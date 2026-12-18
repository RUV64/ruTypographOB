/**
 * Прогон пакетной обработки папки (RFC 0001, Фаза 7).
 *
 * Только markdown; неизменённые файлы не перезаписываются; при включённых
 * бэкапах «до» сохраняется в системный tmp и пишется манифест для отката.
 *
 * Режимы: `dryRun` — только подсчёт (для предпросмотра), без записи.
 */
import { App, TFile, TFolder } from 'obsidian';
import type { TypographyMode } from '../core/settings';
import { collectMarkdownPaths, parseExcludes } from './collect';
import { pruneManifests, writeBackup, writeManifest } from './manifest';
import { errorMessage } from '../utils/errors';
import { sha256 } from './rollback';
import type { BatchFileResult, BatchManifest, BatchReport, FolderBatchOptions, ManifestFile } from './types';

export interface BatchProcessor {
	/** Преобразовать текст по режиму: новый текст + число замен. */
	process(text: string, mode: TypographyMode): { text: string; count: number };
}

export interface BatchRunHooks {
	onProgress?(done: number, total: number, path: string): void;
	/** Отмена: проверить перед каждым файлом. */
	isCancelled?(): boolean;
	dryRun?: boolean;
	maxRuns?: number;
	maxBytes?: number;
	/** Каталог бэкапов (для тестов; по умолчанию — системный tmp). */
	backupRoot?: string;
}

function manifestId(now: Date): string {
	return now.toISOString().replace(/[:.]/g, '-');
}

/**
 * Markdown-файлы внутри папки — обход дерева от самой папки.
 *
 * Не перебираем весь vault (`vault.getMarkdownFiles()`/`getFiles()`), чтобы
 * не запрашивать доступ ко всем путям vault (рекомендация ревью каталога
 * Obsidian). Достаём только выбранную папку и, если включена рекурсия, —
 * её подпапки.
 */
function markdownPathsInFolder(app: App, folder: string, recursive: boolean): string[] {
	const start = folder ? app.vault.getAbstractFileByPath(folder) : app.vault.getRoot();
	if (!(start instanceof TFolder)) return [];

	const paths: string[] = [];
	const walk = (dir: TFolder): void => {
		for (const child of dir.children) {
			if (child instanceof TFile) {
				if (child.extension === 'md') paths.push(child.path);
			} else if (recursive && child instanceof TFolder) {
				walk(child);
			}
		}
	};
	walk(start);
	return paths;
}

export async function runFolderBatch(
	app: App,
	folder: string,
	options: FolderBatchOptions,
	processor: BatchProcessor,
	hooks: BatchRunHooks = {}
): Promise<{ report: BatchReport; manifest: BatchManifest | null }> {
	const allPaths = markdownPathsInFolder(app, folder, options.recursive);
	const paths = collectMarkdownPaths(allPaths, folder, options.recursive, parseExcludes(options.exclude));

	const results: BatchFileResult[] = [];
	const manifestFiles: ManifestFile[] = [];
	const id = manifestId(new Date());
	let changed = 0;

	for (let index = 0; index < paths.length; index++) {
		if (hooks.isCancelled?.()) break;
		const path = paths[index];
		hooks.onProgress?.(index, paths.length, path);

		const file = app.vault.getAbstractFileByPath(path);
		if (!(file instanceof TFile)) continue;

		// Пропуск по frontmatter-флагу.
		if (options.skipFrontmatterOff) {
			const fm: Record<string, unknown> | undefined =
				app.metadataCache.getFileCache(file)?.frontmatter;
			if (fm && fm.rutypograph === 'off') {
				results.push({ path, changed: false, count: 0, skipped: 'frontmatter' });
				continue;
			}
		}

		let before: string;
		try {
			before = await app.vault.read(file);
		} catch (e) {
			results.push({ path, changed: false, count: 0, error: errorMessage(e) });
			continue;
		}

		if (!before.trim()) {
			results.push({ path, changed: false, count: 0, skipped: 'empty' });
			continue;
		}

		let after: string;
		let count: number;
		try {
			const processed = processor.process(before, options.mode);
			after = processed.text;
			count = processed.count;
		} catch (e) {
			results.push({ path, changed: false, count: 0, error: errorMessage(e) });
			continue;
		}

		if (after === before) {
			results.push({ path, changed: false, count: 0, skipped: 'unchanged' });
			continue;
		}

		if (!hooks.dryRun) {
			try {
				if (options.backups) writeBackup(id, path, before, hooks.backupRoot);
				await app.vault.modify(file, after);
			} catch (e) {
				results.push({ path, changed: false, count: 0, error: errorMessage(e) });
				continue;
			}
		}

		changed++;
		results.push({ path, changed: true, count });
		manifestFiles.push({ path, beforeSha: sha256(before), afterSha: sha256(after) });
	}

	const report: BatchReport = { folder, mode: options.mode, scanned: paths.length, changed, files: results };

	let manifest: BatchManifest | null = null;
	if (options.backups && !hooks.dryRun && manifestFiles.length > 0) {
		manifest = {
			id,
			createdAt: new Date().toISOString(),
			mode: options.mode,
			folder,
			recursive: options.recursive,
			applied: true,
			files: manifestFiles
		};
		writeManifest(manifest, hooks.backupRoot);
		pruneManifests(hooks.maxRuns ?? 5, hooks.maxBytes ?? 50 * 1024 * 1024, hooks.backupRoot);
	}

	hooks.onProgress?.(paths.length, paths.length, '');
	return { report, manifest };
}
