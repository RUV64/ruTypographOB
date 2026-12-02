import { describe, it, expect, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { getBuiltinYoDictionary, parseYoCompact, inflateGzip, BUILTIN_YO_COUNT } from '../src/yo-builtin';
import { parseYoDictionary } from '../src/dictionaries';

/**
 * Встроенный словарь — это сжатая (gzip) компактная форма data/yo.json.
 * Здесь проверяем, что распаковка и разбор дают ровно тот же словарь,
 * что и загрузка полного JSON: расхождение означало бы потерю слов.
 */
describe('встроенный словарь ёфикатора', () => {
	const full = parseYoDictionary(readFileSync('data/yo.json', 'utf8'));

	it('data/yo.json читается без ошибок', () => {
		expect(full.error).toBeNull();
		expect(full.dict.size).toBe(BUILTIN_YO_COUNT);
	});

	it('совпадает с полным словарём по составу и значениям', async () => {
		const builtin = await getBuiltinYoDictionary();
		expect(builtin.size).toBe(full.dict.size);
		expect(builtin).toEqual(full.dict);
	});

	it('кэширует результат (одна и та же ссылка)', async () => {
		const a = await getBuiltinYoDictionary();
		const b = await getBuiltinYoDictionary();
		expect(a).toBe(b);
	});

	it('разбирает все три секции компактного формата', () => {
		// A: одна «е»; B: индекс; C: исключение.
		const dict = parseYoCompact('елка\nвсе\n\nанкетер\t5\n\nвереш\tвёрёш');
		expect(dict.get('елка')).toBe('ёлка');
		expect(dict.get('все')).toBe('всё');
		expect(dict.get('анкетер')).toBe('анкетёр');
		expect(dict.get('вереш')).toBe('вёрёш');
	});

	it('омографы исключены из словаря (ё зависит от контекста)', () => {
		const homographs = [
			'берет', 'все', 'лен', 'мел', 'небо', 'осел', 'падеж', 'передохнем',
			'поем', 'села', 'совершенный', 'совершенная', 'стекла', 'черта',
			'все же', 'все равно', 'все еще', 'все о', 'все готово'
		];
		for (const w of homographs) {
			expect(full.dict.has(w), `омограф «${w}» не должен быть в словаре`).toBe(false);
		}
	});

	it('не содержит опасных ключей прототипа', async () => {
		const builtin = await getBuiltinYoDictionary();
		expect(builtin.has('__proto__')).toBe(false);
		expect(builtin.has('constructor')).toBe(false);
		expect(builtin.has('prototype')).toBe(false);
	});

	describe('распаковка gzip', () => {
		const bytes = new Uint8Array(gzipSync(Buffer.from('привет, ёж', 'utf8')));

		afterEach(() => vi.unstubAllGlobals());

		it('нативная DecompressionStream (если доступна)', async () => {
			// В Node/Electron DecompressionStream есть — проверяем именно нативный путь.
			if (typeof (globalThis as any).DecompressionStream !== 'function') return;
			expect(await inflateGzip(bytes)).toBe('привет, ёж');
		});

		it('фолбэк fflate без DecompressionStream', async () => {
			vi.stubGlobal('DecompressionStream', undefined);
			expect(await inflateGzip(bytes)).toBe('привет, ёж');
		});
	});
});
