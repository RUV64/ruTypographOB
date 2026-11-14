/**
 * Загрузка словаря ёфикатора (yo.json).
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
 * Плагин работает и без словаря — ёфикатор в этом случае не сработает,
 * но остальные правила продолжат работать.
 */
import { App, normalizePath } from 'obsidian';

/** Результат загрузки словаря: сам словарь + статус для UI. */
export interface YoLoadResult {
	dict: Record<string, string>;
	status: import('./types').YoDictionaryStatus;
}

/**
 * Загружает yo.json из <baseDir>/<customPath || 'data'>/yo.json.
 *
 * @param app        Obsidian App (для vault.adapter.read)
 * @param baseDir    папка плагина (например, .obsidian/plugins/rutypograph-ob)
 * @param customPath пользовательский путь относительно baseDir
 *                   (пустая строка → 'data')
 *
 * Возвращает YoLoadResult с готовым словарём. Ошибки:
 *   • файл не найден / недоступен → пустой словарь + error
 *   • некорректный JSON          → пустой словарь + error
 *   • JSON не объект             → пустой словарь + error
 *
 * Плагин НЕ падает на ошибке — это критично, потому что yo.json
 * опционален. Если пользователь случайно сломал JSON — он увидит
 * предупреждение в настройках, но остальная типографика продолжит
 * работать.
 */
export async function loadYoDictionary(
	app: App,
	baseDir: string,
	customPath: string
): Promise<YoLoadResult> {
	// normalizePath склеивает пути и убирает двойные слэши.
	const dir = normalizePath(`${baseDir}/${(customPath || 'data').trim()}/yo.json`);

	const fail = (error: string): YoLoadResult => ({
		dict: {},
		status: { loaded: false, count: 0, path: dir, error }
	});

	let raw: string;
	try {
		raw = await app.vault.adapter.read(dir);
	} catch {
		// ENOENT, permission denied, vault закрыт — не важно,
		// для пользователя это «файл недоступен».
		return fail('файл не найден или недоступен');
	}

	let data: unknown;
	try {
		// Убираем BOM: некоторые редакторы добавляют \uFEFF в начало
		// при сохранении UTF-8. JSON.parse на нём падает.
		data = JSON.parse(raw.replace(/^\uFEFF/, '').trim());
	} catch (e) {
		return fail(`некорректный JSON — ${(e as Error).message}`);
	}

	// Проверка: должен быть объект (не массив, не примитив).
	// Массив { ... } — частая ошибка новичков, лучше явное сообщение.
	if (!data || typeof data !== 'object' || Array.isArray(data)) {
		return fail('ожидается объект вида {"елка": "ёлка"}');
	}

	// Нормализация: только строковые значения, ключи в нижнем регистре,
	// пустые пропускаем. Всё остальное — в предупреждение в консоль
	// (не в Notice, чтобы не спамить пользователя).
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
