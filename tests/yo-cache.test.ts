import { describe, it, expect } from 'vitest';
import { applyYo } from '../src/transforms/yo';
import type { YoDictionary } from '../src/types';
import { run } from './_helpers';

/**
 * Регрессия: кэш индекса ёфикатора должен инвалидироваться при изменении
 * ЛЮБОГО входа — и старого customReplacements, и новой секции yoWordsText.
 * Раньше ключ учитывал только customReplacements, и правки «Своих ё-слов»
 * не применялись до перезагрузки плагина.
 */
describe('yo: инвалидация кэша (yoWordsText)', () => {
	it('правка «Своих ё-слов» применяется без перезагрузки', () => {
		const dict: YoDictionary = new Map();

		expect(run(applyYo, 'елка', { yoWordsText: 'елка -> ёлка' }, dict).text).toBe('ёлка');
		// Тот же объект словаря, другое значение yoWordsText — кэш не «залипает».
		expect(run(applyYo, 'елка', { yoWordsText: '' }, dict).text).toBe('елка');
	});

	it('изменение customReplacements тоже инвалидирует кэш', () => {
		const dict: YoDictionary = new Map();
		expect(run(applyYo, 'все', { customReplacements: '!x' }, dict).text).toBe('все');
		// устаревший формат «своих ё-слов»: строка с ё, без «|»
		expect(run(applyYo, 'все', { customReplacements: 'всё' }, dict).text).toBe('всё');
	});
});
