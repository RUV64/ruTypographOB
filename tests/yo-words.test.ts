import { describe, it, expect } from 'vitest';
import { addYoWord, toYoRule, mergeYoWords, listYoWords, removeYoWord } from '../src/yo-words';

/**
 * §4 (релиз 3.0): пользовательский словарь ёфикатора — добавление слов.
 */
describe('toYoRule / addYoWord', () => {
	it('строит пару е-форма → ё-форма', () => {
		expect(toYoRule('Ёлка')).toBe('елка -> Ёлка');
		expect(toYoRule('елка')).toBeNull();
	});

	it('добавляет пару в пустой список', () => {
		expect(addYoWord('', 'ёлка').text).toBe('елка -> ёлка');
	});

	it('дописывает с новой строки', () => {
		expect(addYoWord('елка -> ёлка', 'мёд').text).toBe('елка -> ёлка\nмед -> мёд');
	});

	it('не добавляет дубликат', () => {
		const result = addYoWord('елка -> ёлка', 'ёлка');
		expect(result.added).toBe(false);
		expect(result.reason).toBe('exists');
	});

	it('слово без «ё» отклоняется', () => {
		expect(addYoWord('', 'елка').reason).toBe('no-yo');
	});

	it('пустое слово отклоняется', () => {
		expect(addYoWord('', '  ').reason).toBe('empty');
	});
});

describe('mergeYoWords', () => {
	it('добавляет новые строки без дубликатов', () => {
		const result = mergeYoWords('елка -> ёлка', 'елка -> ёлка\nмед -> мёд\n# комментарий');
		expect(result.added).toBe(1);
		expect(result.text).toBe('елка -> ёлка\nмед -> мёд');
	});

	it('пустой вход — ничего не добавляет', () => {
		expect(mergeYoWords('', '').added).toBe(0);
	});
});

describe('listYoWords / removeYoWord', () => {
	it('отбрасывает пустые строки и комментарии', () => {
		expect(listYoWords('елка -> ёлка\n\n# коммент\nмед -> мёд')).toEqual(['елка -> ёлка', 'мед -> мёд']);
	});

	it('удаляет строку', () => {
		expect(removeYoWord('елка -> ёлка\nмед -> мёд', 'елка -> ёлка')).toBe('мед -> мёд');
	});
});
