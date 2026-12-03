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
import { errorMessage } from './utils/errors';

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

/** sha256 текста в hex; null, если SubtleCrypto недоступен (не блокируем загрузку). */
async function sha256Hex(text: string): Promise<string | null> {
	// crypto — глобал платформы (в Obsidian через window), без globalThis.
	if (typeof crypto === 'undefined' || !crypto.subtle) return null;
	const subtle = crypto.subtle;
	try {
		const digest = await subtle.digest('SHA-256', new TextEncoder().encode(text));
		return Array.from(new Uint8Array(digest))
			.map((b) => b.toString(16).padStart(2, '0'))
			.join('');
	} catch {
		return null;
	}
}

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
	url: string,
	expectedSha256?: string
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
		return fail(`не удалось скачать — ${errorMessage(e) || 'сеть недоступна'}`);
	}

	const { dict, error } = parseYoDictionary(raw);
	if (error) return fail(error);

	const count = dict.size;
	if (count < MIN_ENTRIES) {
		return fail(`слишком мало слов (${count}) — похоже, это не словарь`);
	}

	if (expectedSha256) {
		const actual = await sha256Hex(raw);
		if (actual && actual !== expectedSha256) {
			return fail('контрольная сумма не совпала — файл повреждён или подменён');
		}
	}

	try {
		// Папка data/ может отсутствовать — mkdir бросает, если она уже есть.
		try {
			await app.vault.adapter.mkdir(dir);
		} catch { /* папка уже существует */ }
		await app.vault.adapter.write(path, raw);
	} catch (e) {
		return fail(`не удалось сохранить файл — ${errorMessage(e)}`);
	}

	return { ok: true, count, bytes: raw.length, path, error: null };
}
