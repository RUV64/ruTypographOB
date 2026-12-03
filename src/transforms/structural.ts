/**
 * Структурные правила (релиз 3.0).
 *
 * В отличие от «инлайн»-правил пайплайна, эти правила работают построчно
 * и меняют структуру Markdown: хвостовые пробелы, пустые строки, финальный
 * перевод строки, пунктуация в заголовках.
 *
 * Защита: строки внутри ```, ~~~, $$…$$ и frontmatter НЕ трогаются
 * (см. computeProtectedLines). Это критично — иначе правило испортит код.
 *
 * Сигнатура совпадает с Transform, поэтому правила можно описывать в реестре
 * так же, как инлайн-правила, но запускать отдельным проходом.
 */
import { computeProtectedLines } from '../live-protect';
import type { Transform } from '../types';

/** Прогоняет построчную функцию по неохраняемым строкам. */
function mapUnprotected(text: string, fn: (line: string) => string): { text: string; count: number } {
	const lines = text.split('\n');
	const protectedLines = computeProtectedLines(lines);
	let count = 0;
	for (let i = 0; i < lines.length; i++) {
		if (protectedLines.has(i)) continue;
		const next = fn(lines[i]);
		if (next !== lines[i]) {
			lines[i] = next;
			count++;
		}
	}
	return { text: lines.join('\n'), count };
}

/** Хвостовые пробелы и табы в конце строк. */
export const structuralTrailingSpaces: Transform = (text) =>
	mapUnprotected(text, (line) => line.replace(/[ \t]+$/, ''));

/**
 * Схлопывает идущие подряд пустые строки до одной.
 * Пустые строки внутри защищённых блоков сохраняются.
 */
export const structuralBlankLines: Transform = (text) => {
	const lines = text.split('\n');
	const protectedLines = computeProtectedLines(lines);
	const out: string[] = [];
	let count = 0;
	let prevBlank = false;

	for (let i = 0; i < lines.length; i++) {
		const isBlank = lines[i].trim() === '';
		const isProtected = protectedLines.has(i);
		if (isBlank && !isProtected && prevBlank) {
			count++;
			continue;
		}
		out.push(lines[i]);
		prevBlank = isBlank && !isProtected;
	}
	return { text: out.join('\n'), count };
};

/** Ровно один перевод строки в конце файла (не в пустом файле). */
export const structuralFinalNewline: Transform = (text) => {
	if (text === '') return { text, count: 0 };
	const normalized = text.replace(/\n*$/, '\n');
	return normalized === text ? { text, count: 0 } : { text: normalized, count: 1 };
};

/**
 * Убирает точку (и подобную пунктуацию) в конце заголовков ATX.
 * HTML-сущности (`&amp;`) и закрывающие «#» не задеваются.
 */
export const structuralHeadingPunctuation: Transform = (text) =>
	mapUnprotected(text, (line) => {
		const match = line.match(/^(#{1,6}[ \t]+)(.*?)([ \t]*#*[ \t]*)$/u);
		if (!match) return line;
		const body = match[2];
		// Не трогаем HTML-сущность на конце (`&amp;`).
		if (/&[a-z]+;$/i.test(body)) return line;
		const stripped = body.replace(/[.,;:!?]+$/u, '');
		if (!stripped || stripped === body) return line;
		return `${match[1]}${stripped}${match[3]}`;
	});
