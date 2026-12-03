/**
 * Загрузка и разбор словаря ёфикатора (yo.json).
 *
 * Формат: {"елка": "ёлка", "все": "всё", ...}.
 * Ключ  — слово с «е» (в нижнем регистре после нормализации);
 * значение — правильное написание с «ё».
 *
 * Почему отдельный файл:
 *   • загрузка — это I/O через vault.adapter.read, а не чистая функция;
 *   • ошибки файловой системы не должны валить пайплайн —
 *     поэтому YoLoadResult содержит status с описанием ошибки;
 *   • в тестах loadYoDictionary мокается отдельно от transform'ов.
 *
 * Плагин работает и без пользовательского файла: если yo.json недоступен,
 * вызывающий код (main.ts) подставляет встроенный компактный словарь
 * (src/yo-builtin.ts). Разбор текста общий — parseYoDictionary.
 */
import { App, normalizePath } from 'obsidian';
import type { YoDictionary, YoDictionaryStatus } from './types';
import { errorMessage } from './utils/errors';

/** Результат загрузки словаря: сам словарь + статус для UI. */
export interface YoLoadResult {
	dict: YoDictionary;
	status: YoDictionaryStatus;
}

/** Результат разбора текста словаря. */
export interface ParsedDictionary {
	dict: YoDictionary;
	error: string | null;
}

/**
 * Ключи, которые нельзя класть в словарь: запись в `__proto__`/`constructor`
 * и т. п. искажает прототип объекта. В реальном словаре таких ключей нет,
 * это защита от специально подготовленного файла.
 */
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Разбирает текст словаря (JSON-объект слово→слово) в Map.
 *
 * Правила нормализации: ключи — trim + нижний регистр; значения — trim;
 * пустые и нестроковые записи пропускаются. Ошибка возвращается строкой,
 * исключения наружу не летят: словарь опционален.
 */
export function parseYoDictionary(raw: string): ParsedDictionary {
	let data: unknown;
	try {
		// Убираем BOM: некоторые редакторы добавляют \uFEFF в начало
		// при сохранении UTF-8. JSON.parse на нём падает.
		data = JSON.parse(raw.replace(/^\uFEFF/, '').trim());
	} catch (e) {
		return { dict: new Map(), error: `некорректный JSON — ${errorMessage(e)}` };
	}

	// Проверка: должен быть объект (не массив, не примитив).
	// Массив [ ... ] — частая ошибка новичков, лучше явное сообщение.
	if (!data || typeof data !== 'object' || Array.isArray(data)) {
		return { dict: new Map(), error: 'ожидается объект вида {"елка": "ёлка"}' };
	}

	const dict: YoDictionary = new Map();
	for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
		if (typeof v !== 'string') continue;
		const key = k.trim().toLowerCase();
		const val = v.trim();
		if (!key || !val || UNSAFE_KEYS.has(key)) continue;
		dict.set(key, val);
	}

	return { dict, error: null };
}

/**
 * Загружает yo.json из <baseDir>/<customPath || 'data'>/yo.json.
 *
 * @param app        Obsidian App (для vault.adapter.read)
 * @param baseDir    папка плагина (например, .obsidian/plugins/rutypograph-ob)
 * @param customPath пользовательский путь относительно baseDir
 *                   (пустая строка → 'data')
 *
 * Возвращает YoLoadResult. Ошибки:
 *   • файл не найден / недоступен → пустой словарь + error
 *   • некорректный JSON          → пустой словарь + error
 *   • JSON не объект             → пустой словарь + error
 *
 * Функция НЕ бросает исключений: файл опционален, выше подставится бандл.
 */
export async function loadYoDictionary(
	app: App,
	baseDir: string,
	customPath: string
): Promise<YoLoadResult> {
	// normalizePath склеивает пути и убирает двойные слэши.
	const dir = normalizePath(`${baseDir}/${(customPath || 'data').trim()}/yo.json`);

	const fail = (error: string): YoLoadResult => ({
		dict: new Map(),
		status: { loaded: false, count: 0, path: dir, error, source: 'none' }
	});

	let raw: string;
	try {
		raw = await app.vault.adapter.read(dir);
	} catch {
		// ENOENT, permission denied, vault закрыт — не важно,
		// для пользователя это «файл недоступен».
		return fail('файл не найден или недоступен');
	}

	const { dict, error } = parseYoDictionary(raw);
	if (error) return fail(error);

	return {
		dict,
		status: { loaded: true, count: dict.size, path: dir, error: null, source: 'file' }
	};
}
