/**
 * Расстановка мягких переносов через Hypher.
 *
 * Регекс `([а-яё\u00AD]+(?:-[а-яё\u00AD]+)*)`:
 *   • [а-яё\u00AD]+ — буквы + уже вставленный SHY (для идемпотентности);
 *   • (?:-[а-яё\u00AD]+)* — дефис + буквы, повторяется (для «какой-то»,
 *     «когда-нибудь»).
 *
 * Проблема: Hypher не понимает составные через дефис — он попытается
 * расставить переносы внутри «какой-то» как в одном слове, что
 * неправильно. Поэтому split('-') + обработка частей + join('-').
 *
 * Идемпотентность:
 *   includes(SHY) — если слово уже содержит мягкий перенос, не трогаем.
 *   Благодаря toUnicode() в начале пайплайна здесь всегда \u00AD,
 *   даже если пользователь выбрал HTML-формат на выходе.
 *
 * Минимальная длина (minLen):
 *   part.length < minLen — пропускаем. Стандарт — 5 (2 слева + 3 справа
 *   или наоборот). Для «дом» (3) Hypher и сам бы не тронул, но проверка
 *   экономит цикл.
 *
 * hyphenated.length === 1:
 *   Hypher не нашёл ни одного места переноса (например, слово из
 *   одного слога или нет в паттернах) — возвращаем как было.
 *
 * Заголовки:
 *   при enableNoHyphensInHeadings не обрабатываются строки заголовков
 *   обоих диалектов — ATX (h1..h6) и Setext (`===` / `---`). Удаление
 *   уже стоящих там SHY делает отдельная трансформация
 *   stripHeadingSoftHyphens — она стоит после пользовательских замен
 *   и чистит переносы из любого источника.
 */
import { SHY } from '../constants';
import { headingLineFlags } from '../utils/headings';
import type { Transform } from '../types';

/**
 * Разбор списка исключений переносов: слова через запятую, точку с запятой,
 * пробел или перевод строки. Регистр не важен.
 */
export function parseHyphenExceptions(text: string): Set<string> {
	const set = new Set<string>();
	for (const raw of (text || '').split(/[\s,;]+/)) {
		const w = raw.trim().toLowerCase();
		if (w) set.add(w);
	}
	return set;
}

export const addSoftHyphens: Transform = (text, ctx) => {
	const minLen = ctx.settings.minWordLength;
	const exceptions = parseHyphenExceptions(ctx.settings.hyphenExceptions);
	const headingFlags = ctx.settings.enableNoHyphensInHeadings
		? headingLineFlags(text)
		: null;
	let count = 0;

	// Построчно: заголовок — отдельная строка, переводы строк сохраняем.
	const result = text.split('\n').map((line, i) => {
		if (headingFlags?.[i]) return line;

		return line.replace(/([а-яё\u00AD]+(?:-[а-яё\u00AD]+)*)/gi, (word) => {
			// Идемпотентность: слово уже с мягким переносом — не трогаем.
			if (word.includes(SHY)) return word;
			// Исключение целиком — не трогаем.
			if (exceptions.has(word.toLowerCase())) return word;

			// Обрабатываем каждую часть составного слова отдельно.
			const processed = word.split('-').map(part => {
				if (part.length < minLen || exceptions.has(part.toLowerCase())) return part;

				const hyphenated = ctx.hypher.hyphenate(part);

				// Hypher вернул 1 слог — не нашёл места переноса.
				if (hyphenated.length === 1) return part;

				// Склеиваем слоги через SHY.
				return hyphenated.join(SHY);
			}).join('-');

			if (processed !== word) count++;
			return processed;
		});
	}).join('\n');

	return { text: result, count };
};
