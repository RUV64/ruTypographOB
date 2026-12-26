import { describe, it, expect } from 'vitest';
import { diffLines, wordDiff, withContext, changedRowIndexes } from '../src/preview/diff';

/**
 * Фаза 3b RFC 0001: построчный и пословный diff для превью.
 */
describe('preview diff', () => {
	it('одинаковый текст — нет изменений', () => {
		const rows = diffLines('a\nb', 'a\nb');
		expect(rows.every((r) => r.kind === 'same')).toBe(true);
		expect(changedRowIndexes(rows)).toEqual([]);
	});

	it('изменённая строка — пара «change» с пословной подсветкой', () => {
		const rows = diffLines('привет мир', 'привет всем');
		const changed = rows.filter((r) => r.kind === 'change');
		expect(changed).toHaveLength(1);
		expect(changed[0].before).toBe('привет мир');
		expect(changed[0].after).toBe('привет всем');
		expect(changed[0].beforeSegments?.some((s) => s.changed)).toBe(true);
		expect(changed[0].afterSegments?.some((s) => s.changed)).toBe(true);
	});

	it('вставка строки', () => {
		const rows = diffLines('a\nc', 'a\nb\nc');
		expect(rows.map((r) => r.kind)).toEqual(['same', 'change', 'same']);
		expect(rows[1].before).toBe('');
		expect(rows[1].after).toBe('b');
		expect(rows[1].beforeNo).toBeNull();
	});

	it('удаление строки', () => {
		const rows = diffLines('a\nb\nc', 'a\nc');
		expect(rows.map((r) => r.kind)).toEqual(['same', 'change', 'same']);
		expect(rows[1].before).toBe('b');
		expect(rows[1].after).toBe('');
		expect(rows[1].afterNo).toBeNull();
	});

	it('wordDiff: изменение одного слова', () => {
		const { before, after } = wordDiff('a b c', 'a x c');
		expect(before.map((s) => s.text).join('')).toBe('a b c');
		expect(after.map((s) => s.text).join('')).toBe('a x c');
		expect(before.find((s) => s.changed)?.text).toContain('b');
		expect(after.find((s) => s.changed)?.text).toContain('x');
	});

	it('withContext: сворачивает неизменённые участки', () => {
		const before = Array.from({ length: 20 }, (_, i) => `line ${i}`).join('\n');
		const after = before.replace('line 10', 'line 10 changed');
		const rows = diffLines(before, after);
		const view = withContext(rows, 2);
		const gaps = view.filter((r) => 'count' in r && r.kind === 'gap');
		expect(gaps.length).toBe(2);
		// Изменённая строка присутствует, неизменённые далеко — скрыты.
		expect(view.some((r) => 'before' in r && r.before === 'line 10')).toBe(true);
		expect(view.length).toBeLessThan(rows.length);
	});

	it('changedRowIndexes возвращает индексы изменений', () => {
		const rows = diffLines('a\nb\nc', 'a\nB\nc');
		expect(changedRowIndexes(rows)).toEqual([1]);
	});

	it('withContext: нет изменений — возвращает строки как есть', () => {
		const rows = diffLines('a\nb', 'a\nb');
		expect(withContext(rows)).toBe(rows);
	});

	it('хвостовые удаления после общего префикса', () => {
		const rows = diffLines('a\nb\nc', 'a');
		expect(rows.map((r) => r.kind)).toEqual(['same', 'change', 'change']);
		expect(rows[1].before).toBe('b');
		expect(rows[2].before).toBe('c');
	});

	it('очень большие файлы — упрощённый fallback без LCS', () => {
		const before = Array.from({ length: 1001 }, (_, i) => `строка ${i}`).join('\n');
		const after = before + '\nдобавленная';
		const rows = diffLines(before, after);
		// Первые 1001 строк — «same», последняя — вставка.
		expect(rows.filter((r) => r.kind === 'same')).toHaveLength(1001);
		expect(rows[rows.length - 1].after).toBe('добавленная');
	});
});
