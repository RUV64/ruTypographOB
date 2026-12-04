/**
 * Пользовательский словарь ёфикатора: добавление слов (релиз 3.0, §4).
 *
 * Слово приводится к паре `е-форма -> ё-форма` и дописывается в список
 * «Свои ё-слова» (`yoWordsText`). Дубликаты не добавляются. Модуль headless.
 */

export interface AddYoWordResult {
	text: string;
	added: boolean;
	reason?: 'empty' | 'no-yo' | 'exists';
}

/** Готовит строку правила для слова с «ё». */
export function toYoRule(word: string): string | null {
	const trimmed = word.trim();
	if (!trimmed) return null;
	if (!/[ёЁ]/.test(trimmed)) return null;
	return `${trimmed.replace(/[ёЁ]/g, 'е').toLowerCase()} -> ${trimmed}`;
}

/** Добавляет слово в текст «Свои ё-слова», если его там ещё нет. */
export function addYoWord(current: string, word: string): AddYoWordResult {
	const rule = toYoRule(word);
	if (!rule) {
		return { text: current, added: false, reason: word.trim() ? 'no-yo' : 'empty' };
	}

	const lines = (current || '').split('\n').map((line) => line.trim());
	if (lines.some((line) => line.toLowerCase() === rule.toLowerCase())) {
		return { text: current, added: false, reason: 'exists' };
	}

	const base = (current || '').replace(/\s*$/, '');
	return { text: base ? `${base}\n${rule}` : rule, added: true };
}
