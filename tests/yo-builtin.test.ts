import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { getBuiltinYoDictionary, parseYoCompact, BUILTIN_YO_COUNT } from '../src/yo-builtin';
import { parseYoDictionary } from '../src/dictionaries';

/**
 * Встроенный словарь — это компактная форма data/yo.json. Здесь проверяем,
 * что разбор даёт ровно тот же словарь, что и загрузка полного JSON:
 * расхождение означало бы потерю слов в генераторе (scripts/generate-yo-bundle.mjs).
 */
describe('встроенный словарь ёфикатора', () => {
	const full = parseYoDictionary(readFileSync('data/yo.json', 'utf8'));

	it('data/yo.json читается без ошибок', () => {
		expect(full.error).toBeNull();
		expect(Object.keys(full.dict).length).toBe(BUILTIN_YO_COUNT);
	});

	it('совпадает с полным словарём по составу и значениям', () => {
		const builtin = getBuiltinYoDictionary();
		expect(builtin).toEqual(full.dict);
	});

	it('кэширует разбор (одна и та же ссылка)', () => {
		expect(getBuiltinYoDictionary()).toBe(getBuiltinYoDictionary());
	});

	it('разбирает все три секции компактного формата', () => {
		// A: одна «е»; B: индекс; C: исключение.
		const sample = ['елка\nвсе\n\nанкетер\t5\n\nвереш\tвёрёш'];
		const dict = parseYoCompact(sample[0]);
		expect(dict['елка']).toBe('ёлка');
		expect(dict['все']).toBe('всё');
		expect(dict['анкетер']).toBe('анкетёр');
		expect(dict['вереш']).toBe('вёрёш');
	});

	it('не содержит опасных ключей прототипа', () => {
		const builtin = getBuiltinYoDictionary();
		expect(Object.prototype.hasOwnProperty.call(builtin, '__proto__')).toBe(false);
		expect(Object.prototype.hasOwnProperty.call(builtin, 'constructor')).toBe(false);
		expect(Object.prototype.hasOwnProperty.call(builtin, 'prototype')).toBe(false);
	});
});
