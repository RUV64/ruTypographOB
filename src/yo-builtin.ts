/**
 * Встроенный словарь ёфикатора.
 *
 * Полный data/yo.json (2,75 МиБ) в main.js не помещаем: в компактной форме
 * он занимает ~1,26 МиБ и целиком компилируется в бандл (см.
 * scripts/generate-yo-bundle.mjs). Благодаря этому ёфикатор работает сразу
 * после установки, без сети и без отдельного файла.
 *
 * Формат компактного текста описан в генераторе. Здесь — только разбор:
 *   • секция A: слово ровно с одной «е» → заменяем её на «ё»;
 *   • секция B: `слово<TAB>индекс` → меняем «е» по индексу;
 *   • секция C: `слово<TAB>значение` → берём значение как есть.
 * Секции разделены пустой строкой.
 *
 * Разбор ленивый: строка распаковывается только при первом обращении
 * (getBuiltinYoDictionary), поэтому старт плагина не страдает, если
 * ёфикатор выключен.
 */
import { YO_COMPACT, YO_COUNT } from './generated/yo-compact';

/** Число слов во встроенном словаре (доступно без разбора строки). */
export const BUILTIN_YO_COUNT = YO_COUNT;

let cache: Record<string, string> | null = null;

/**
 * Разбирает компактный текст в словарь слово→слово.
 * Экспортируется отдельно, чтобы тесты могли проверять формат.
 */
export function parseYoCompact(text: string): Record<string, string> {
	const dict: Record<string, string> = {};
	const sections = text.split('\n\n');

	const [single = '', multi = '', exceptions = ''] = sections;

	// Секция A: единственная «е» → «ё».
	for (const word of single.split('\n')) {
		if (!word) continue;
		dict[word] = word.replace('е', 'ё');
	}

	// Секция B: `слово<TAB>индекс`.
	for (const line of multi.split('\n')) {
		if (!line) continue;
		const tab = line.indexOf('\t');
		const word = line.slice(0, tab);
		const index = Number(line.slice(tab + 1));
		dict[word] = `${word.slice(0, index)}ё${word.slice(index + 1)}`;
	}

	// Секция C: `слово<TAB>значение` (исключения).
	for (const line of exceptions.split('\n')) {
		if (!line) continue;
		const tab = line.indexOf('\t');
		dict[line.slice(0, tab)] = line.slice(tab + 1);
	}

	return dict;
}

/**
 * Возвращает встроенный словарь, разбирая компактную строку один раз.
 * Результат кэшируется на весь жизненный цикл плагина.
 */
export function getBuiltinYoDictionary(): Record<string, string> {
	if (cache === null) cache = parseYoCompact(YO_COMPACT);
	return cache;
}
