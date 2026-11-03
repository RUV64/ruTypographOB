import { App, normalizePath } from 'obsidian';

/**
 * Результат загрузки словаря ёфикатора.
 */
export interface YoLoadResult {
	dict: Record<string, string>;
	status: import('./types').YoDictionaryStatus;
}

/**
 * Загружает yo.json из <baseDir>/<customPath или 'data'>/yo.json.
 * Формат: {"елка": "ёлка", "все": "всё", …}.
 * Ключи нормализуются к нижнему регистру. BOM убирается.
 * Ошибка не фатальна — возвращается пустой словарь с описанием.
 */
export async function loadYoDictionary(
	app: App,
	baseDir: string,
	customPath: string
): Promise<YoLoadResult> {
	const dir = normalizePath(`${baseDir}/${(customPath || 'data').trim()}/yo.json`);
	const fail = (error: string): YoLoadResult => ({
		dict: {},
		status: { loaded: false, count: 0, path: dir, error }
	});

	let raw: string;
	try {
		raw = await app.vault.adapter.read(dir);
	} catch {
		return fail('файл не найден или недоступен');
	}

	let data: unknown;
	try {
		data = JSON.parse(raw.replace(/^\uFEFF/, '').trim());
	} catch (e) {
		return fail(`некорректный JSON — ${(e as Error).message}`);
	}

	if (!data || typeof data !== 'object' || Array.isArray(data)) {
		return fail('ожидается объект вида {"елка": "ёлка"}');
	}

	const dict: Record<string, string> = {};
	for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
		if (typeof v !== 'string') continue;
		const key = k.trim().toLowerCase();
		const val = v.trim();
		if (!key || !val) continue;
		dict[key] = val;
	}

	return {
		dict,
		status: { loaded: true, count: Object.keys(dict).length, path: dir, error: null }
	};
}
