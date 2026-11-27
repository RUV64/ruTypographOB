/**
 * Удаление мягких переносов из заголовков Markdown.
 *
 * Работает в паре с addSoftHyphens: тот не расставляет переносы в
 * заголовках, а этот убирает SHY, которые уже были в тексте или
 * появились из пользовательских замен. Поддерживаются оба диалекта —
 * ATX (`# …`) и Setext (текст + `===` / `---`).
 *
 * Почему alwaysOn с собственной проверкой настройки:
 *   режим hyphens-only выключает все правила с enabledKey. Если бы
 *   очистка заголовков использовала enabledKey, она бы не сработала
 *   именно в команде «Только переносы» — а это основной сценарий.
 *   Поэтому запись в PIPELINE — alwaysOn, а флаг проверяется здесь.
 *
 * Счётчик count — число удалённых символов SHY (не число строк).
 */
import { SHY } from '../constants';
import { headingLineFlags } from '../utils/headings';
import type { Transform } from '../types';

export const stripHeadingSoftHyphens: Transform = (text, ctx) => {
	if (!ctx.settings.enableNoHyphensInHeadings) return { text, count: 0 };

	const headingFlags = headingLineFlags(text);
	let count = 0;
	const result = text.split('\n').map((line, i) => {
		if (!headingFlags[i] || !line.includes(SHY)) return line;

		count += line.split(SHY).length - 1;
		return line.split(SHY).join('');
	}).join('\n');

	return { text: result, count };
};
