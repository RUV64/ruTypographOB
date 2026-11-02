import { NBSP, SHY } from './constants';

/**
 * Приводит HTML-сущности к Unicode-символам. Вызывается в начале
 * пайплайна — дальше всё работает с однородным текстом.
 */
export function toUnicode(text: string): string {
	return text
		.replace(/&nbsp;/gi, NBSP)
		.replace(/&shy;/gi, SHY);
}

/**
 * Обратная конвертация. Если пользователь выбрал Unicode-режим —
 * возвращает текст без изменений.
 */
export function fromUnicode(text: string, useUnicodeEntities: boolean): string {
	if (useUnicodeEntities) return text;
	return text
		.replace(/\u00A0/g, '&nbsp;')
		.replace(/\u00AD/g, '&shy;');
}
