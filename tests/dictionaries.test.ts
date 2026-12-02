import { describe, it, expect, vi } from 'vitest';
import { loadYoDictionary } from '../src/dictionaries';

/**
 * Мок App с настраиваемым vault.adapter.read.
 */
function makeApp(files: Record<string, string | Error>): any {
	return {
		vault: {
			adapter: {
				read: vi.fn(async (path: string) => {
					const content = files[path];
					if (content === undefined) throw new Error('ENOENT');
					if (content instanceof Error) throw content;
					return content;
				})
			}
		}
	};
}

describe('loadYoDictionary', () => {
	it('валидный JSON — словарь загружен', async () => {
		const app = makeApp({
			'plugin/data/yo.json': '{"елка":"ёлка","все":"всё"}'
		});
		const r = await loadYoDictionary(app, 'plugin', '');
		expect(r.dict).toEqual(new Map([['елка', 'ёлка'], ['все', 'всё']]));
		expect(r.status.loaded).toBe(true);
		expect(r.status.count).toBe(2);
	});

	it('файл не найден — пустой словарь, status.error', async () => {
		const app = makeApp({});
		const r = await loadYoDictionary(app, 'plugin', '');
		expect(r.dict.size).toBe(0);
		expect(r.status.loaded).toBe(false);
		expect(r.status.error).toMatch(/не найден/);
	});

	it('некорректный JSON — пустой словарь, status.error', async () => {
		const app = makeApp({ 'plugin/data/yo.json': '{broken' });
		const r = await loadYoDictionary(app, 'plugin', '');
		expect(r.dict.size).toBe(0);
		expect(r.status.error).toMatch(/некорректный JSON/);
	});

	it('JSON-массив — ошибка «ожидается объект»', async () => {
		const app = makeApp({ 'plugin/data/yo.json': '["a","b"]' });
		const r = await loadYoDictionary(app, 'plugin', '');
		expect(r.status.error).toMatch(/ожидается объект/);
	});

	it('BOM в начале файла — убирается', async () => {
		const app = makeApp({ 'plugin/data/yo.json': '\uFEFF{"елка":"ёлка"}' });
		const r = await loadYoDictionary(app, 'plugin', '');
		expect(r.dict).toEqual(new Map([['елка', 'ёлка']]));
	});

	it('ключи приводятся к нижнему регистру', async () => {
		const app = makeApp({ 'plugin/data/yo.json': '{"Елка":"ёлка"}' });
		const r = await loadYoDictionary(app, 'plugin', '');
		expect(r.dict).toEqual(new Map([['елка', 'ёлка']]));
	});

	it('не-string значения пропускаются', async () => {
		const app = makeApp({ 'plugin/data/yo.json': '{"a":"x","b":42,"c":null}' });
		const r = await loadYoDictionary(app, 'plugin', '');
		expect(r.dict).toEqual(new Map([['a', 'x']]));
	});

	it('пустые ключи/значения пропускаются', async () => {
		const app = makeApp({ 'plugin/data/yo.json': '{"":"x","a":"","b":"y"}' });
		const r = await loadYoDictionary(app, 'plugin', '');
		expect(r.dict).toEqual(new Map([['b', 'y']]));
	});

	it('customPath используется в пути', async () => {
		const app = makeApp({ 'plugin/custom/yo.json': '{"елка":"ёлка"}' });
		const r = await loadYoDictionary(app, 'plugin', 'custom');
		expect(r.dict).toEqual(new Map([['елка', 'ёлка']]));
		expect(r.status.path).toBe('plugin/custom/yo.json');
	});
});
