import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createHash } from 'node:crypto';
import { requestUrl } from 'obsidian';
import { downloadYoDictionary, isSupportedDictionaryUrl } from '../src/yo-download';

/** Большой валидный словарь (> MIN_ENTRIES). */
function bigDictionary(count = 1500): string {
	const dict: Record<string, string> = {};
	for (let i = 0; i < count; i++) dict[`слово${i}`] = `слово${i}`;
	return JSON.stringify(dict);
}

function makeApp(): any {
	const files: Record<string, string> = {};
	return {
		files,
		vault: {
			adapter: {
				write: vi.fn(async (path: string, content: string) => { files[path] = content; }),
				mkdir: vi.fn(async () => {}),
				remove: vi.fn(async () => {})
			}
		}
	};
}

describe('isSupportedDictionaryUrl', () => {
	it.each(['https://example.com/yo.json', 'https://github.com/a/b/releases/download/1/yo.json'])(
		'принимает %s', (url) => expect(isSupportedDictionaryUrl(url)).toBe(true)
	);

	it.each(['http://example.com/yo.json', 'file:///etc/passwd', 'ftp://x', 'not a url', ''])(
		'отклоняет %s', (url) => expect(isSupportedDictionaryUrl(url)).toBe(false)
	);
});

describe('downloadYoDictionary', () => {
	beforeEach(() => vi.resetAllMocks());
	afterEach(() => vi.unstubAllGlobals());

	it('успешно скачивает и сохраняет в data/yo.json', async () => {
		(requestUrl as any).mockResolvedValue({ status: 200, text: bigDictionary() });
		const app = makeApp();
		const result = await downloadYoDictionary(app, 'plugin', 'https://example.com/yo.json');

		expect(result.ok).toBe(true);
		expect(result.count).toBe(1500);
		expect(result.error).toBeNull();
		expect(result.path).toBe('plugin/data/yo.json');
		expect(app.vault.adapter.mkdir).toHaveBeenCalledWith('plugin/data');
		expect(app.files['plugin/data/yo.json']).toContain('слово0');
	});

	it('некорректный JSON — ошибка, файл не пишется', async () => {
		(requestUrl as any).mockResolvedValue({ status: 200, text: '<html>404</html>' });
		const app = makeApp();
		const result = await downloadYoDictionary(app, 'plugin', 'https://example.com/yo.json');
		expect(result.ok).toBe(false);
		expect(result.error).toMatch(/JSON/);
		expect(app.vault.adapter.write).not.toHaveBeenCalled();
	});

	it('слишком мало слов — отказ', async () => {
		(requestUrl as any).mockResolvedValue({ status: 200, text: '{"елка":"ёлка"}' });
		const app = makeApp();
		const result = await downloadYoDictionary(app, 'plugin', 'https://example.com/yo.json');
		expect(result.ok).toBe(false);
		expect(result.error).toMatch(/мало слов/);
	});

	it('совпадающий sha256 — загрузка проходит', async () => {
		const text = bigDictionary();
		(requestUrl as any).mockResolvedValue({ status: 200, text });
		const hash = createHash('sha256').update(Buffer.from(text, 'utf8')).digest('hex');
		const app = makeApp();
		const result = await downloadYoDictionary(app, 'plugin', 'https://example.com/yo.json', hash);
		expect(result.ok).toBe(true);
	});

	it('несовпадающий sha256 — отказ', async () => {
		(requestUrl as any).mockResolvedValue({ status: 200, text: bigDictionary() });
		const app = makeApp();
		const result = await downloadYoDictionary(app, 'plugin', 'https://example.com/yo.json', 'deadbeef');
		expect(result.ok).toBe(false);
		expect(result.error).toMatch(/контрольная сумма/);
	});

	it('http-адрес отклоняется до сети', async () => {
		const app = makeApp();
		const result = await downloadYoDictionary(app, 'plugin', 'http://example.com/yo.json');
		expect(result.ok).toBe(false);
		expect(requestUrl).not.toHaveBeenCalled();
	});

	it('ошибка сети — понятное сообщение', async () => {
		(requestUrl as any).mockRejectedValue(new Error('net down'));
		const app = makeApp();
		const result = await downloadYoDictionary(app, 'plugin', 'https://example.com/yo.json');
		expect(result.ok).toBe(false);
		expect(result.error).toContain('net down');
	});

	it('JSON-массив отклоняется', async () => {
		(requestUrl as any).mockResolvedValue({ status: 200, text: JSON.stringify(Array.from({ length: 2000 }, () => 'x')) });
		const app = makeApp();
		const result = await downloadYoDictionary(app, 'plugin', 'https://example.com/yo.json');
		expect(result.ok).toBe(false);
		expect(result.error).toMatch(/объект/);
	});

	it('crypto недоступен — sha не проверяется, загрузка проходит', async () => {
		const text = bigDictionary();
		(requestUrl as any).mockResolvedValue({ status: 200, text });
		vi.stubGlobal('crypto', undefined);
		const app = makeApp();
		const result = await downloadYoDictionary(app, 'plugin', 'https://example.com/yo.json', 'deadbeef');
		expect(result.ok).toBe(true);
	});

	it('subtle.digest бросает — sha не проверяется, загрузка проходит', async () => {
		const text = bigDictionary();
		(requestUrl as any).mockResolvedValue({ status: 200, text });
		vi.stubGlobal('crypto', { subtle: { digest: async () => { throw new Error('no digest'); } } });
		const app = makeApp();
		const result = await downloadYoDictionary(app, 'plugin', 'https://example.com/yo.json', 'deadbeef');
		expect(result.ok).toBe(true);
	});

	it('ошибка записи в vault — понятное сообщение', async () => {
		(requestUrl as any).mockResolvedValue({ status: 200, text: bigDictionary() });
		const app = makeApp();
		app.vault.adapter.write.mockRejectedValue(new Error('disk full'));
		const result = await downloadYoDictionary(app, 'plugin', 'https://example.com/yo.json');
		expect(result.ok).toBe(false);
		expect(result.error).toContain('disk full');
	});
});
