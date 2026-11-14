/**
 * Конвертация между Unicode-символами и HTML-сущностями.
 *
 * Принцип «однородного пайплайна»:
 *   • toUnicode() вызывается в НАЧАЛЕ — превращает все &nbsp;/&shy;
 *     в \u00A0/\u00AD, чтобы трансформации работали с однородным текстом;
 *   • fromUnicode() вызывается в КОНЦЕ — если пользователь выбрал
 *     HTML-режим, превращает символы обратно в сущности.
 *
 * Зачем это нужно:
 *   • addSoftHyphens проверяет `word.includes('\u00AD')` для идемпотентности.
 *     Без нормализации `при&shy;вет` не распознался бы как «уже с переносом»
 *     и Hypher попытался бы вставить второй перенос.
 *   • join* используют `[ \t]+` — не матчат `\u00A0`, поэтому уже
 *     расставленные NBSP не удваиваются.
 */
import { NBSP, SHY } from './constants';

/**
 * HTML-сущности → Unicode-символы.
 *
 * `gi` — регистронезависимо: ловит `&NBSP;`, `&Nbsp;` и т.п.
 * Хотя по спецификации HTML сущности регистрозависимы, реальные
 * пользователи иногда пишут заглавными — плагин это переживёт.
 */
export function toUnicode(text: string): string {
	return text
		.replace(/&nbsp;/gi, NBSP)
		.replace(/&shy;/gi, SHY);
}

/**
 * Unicode-символы → HTML-сущности, если пользователь выбрал HTML-режим.
 *
 * В Unicode-режиме — возвращает текст без изменений. Это дефолт,
 * потому что HTML-сущности в исходнике заметки ломают поиск по файлу
 * (`Ctrl+F` по `привет` не найдёт `при&shy;вет`), а `&shy;` в Obsidian
 * live-preview часто остаётся литералом.
 */
export function fromUnicode(text: string, useUnicodeEntities: boolean): string {
	if (useUnicodeEntities) return text;
	return text
		.replace(/\u00A0/g, '&nbsp;')
		.replace(/\u00AD/g, '&shy;');
}
