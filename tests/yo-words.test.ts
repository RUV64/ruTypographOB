import { describe, it, expect } from 'vitest';
import { addYoWord, toYoRule } from '../src/yo-words';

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
