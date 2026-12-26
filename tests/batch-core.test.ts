import { describe, it, expect, afterEach } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { collectMarkdownPaths, parseExcludes, isExcluded, maskToRegExp } from '../src/batch/collect';
import {
	writeManifest, writeBackup, readBackup, listManifests, pruneManifests,
	backupRootSize, readManifest, defaultBackupRoot
} from '../src/batch/manifest';
import { rollbackManifest, sha256 } from '../src/batch/rollback';
import type { BatchManifest } from '../src/batch/types';

/**
 * Фаза 7 RFC 0001: сбор файлов, манифесты/бэкапы в tmp и откат.
 */
describe('batch collect', () => {
	const paths = ['Notes/a.md', 'Notes/b.md', 'Notes/deep/c.md', 'Other/d.md', 'Notes/templates/t.md'];

	it('не рекурсивно — только файлы папки', () => {
		expect(collectMarkdownPaths(paths, 'Notes', false)).toEqual(['Notes/a.md', 'Notes/b.md']);
	});

	it('рекурсивно — включая вложенные', () => {
		expect(collectMarkdownPaths(paths, 'Notes', true)).toEqual([
			'Notes/a.md', 'Notes/b.md', 'Notes/deep/c.md', 'Notes/templates/t.md'
		]);
	});

	it('маски исключений', () => {
		const excludes = parseExcludes('Notes/templates/**\nOther/**');
		expect(isExcluded('Notes/templates/t.md', excludes)).toBe(true);
		expect(isExcluded('Other/d.md', excludes)).toBe(true);
		expect(isExcluded('Notes/a.md', excludes)).toBe(false);
		expect(collectMarkdownPaths(paths, 'Notes', true, excludes)).toEqual(['Notes/a.md', 'Notes/b.md', 'Notes/deep/c.md']);
	});

	it('maskToRegExp: * и **', () => {
		expect(maskToRegExp('a/*.md').test('a/x.md')).toBe(true);
		expect(maskToRegExp('a/*.md').test('a/b/x.md')).toBe(false);
		expect(maskToRegExp('a/**').test('a/b/x.md')).toBe(true);
	});
});

describe('batch manifest + rollback', () => {
	let root: string;

	afterEach(() => {
		if (root) rmSync(root, { recursive: true, force: true });
	});

	function makeRoot(): string {
		root = mkdtempSync(join(tmpdir(), 'rutypo-test-'));
		return root;
	}

	function manifest(id: string, createdAt: string, files: BatchManifest['files'] = []): BatchManifest {
		return { id, createdAt, mode: 'full', folder: 'Notes', recursive: true, applied: true, files };
	}

	it('пишет/читает манифест и бэкап', () => {
		const r = makeRoot();
		writeManifest(manifest('m1', '2026-12-03T10:00:00Z'), r);
		writeBackup('m1', 'Notes/a.md', 'до', r);
		expect(readBackup('m1', 'Notes/a.md', r)).toBe('до');
		expect(listManifests(r).map((m) => m.id)).toEqual(['m1']);
	});

	it('pruneManifests по количеству', () => {
		const r = makeRoot();
		for (let i = 1; i <= 4; i++) writeManifest(manifest(`m${i}`, `2026-12-0${i}T10:00:00Z`), r);
		pruneManifests(2, 100 * 1024 * 1024, r);
		expect(listManifests(r).map((m) => m.id)).toEqual(['m4', 'm3']);
	});

	it('pruneManifests по объёму', () => {
		const r = makeRoot();
		writeManifest(manifest('old', '2026-12-01T10:00:00Z'), r);
		writeBackup('old', 'Notes/a.md', 'x'.repeat(5000), r);
		writeManifest(manifest('new', '2026-12-02T10:00:00Z'), r);
		writeBackup('new', 'Notes/b.md', 'y'.repeat(1000), r);
		pruneManifests(10, 3000, r);
		expect(listManifests(r).map((m) => m.id)).toEqual(['new']);
		expect(backupRootSize(r)).toBeLessThanOrEqual(3000);
	});

	it('rollback: восстанавливает неизменённые файлы', async () => {
		const r = makeRoot();
		const before = 'исходный';
		const after = 'обработанный';
		const m = manifest('m1', '2026-12-03T10:00:00Z', [
			{ path: 'Notes/a.md', beforeSha: sha256(before), afterSha: sha256(after) }
		]);
		writeManifest(m, r);
		writeBackup('m1', 'Notes/a.md', before, r);

		const io = {
			read: async () => after,
			write: async (_path: string, content: string) => { io.written = content; },
			written: ''
		};
		const res = await rollbackManifest(m, io, { backupRoot: r });
		expect(res.restored).toEqual(['Notes/a.md']);
		expect(io.written).toBe(before);
	});

	it('rollback: пропускает изменённые вручную (без force)', async () => {
		const r = makeRoot();
		const m = manifest('m1', '2026-12-03T10:00:00Z', [
			{ path: 'Notes/a.md', beforeSha: sha256('до'), afterSha: sha256('после') }
		]);
		writeManifest(m, r);
		writeBackup('m1', 'Notes/a.md', 'до', r);

		const io = { read: async () => 'правка вручную', write: async () => { /* noop */ } };
		const res = await rollbackManifest(m, io, { backupRoot: r });
		expect(res.skipped).toEqual(['Notes/a.md']);
		expect(res.restored).toEqual([]);
	});

	it('rollback: force перезаписывает и учитывает отсутствующий бэкап', async () => {
		const r = makeRoot();
		const m = manifest('m1', '2026-12-03T10:00:00Z', [
			{ path: 'Notes/a.md', beforeSha: sha256('до'), afterSha: sha256('после') },
			{ path: 'Notes/b.md', beforeSha: sha256('до'), afterSha: sha256('после') }
		]);
		writeManifest(m, r);
		writeBackup('m1', 'Notes/a.md', 'до', r);

		const written: string[] = [];
		const io = { read: async () => 'иное', write: async (p: string) => { written.push(p); } };
		const res = await rollbackManifest(m, io, { backupRoot: r, force: true });
		expect(res.restored).toEqual(['Notes/a.md']);
		expect(res.missing).toEqual(['Notes/b.md']);
	});

	it('rollback: ошибка чтения текущего файла → missing', async () => {
		const r = makeRoot();
		const m = manifest('m1', '2026-12-03T10:00:00Z', [
			{ path: 'Notes/a.md', beforeSha: sha256('до'), afterSha: sha256('после') }
		]);
		writeManifest(m, r);
		writeBackup('m1', 'Notes/a.md', 'до', r);

		const io = {
			read: async () => { throw new Error('unreadable'); },
			write: async () => { /* noop */ }
		};
		const res = await rollbackManifest(m, io, { backupRoot: r });
		expect(res.missing).toEqual(['Notes/a.md']);
		expect(res.restored).toEqual([]);
	});

	it('writeBackup создаёт вложенные папки', () => {
		const r = makeRoot();
		mkdirSync(r, { recursive: true });
		writeBackup('m1', 'a/b/c.md', 'x', r);
		writeFileSync(join(r, 'marker'), '');
		expect(readBackup('m1', 'a/b/c.md', r)).toBe('x');
	});

	it('defaultBackupRoot указывает на системный tmp', () => {
		expect(defaultBackupRoot()).toContain('rutypograph-ob-backups');
	});

	it('listManifests/readManifest/prune: отсутствующий корень безопасен', () => {
		const missing = join(tmpdir(), `rutypo-missing-${Date.now()}`);
		expect(listManifests(missing)).toEqual([]);
		expect(readManifest('nope', missing)).toBeNull();
		expect(() => pruneManifests(5, 100, missing)).not.toThrow();
	});

	it('readManifest: отсутствующий и повреждённый файл → null', () => {
		const r = makeRoot();
		expect(readManifest('nope', r)).toBeNull();
		writeFileSync(join(r, 'broken.json'), '{oops', 'utf8');
		expect(readManifest('broken', r)).toBeNull();
	});

	it('listManifests игнорирует повреждённый манифест', () => {
		const r = makeRoot();
		writeManifest(manifest('ok', '2026-12-03T10:00:00Z'), r);
		writeFileSync(join(r, 'broken.json'), '{oops', 'utf8');
		expect(listManifests(r).map((m) => m.id)).toEqual(['ok']);
	});
});
