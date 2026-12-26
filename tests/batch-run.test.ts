import { describe, it, expect } from 'vitest';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { TFile, TFolder } from 'obsidian';
import { runFolderBatch, type BatchProcessor } from '../src/batch/run';
import { listManifests, readBackup } from '../src/batch/manifest';
import { rollbackManifest } from '../src/batch/rollback';
import type { FolderBatchOptions } from '../src/batch/types';

/**
 * Фаза 7 RFC 0001: прогон пакетной обработки, бэкапы и откат.
 */
function makeApp(files: Record<string, string>, frontmatterOff: string[] = []) {
	const root = new TFolder();
	const folders = new Map<string, TFolder>([['', root]]);
	const tfiles: TFile[] = [];

	const folderFor = (path: string): TFolder => {
		const found = folders.get(path);
		if (found) return found;
		const folder = new TFolder();
		folder.path = path;
		folder.name = path.slice(path.lastIndexOf('/') + 1);
		folders.set(path, folder);
		const slash = path.lastIndexOf('/');
		folderFor(slash < 0 ? '' : path.slice(0, slash)).children.push(folder);
		return folder;
	};

	for (const path of Object.keys(files)) {
		const file = new TFile();
		file.path = path;
		file.extension = path.slice(path.lastIndexOf('.') + 1);
		tfiles.push(file);
		const slash = path.lastIndexOf('/');
		folderFor(slash < 0 ? '' : path.slice(0, slash)).children.push(file);
	}

	const written: Record<string, string> = {};

	return {
		written,
		vault: {
			getRoot: () => root,
			getAbstractFileByPath: (path: string): TFile | TFolder | null => {
				if (path === '') return root;
				return folders.get(path) ?? tfiles.find((file) => file.path === path) ?? null;
			},
			read: async (file: TFile) => files[file.path],
			modify: async (file: TFile, content: string) => {
				files[file.path] = content;
				written[file.path] = content;
			}
		},
		metadataCache: {
			getFileCache: (file: TFile) =>
				frontmatterOff.includes(file.path) ? { frontmatter: { rutypograph: 'off' } } : null
		}
	} as any;
}

const processor: BatchProcessor = {
	process: (text) => {
		const count = (text.match(/~/g) || []).length;
		return { text: text.replace(/~/g, '—'), count };
	}
};

function options(overrides: Partial<FolderBatchOptions> = {}): FolderBatchOptions {
	return {
		mode: 'full',
		recursive: true,
		onlyChanged: true,
		backups: true,
		skipFrontmatterOff: true,
		exclude: '',
		...overrides
	};
}

describe('batch run', () => {
	it('dry-run: считает изменения, но ничего не пишет', async () => {
		const app = makeApp({ 'Notes/a.md': 'раз~два', 'Notes/b.md': 'без изменений' });
		const { report, manifest } = await runFolderBatch(app, 'Notes', options(), processor, { dryRun: true });
		expect(report.changed).toBe(1);
		expect(Object.keys(app.written)).toEqual([]);
		expect(manifest).toBeNull();
	});

	it('применение: пишет только изменённые, создаёт манифест и бэкап', async () => {
		const root = mkdtempSync(join(tmpdir(), 'rutypo-run-'));
		try {
			const app = makeApp({ 'Notes/a.md': 'раз~два', 'Notes/b.md': 'без изменений' });
			const { report, manifest } = await runFolderBatch(app, 'Notes', options(), processor, { backupRoot: root });

			expect(report.changed).toBe(1);
			expect(app.written['Notes/a.md']).toBe('раз—два');
			expect(app.written['Notes/b.md']).toBeUndefined();
			expect(manifest).not.toBeNull();
			expect(listManifests(root)).toHaveLength(1);
			expect(readBackup(manifest!.id, 'Notes/a.md', root)).toBe('раз~два');
		} finally {
			rmSync(root, { recursive: true, force: true });
		}
	});

	it('без рекурсии обрабатывает только файлы выбранной папки', async () => {
		const app = makeApp({ 'Notes/a.md': '~1', 'Notes/Sub/b.md': '~2' });
		const { report } = await runFolderBatch(app, 'Notes', options({ recursive: false }), processor, { dryRun: true });
		expect(report.files.map((f) => f.path)).toEqual(['Notes/a.md']);
	});

	it('пропускает файлы с rutypograph: off', async () => {
		const app = makeApp({ 'Notes/a.md': 'раз~два' }, ['Notes/a.md']);
		const { report } = await runFolderBatch(app, 'Notes', options(), processor, { dryRun: true });
		expect(report.changed).toBe(0);
		expect(report.files[0].skipped).toBe('frontmatter');
	});

	it('пропускает пустые файлы и неизменённые', async () => {
		const app = makeApp({ 'Notes/empty.md': '   ', 'Notes/same.md': 'без тильды' });
		const { report } = await runFolderBatch(app, 'Notes', options(), processor, { dryRun: true });
		expect(report.files.map((f) => f.skipped)).toEqual(['empty', 'unchanged']);
	});

	it('отмена: останавливается между файлами', async () => {
		const app = makeApp({ 'Notes/a.md': '~1', 'Notes/b.md': '~2' });
		let calls = 0;
		const { report } = await runFolderBatch(app, 'Notes', options(), processor, {
			dryRun: true,
			isCancelled: () => calls++ > 0
		});
		// Первый файл успел обработаться, второй — уже после отмены.
		expect(report.changed).toBe(1);
	});

	it('ошибка чтения попадает в отчёт, пакет не падает', async () => {
		const app = makeApp({ 'Notes/a.md': '~1' });
		app.vault.read = async () => { throw new Error('read failed'); };
		const { report } = await runFolderBatch(app, 'Notes', options(), processor, { dryRun: true });
		expect(report.files[0].error).toContain('read failed');
	});

	it('откат после применения восстанавливает исходный текст', async () => {
		const root = mkdtempSync(join(tmpdir(), 'rutypo-run-'));
		try {
			const app = makeApp({ 'Notes/a.md': 'раз~два' });
			const { manifest } = await runFolderBatch(app, 'Notes', options(), processor, { backupRoot: root });
			expect(manifest).not.toBeNull();
			expect(existsSync(join(root, `${manifest!.id}.json`))).toBe(true);

			const io = {
				read: async (path: string) => {
					const file = app.vault.getAbstractFileByPath(path);
					return app.vault.read(file);
				},
				write: async (path: string, content: string) => {
					const file = app.vault.getAbstractFileByPath(path);
					await app.vault.modify(file, content);
				}
			};
			const result = await rollbackManifest(manifest!, io, { backupRoot: root });
			expect(result.restored).toEqual(['Notes/a.md']);
			expect(app.written['Notes/a.md']).toBe('раз~два');
		} finally {
			rmSync(root, { recursive: true, force: true });
		}
	});

	it('несуществующая папка — пустой отчёт', async () => {
		const app = makeApp({ 'Notes/a.md': '~1' });
		const { report } = await runFolderBatch(app, 'Nope', options(), processor, { dryRun: true });
		expect(report.scanned).toBe(0);
		expect(report.changed).toBe(0);
	});

	it('рекурсивно обходит подпапки', async () => {
		const app = makeApp({ 'Notes/a.md': '~1', 'Notes/Sub/b.md': '~2' });
		const { report } = await runFolderBatch(app, 'Notes', options({ recursive: true }), processor, { dryRun: true });
		expect(report.files.map((f) => f.path).sort()).toEqual(['Notes/Sub/b.md', 'Notes/a.md']);
	});

	it('пропускает путь, который уже не файл', async () => {
		const app = makeApp({ 'Notes/a.md': '~1' });
		const original = app.vault.getAbstractFileByPath;
		app.vault.getAbstractFileByPath = (path: string) => (path === 'Notes/a.md' ? null : original(path));
		const { report } = await runFolderBatch(app, 'Notes', options(), processor, { dryRun: true });
		expect(report.scanned).toBe(1);
		expect(report.files).toEqual([]);
	});

	it('ошибка процессора попадает в отчёт', async () => {
		const app = makeApp({ 'Notes/a.md': '~1' });
		const badProcessor: BatchProcessor = {
			process: () => { throw new Error('processor failed'); }
		};
		const { report } = await runFolderBatch(app, 'Notes', options(), badProcessor, { dryRun: true });
		expect(report.files[0].error).toContain('processor failed');
		expect(report.changed).toBe(0);
	});

	it('ошибка записи в vault попадает в отчёт', async () => {
		const app = makeApp({ 'Notes/a.md': '~1' });
		app.vault.modify = async () => { throw new Error('modify failed'); };
		const { report } = await runFolderBatch(app, 'Notes', options({ backups: false }), processor, {});
		expect(report.files[0].error).toContain('modify failed');
		expect(report.changed).toBe(0);
	});
});
