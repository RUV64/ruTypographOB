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

/**
 * Объединяет текущий список «своих ё-слов» с импортированным (по строкам).
 * Пустые строки и комментарии `#` пропускаются; дубликаты не добавляются.
 */
export function mergeYoWords(current: string, incoming: string): { text: string; added: number } {
	const lines = (current || '')
		.split('\n')
		.map((line) => line.trim())
		.filter(Boolean);
	const seen = new Set(lines.map((line) => line.toLowerCase()));
	let added = 0;

	for (const raw of (incoming || '').split('\n')) {
		const line = raw.trim();
		if (!line || line.startsWith('#')) continue;
		if (seen.has(line.toLowerCase())) continue;
		seen.add(line.toLowerCase());
		lines.push(line);
		added++;
	}

	return { text: lines.join('\n'), added };
}

/** Строки «своих ё-слов» без пустых строк и комментариев. */
export function listYoWords(text: string): string[] {
	return (text || '')
		.split('\n')
		.map((line) => line.trim())
		.filter((line) => line && !line.startsWith('#'));
}

/** Удаляет строку из списка «своих ё-слов». */
export function removeYoWord(text: string, line: string): string {
	return listYoWords(text).filter((item) => item !== line).join('\n');
}
