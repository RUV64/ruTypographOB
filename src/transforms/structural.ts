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

/**
 * Заменяет типографские маркеры списка (`•`, `·`, `‣`, `◦`, `▪`, `●`, `○`, `∙`)
 * на markdown-дефис. Частый результат вставки из Word/веба.
 */
export const structuralBulletMarkers: Transform = (text) =>
	mapUnprotected(text, (line) => line.replace(/^(\s*(?:>[ \t]*)*)([•·‣◦▪●○∙])/u, '$1-'));

/** Удаляет пустые маркеры списка (строки, состоящие только из `-`/`*`/`+`/`1.`). */
export const structuralEmptyListMarkers: Transform = (text) => {
	const lines = text.split('\n');
	const protectedLines = computeProtectedLines(lines);
	const out: string[] = [];
	let count = 0;
	for (let i = 0; i < lines.length; i++) {
		if (!protectedLines.has(i) && /^\s*(?:>[ \t]*)*(?:[-*+]|\d+[.)])[ \t]*$/.test(lines[i])) {
			count++;
			continue;
		}
		out.push(lines[i]);
	}
	return { text: out.join('\n'), count };
};

/**
 * Ставит знак сноски `[^n]` ПОСЛЕ знака препинания (русская норма):
 * «слово[^1].» → «слово.[^1]».
 */
export const structuralFootnotePunctuation: Transform = (text) =>
	mapUnprotected(text, (line) => line.replace(/(\S)(\[\^[^\]]+\])([.,;:!?…]+)(?=\s|$)/g, '$1$3$2'));

/** Убирает пробелы внутри markdown-ссылок: `[ текст ]( url )` → `[текст](url)`. */
export const structuralLinkSpacing: Transform = (text) =>
	mapUnprotected(text, (line) =>
		line
			.replace(/\[\s+([^\]]*?)\s*\]\(\s*([^)]*?)\s*\)/g, '[$1]($2)')
			.replace(/\[\[\s*([^\]]*?)\s*\]\]/g, '[[$1]]')
	);

/** Единый маркер неупорядоченного списка: `*`/`+` (следом пробел) → `-`. */
export const structuralUnorderedStyle: Transform = (text) =>
	mapUnprotected(text, (line) => line.replace(/^(\s*(?:>[ \t]*)*)[*+]([ \t]+)/, '$1-$2'));

/** Пробел после `>` в цитате: `>текст` → `> текст`. */
export const structuralBlockquoteStyle: Transform = (text) =>
	mapUnprotected(text, (line) => line.replace(/^(\s*)(>+)(?![ \t>])(?=\S)/, '$1$2 '));

/**
 * Склеивает строки, разорванные переносом с дефисом: «слово-\nпродолжение» →
 * «словопродолжение» (дефис убирается). Не трогает защищённые блоки и строки,
 * где следующая начинается не с буквы.
 */
export const structuralHyphenatedLineBreaks: Transform = (text) => {
	const lines = text.split('\n');
	const protectedLines = computeProtectedLines(lines);
	const out: string[] = [];
	let count = 0;
	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		const next = lines[i + 1];
		const canJoin = next !== undefined
			&& !protectedLines.has(i) && !protectedLines.has(i + 1)
			&& /[а-яёa-z]-$/i.test(line)
			&& /^[а-яёa-z]/i.test(next);
		if (canJoin) {
			out.push(line.slice(0, -1) + next);
			count++;
			i++;
		} else {
			out.push(line);
		}
	}
	return { text: out.join('\n'), count };
};

/**
 * Пробел после маркера списка: `-пункт` → `- пункт` (и `1.пункт` → `1. пункт`).
 * Маркер — в начале строки (после отступа/цитаты) и сразу переходит в букву,
 * поэтому `-5`, `--`, `- -` не задеваются.
 */
export const structuralListMarkerSpace: Transform = (text) =>
	mapUnprotected(text, (line) =>
		line
			.replace(/^(\s*(?:>[ \t]*)*)([*+-])(?=\p{L})/u, '$1$2 ')
			.replace(/^(\s*(?:>[ \t]*)*)(\d+[.)])(?=\p{L})/u, '$1$2 ')
	);

/**
 * Схлопывает повторяющиеся маркеры одного вида: `- - пункт` → `- пункт`
 * (то же для `*`/`+`). Разные маркеры (`- * …`) не склеиваются.
 */
export const structuralConsecutiveListMarkers: Transform = (text) =>
	mapUnprotected(text, (line) =>
		line.replace(/^(\s*(?:>[ \t]*)*)([-*+])(?:[ \t]+\2)+(?=[ \t]+\S)/, '$1$2')
	);

/**
 * Убирает пустые строки между элементами списка (в т.ч. чек-листа) — список
 * остаётся «плотным». Пустая строка сохраняется, если она не между двумя
 * элементами списка (перед списком, после него, между абзацами).
 */
export const structuralListBlankLines: Transform = (text) => {
	const lines = text.split('\n');
	const protectedLines = computeProtectedLines(lines);
	const isItem = (l: string): boolean => /^\s*(?:>[ \t]*)*(?:[-*+]|\d+[.)])[ \t]+\S/.test(l);
	const out: string[] = [];
	let count = 0;
	for (let i = 0; i < lines.length; i++) {
		const blank = lines[i].trim() === '' && !protectedLines.has(i);
		if (blank) {
			let p = i - 1;
			while (p >= 0 && lines[p].trim() === '') p--;
			let n = i + 1;
			while (n < lines.length && lines[n].trim() === '') n++;
			const prevItem = p >= 0 && !protectedLines.has(p) && isItem(lines[p]);
			const nextItem = n < lines.length && !protectedLines.has(n) && isItem(lines[n]);
			if (prevItem && nextItem) {
				count++;
				continue;
			}
		}
		out.push(lines[i]);
	}
	return { text: out.join('\n'), count };
};

/**
 * Убирает пробелы вокруг символов из настраиваемого набора
 * (`ctx.settings.spaceAroundChars`): «а / б» → «а/б». Пустой набор —
 * правило ничего не делает.
 */
export const structuralSpaceAroundChars: Transform = (text, ctx) => {
	const chars = (ctx.settings.spaceAroundChars || '').replace(/[\s[\]]/g, '');
	if (!chars) return { text, count: 0 };
	const cls = chars.replace(/[\\\]^-]/g, '\\$&');
	const re = new RegExp(`(\\S)[ \\t]+([${cls}])[ \\t]+`, 'g');
	return mapUnprotected(text, (line) => line.replace(re, '$1$2'));
};
