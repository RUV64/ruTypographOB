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
 */
import { SHY } from '../constants';
import type { Transform } from '../types';

export const addSoftHyphens: Transform = (text, ctx) => {
	const minLen = ctx.settings.minWordLength;
	let count = 0;

	const result = text.replace(/([а-яё\u00AD]+(?:-[а-яё\u00AD]+)*)/gi, (word) => {
		// Идемпотентность: слово уже с мягким переносом — не трогаем.
		if (word.includes(SHY)) return word;

		// Обрабатываем каждую часть составного слова отдельно.
		const processed = word.split('-').map(part => {
			if (part.length < minLen) return part;

			const hyphenated = ctx.hypher.hyphenate(part);

			// Hypher вернул 1 слог — не нашёл места переноса.
			if (hyphenated.length === 1) return part;

			// Склеиваем слоги через SHY.
			return hyphenated.join(SHY);
		}).join('-');

		if (processed !== word) count++;
		return processed;
	});

	return { text: result, count };
};
