import { describe, it, expect } from 'vitest';
import { computeProtectedLines, protectedLinesForText, ProtectedLinesCache } from '../src/live-protect';

describe('computeProtectedLines', () => {
	it('пустой файл — пустой Set', () => {
		expect(computeProtectedLines([])).toEqual(new Set());
	});

	it('файл без маркеров — пустой Set', () => {
		expect(computeProtectedLines(['Обычный текст', 'ещё строка'])).toEqual(new Set());
	});

	it('fenced code ```', () => {
		const lines = ['до', '```js', 'code', '```', 'после'];
		expect(computeProtectedLines(lines)).toEqual(new Set([1, 2, 3]));
	});

	it('fenced code ~~~', () => {
		const lines = ['до', '~~~', 'code', '~~~', 'после'];
		expect(computeProtectedLines(lines)).toEqual(new Set([1, 2, 3]));
	});

	it('block math $$', () => {
		const lines = ['до', '$$', 'x = 1', '$$', 'после'];
		expect(computeProtectedLines(lines)).toEqual(new Set([1, 2, 3]));
	});

	it('frontmatter', () => {
		const lines = ['---', 'title: Test', '---', 'текст'];
		expect(computeProtectedLines(lines)).toEqual(new Set([0, 1, 2]));
	});

	it('frontmatter с пустым содержимым', () => {
		const lines = ['---', '---', 'текст'];
		expect(computeProtectedLines(lines)).toEqual(new Set([0, 1]));
	});

	it('--- в середине — не frontmatter', () => {
		const lines = ['текст', '---', 'ещё текст'];
		expect(computeProtectedLines(lines)).toEqual(new Set());
	});

	it('незакрытый fenced code — до конца файла', () => {
		const lines = ['до', '```', 'строка 1', 'строка 2'];
		const r = computeProtectedLines(lines);
		expect(r.has(1)).toBe(true);
		expect(r.has(2)).toBe(true);
		expect(r.has(3)).toBe(true);
	});

	it('незакрытый block math — до конца файла', () => {
		const lines = ['до', '$$', 'x = 1'];
		const r = computeProtectedLines(lines);
		expect(r.has(1)).toBe(true);
		expect(r.has(2)).toBe(true);
	});

	it('два fenced-блока', () => {
		const lines = ['a', '```', 'x', '```', 'b', '```', 'y', '```'];
		expect(computeProtectedLines(lines)).toEqual(new Set([1, 2, 3, 5, 6, 7]));
	});

	it('fenced code + block math подряд', () => {
		const lines = ['```', 'x', '```', '$$', 'y', '$$'];
		expect(computeProtectedLines(lines)).toEqual(new Set([0, 1, 2, 3, 4, 5]));
	});

	it('однострочный $$ — не считается многострочным', () => {
		expect(computeProtectedLines(['$$x = 1$$'])).toEqual(new Set());
	});

	it('строки между блоками — не защищены', () => {
		const lines = ['```', 'x', '```', 'обычный', '$$', 'y', '$$', 'ещё текст'];
		const r = computeProtectedLines(lines);
		expect(r.has(3)).toBe(false);
		expect(r.has(7)).toBe(false);
	});
});

describe('protectedLinesForText', () => {
	it('без маркеров — пустой Set', () => {
		expect(protectedLinesForText('обычный текст\nещё строка').size).toBe(0);
	});

	it('с fence — находит защищённые строки', () => {
		expect(protectedLinesForText('a\n```\nx\n```')).toEqual(new Set([1, 2, 3]));
	});

	it('frontmatter в начале файла', () => {
		expect(protectedLinesForText('---\ntitle: x\n---\nтекст')).toEqual(new Set([0, 1, 2]));
	});
});

describe('ProtectedLinesCache', () => {
	it('на неизменном тексте не пересчитывает (возвращает ту же ссылку)', () => {
		const cache = new ProtectedLinesCache();
		const text = 'a\n```\nx\n```';
		const first = cache.get(text);
		expect(cache.get(text)).toBe(first);
	});

	it('при изменении текста пересчитывает', () => {
		const cache = new ProtectedLinesCache();
		expect(cache.get('обычный текст').size).toBe(0);
		expect(cache.get('```\nx\n```')).toEqual(new Set([0, 1, 2]));
		expect(cache.get('обычный текст').size).toBe(0);
	});
});
