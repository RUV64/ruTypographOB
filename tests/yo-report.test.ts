import { describe, it, expect } from 'vitest';
import { collectYoChanges } from '../src/transforms/yo';
import type { YoDictionary } from '../src/types';

/**
 * §4 (релиз 3.0): отчёт «что изменит ёфикатор» — сбор пар без правки текста.
 */
describe('collectYoChanges', () => {
	const dict: YoDictionary = new Map([['еще', 'ещё'], ['елка', 'ёлка']]);

	it('собирает пары и сохраняет регистр первой буквы', () => {
		expect(collectYoChanges('Еще раз елка', dict)).toEqual([
			{ from: 'Еще', to: 'Ещё' },
			{ from: 'елка', to: 'ёлка' }
		]);
	});

	it('не дублирует повторяющиеся слова', () => {
		expect(collectYoChanges('еще еще еще', dict)).toHaveLength(1);
	});

	it('пустой словарь — пустой отчёт', () => {
		expect(collectYoChanges('текст', new Map())).toEqual([]);
	});
});
