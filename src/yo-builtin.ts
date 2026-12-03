/**
 * Встроенный словарь ёфикатора — частотное ядро.
 *
 * Полный data/yo.json (58k слов, ~2,75 МиБ) в main.js не помещаем: встраиваем
 * лишь частотное ядро (~1–2 тыс. самых нужных ё-слов), сжатое gzip'ом
 * (см. scripts/generate-yo-bundle.mjs). Полный словарь пользователь может
 * скачать кнопкой в настройках.
 *
 * Разбор идёт сразу в Map — без промежуточного объекта: именно Map нужен
 * трансформации ёфикатора для O(1)-поиска.
 *
 * Распаковка:
 *   1. нативная DecompressionStream('gzip') — быстро, есть на десктопе
 *      и в Android WebView;
 *   2. фолбэк `fflate.gunzipSync` для окружений без DecompressionStream
 *      (например, iOS < 16.4).
 *
 * Работа ленивая: строка распаковывается при первом обращении, поэтому
 * при выключенном ёфикаторе старт не страдает.
 */
import { gunzipSync } from 'fflate';
import { YO_COMPACT_GZ, YO_COUNT, YO_FULL_COUNT, YO_SHA256 } from './generated/yo-compact';

/** Словарь ёфикатора: слово с «е» → слово с «ё». */
export type YoDictionary = Map<string, string>;

/** Число слов во встроенном (частотном) словаре — доступно без распаковки. */
export const BUILTIN_YO_COUNT = YO_COUNT;

/** Число слов в полном словаре (скачивается отдельно). */
export const FULL_YO_COUNT = YO_FULL_COUNT;

/** sha256 файла data/yo.json — для проверки скачанного словаря. */
export const BUILTIN_YO_SHA256 = YO_SHA256;

let cache: Promise<YoDictionary> | null = null;

/**
 * Разбирает компактный текст в Map. Экспортируется отдельно, чтобы тесты
 * могли проверять формат без распаковки.
 *
 * Формат (секции разделены пустой строкой):
 *   • A: слово ровно с одной «е» → заменяем её на «ё»;
 *   • B: `слово<TAB>индекс` → меняем «е» по индексу;
 *   • C: `слово<TAB>значение` → берём значение как есть.
 */
export function parseYoCompact(text: string): YoDictionary {
	const dict: YoDictionary = new Map();
	const [single = '', multi = '', exceptions = ''] = text.split('\n\n');

	for (const word of single.split('\n')) {
		if (!word) continue;
		dict.set(word, word.replace('е', 'ё'));
	}

	for (const line of multi.split('\n')) {
		if (!line) continue;
		const tab = line.indexOf('\t');
		if (tab < 0) continue;
		const word = line.slice(0, tab);
		const index = Number(line.slice(tab + 1));
		dict.set(word, `${word.slice(0, index)}ё${word.slice(index + 1)}`);
	}

	for (const line of exceptions.split('\n')) {
		if (!line) continue;
		const tab = line.indexOf('\t');
		if (tab < 0) continue;
		dict.set(line.slice(0, tab), line.slice(tab + 1));
	}

	return dict;
}

/** base64 → байты. atob есть и в Electron, и в Node. */
function base64ToBytes(base64: string): Uint8Array {
	const binary = atob(base64);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
	return bytes;
}

/**
 * Минимальный структурный тип нативного DecompressionStream:
 * его нет в lib.dom TypeScript 4.7, поэтому описываем сами, без `any`.
 */
interface GzipStream {
	readable: ReadableStream<Uint8Array>;
	writable: WritableStream<Uint8Array>;
}
interface GzipStreamCtor {
	new (format: string): GzipStream;
}

/**
 * Нативный DecompressionStream (глобал платформы). Его нет в lib.dom
 * TypeScript 4.7, поэтому объявляем сами; `typeof`-проверка безопасна,
 * если движок его не предоставляет.
 */
declare const DecompressionStream: GzipStreamCtor | undefined;

/**
 * gzip → строка. Приоритет у нативной DecompressionStream, фолбэк — fflate.
 */
export async function inflateGzip(bytes: Uint8Array): Promise<string> {
	if (typeof DecompressionStream !== 'undefined') {
		const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
		return await new Response(stream).text();
	}
	return new TextDecoder().decode(gunzipSync(bytes));
}

/** Распаковывает и разбирает встроенный словарь (результат кэшируется). */
export function getBuiltinYoDictionary(): Promise<YoDictionary> {
	if (cache === null) {
		cache = inflateGzip(base64ToBytes(YO_COMPACT_GZ)).then(parseYoCompact);
	}
	return cache;
}
