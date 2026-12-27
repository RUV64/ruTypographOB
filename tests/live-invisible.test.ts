import { describe, it, expect } from 'vitest';
import { findInvisibleRanges, INVISIBLE_KINDS } from '../src/live/invisible';

/**
 * §5 (релиз 3.0, расширено в 3.6): поиск невидимых символов для CM6-подсветки.
 */
describe('findInvisibleRanges', () => {
	it('находит NBSP и SHY', () => {
		expect(findInvisibleRanges('a\u00A0b\u00ADc')).toEqual([
			{ from: 1, to: 2, kind: 'nbsp' },
			{ from: 3, to: 4, kind: 'shy' }
		]);
	});

	it('учитывает смещение фрагмента', () => {
		expect(findInvisibleRanges('\u00A0', 10)).toEqual([{ from: 10, to: 11, kind: 'nbsp' }]);
	});

	it('обычный текст — пусто', () => {
		expect(findInvisibleRanges('обычный текст')).toEqual([]);
	});

	it('распознаёт узкий NBSP и неразрывный дефис', () => {
		expect(findInvisibleRanges('\u202F\u2011')).toEqual([
			{ from: 0, to: 1, kind: 'nnbsp' },
			{ from: 1, to: 2, kind: 'nbhyphen' }
		]);
	});

	it('распознаёт соединитель (word joiner) и ZWJ раздельно', () => {
		expect(findInvisibleRanges('\u2060\u200D')).toEqual([
			{ from: 0, to: 1, kind: 'joiner' },
			{ from: 1, to: 2, kind: 'zwj' }
		]);
	});

	it('распознаёт разрыв строки и конец абзаца', () => {
		expect(findInvisibleRanges('\u2028\u2029')).toEqual([
			{ from: 0, to: 1, kind: 'linebreak' },
			{ from: 1, to: 2, kind: 'paragraph' }
		]);
	});

	it('распознаёт подозрительные символы (нулевой ширины/BOM/управляющие)', () => {
		expect(findInvisibleRanges('\u200B\u200C\uFEFF\u200E\u200F')).toEqual([
			{ from: 0, to: 1, kind: 'suspicious' },
			{ from: 1, to: 2, kind: 'suspicious' },
			{ from: 2, to: 3, kind: 'suspicious' },
			{ from: 3, to: 4, kind: 'suspicious' },
			{ from: 4, to: 5, kind: 'suspicious' }
		]);
	});

	it('таблица видов покрывает все объявленные виды без дублей символов', () => {
		const kinds = INVISIBLE_KINDS.map((spec) => spec.kind);
		expect(new Set(kinds).size).toBe(kinds.length);
		const chars: string[] = [];
		for (const spec of INVISIBLE_KINDS) chars.push(...spec.chars);
		expect(new Set(chars).size).toBe(chars.length);
	});

	it('каждому виду сопоставлен видимый глиф-заменитель', () => {
		const symbolOf = (kind: string): string =>
			INVISIBLE_KINDS.find((spec) => spec.kind === kind)?.symbol ?? '';
		expect(symbolOf('nbsp')).toBe('\u2423');
		expect(symbolOf('shy')).toBe('\u00AC');
		expect(symbolOf('nnbsp')).toBe('\u00B0');
		expect(symbolOf('nbhyphen')).toBe('\u2043');
		expect(symbolOf('joiner')).toBe('\u203F');
		expect(symbolOf('zwj')).toBe('\u2B1A');
		expect(symbolOf('paragraph')).toBe('\u00B6');
		expect(symbolOf('linebreak')).toBe('\u21B5');
		for (const spec of INVISIBLE_KINDS) expect(spec.symbol.length).toBeGreaterThan(0);
	});
});
