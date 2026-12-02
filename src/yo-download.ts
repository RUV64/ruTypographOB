/**
 * Загрузка словаря ёфикатора из сети по кнопке в настройках (гибридная схема).
 *
 * Встроенный словарь (src/yo-builtin.ts) уже даёт ёфикатор сразу после
 * установки. Этот модуль позволяет обновить словарь без выпуска новой
 * версии плагина: скачать yo.json из GitHub Release (или другого HTTPS-адреса)
 * и положить его в <plugin>/data/yo.json. При следующей загрузке
 * loadYoDictionary() найдёт файл и он перекроет встроенный словарь.
 *
 * requestUrl вместо fetch: он обходит CORS и одинаково работает в приложении
 * на десктопе и на мобильных.
 */
import { App, requestUrl, normalizePath } from 'obsidian';
import { parseYoDictionary } from './dictionaries';

/** Результат загрузки словаря из сети. */
export interface YoDownloadResult {
	ok: boolean;
	count: number;
	bytes: number;
	path: string;
	error: string | null;
}

/**
 * Нижняя граница правдоподобности словаря: страховка от HTML-страниц ошибок
 * и усечённых ответов. Полный словарь содержит десятки тысяч слов.
 */
const MIN_ENTRIES = 1000;

/** Разрешаем только https: http и file-схемы небезопасны для загрузки. */
export function isSupportedDictionaryUrl(url: string): boolean {
	try {
		return new URL(url).protocol === 'https:';
	} catch {
		return false;
	}
}

/**
 * Скачивает словарь по URL и сохраняет в <pluginDir>/data/yo.json.
 *
 * Не бросает исключений: любая проблема возвращается в поле error, чтобы
 * настройки показали понятное сообщение, а плагин продолжил работать
 * со встроенным словарём.
 */
export async function downloadYoDictionary(
	app: App,
	pluginDir: string,
	url: string
): Promise<YoDownloadResult> {
	const dir = normalizePath(`${pluginDir}/data`);
	const path = normalizePath(`${dir}/yo.json`);
	const fail = (error: string): YoDownloadResult => ({ ok: false, count: 0, bytes: 0, path, error });

	if (!isSupportedDictionaryUrl(url)) {
		return fail('нужен адрес по https');
	}

	let raw: string;
	try {
		// requestUrl бросает на не-2xx (404, 403 и т. п.).
		const response = await requestUrl({ url, method: 'GET' });
		raw = response.text;
	} catch (e) {
		return fail(`не удалось скачать — ${(e as Error).message || 'сеть недоступна'}`);
	}

	const { dict, error } = parseYoDictionary(raw);
	if (error) return fail(error);

	const count = Object.keys(dict).length;
	if (count < MIN_ENTRIES) {
		return fail(`слишком мало слов (${count}) — похоже, это не словарь`);
	}

	try {
		// Папка data/ может отсутствовать — mkdir бросает, если она уже есть.
		try {
			await app.vault.adapter.mkdir(dir);
		} catch { /* папка уже существует */ }
		await app.vault.adapter.write(path, raw);
	} catch (e) {
		return fail(`не удалось сохранить файл — ${(e as Error).message}`);
	}

	return { ok: true, count, bytes: raw.length, path, error: null };
}
