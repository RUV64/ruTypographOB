/**
 * Распознавание заголовков Markdown для правил, которые не должны
 * трогать заголовки. Поддерживаются оба диалекта:
 *
 *   • ATX — `#` … `######`, в том числе `# Заголовок #`;
 *   • Setext — текст с подчёркиванием `===` (h1) или `---` (h2),
 *     в том числе из нескольких строк текста над подчёркиванием.
 *
 * Общее для обоих форматов:
 *   • до трёх ведущих пробелов/табуляций (ограничение CommonMark);
 *   • контейнеры: цитата `> `, список `- ` / `* ` / `+ `, нумерованный
 *     список `1. ` / `1) ` (в том числе вложенные);
 *   • CRLF: завершающий `\r` не мешает распознаванию.
 *
 * НЕ считаются заголовками:
 *   • `#тег` — Obsidian-тег, после решёток нет пробела;
 *   • `#######` — семь решёток, это уже не заголовок;
 *   • строки с четырьмя и более ведущими пробелами — код;
 *   • frontmatter (открывающая `---`, содержимое, закрывающая `---`);
 *   • таблицы и строки fenced-кода.
 *
 * Тонкий момент: `---` после текста без пустой строки — по CommonMark
 * это setext h2, а не горизонтальная линия. Горизонтальная линия после
 * пустой строки заголовком не считается.
 */
function stripContainers(line: string): string {
	return line.replace(/\r$/, '').replace(
		/^[ \t]{0,3}(?:(?:>[ \t]?)|(?:[-*+][ \t]+)|(?:\d{1,9}[.)][ \t]+))*/,
		''
	);
}

const ATX = /^#{1,6}(?:[ \t]+[^\n]*)?$/;
const SETEXT_UNDERLINE = /^(=+|-+)[ \t]*$/;

/** Возвращает true, если строка целиком является ATX-заголовком h1..h6. */
export function isHeadingLine(line: string): boolean {
	return ATX.test(stripContainers(line));
}

/** Уровень setext-подчёркивания: 1 для `===`, 2 для `---`, иначе null. */
function setextLevel(line: string): 1 | 2 | null {
	const rest = stripContainers(line);
	const m = SETEXT_UNDERLINE.exec(rest);
	if (!m) return null;
	return m[1][0] === '=' ? 1 : 2;
}

/** Может ли эта строка быть текстом setext-заголовка. */
function isSetextTextLine(line: string): boolean {
	const rest = stripContainers(line);
	if (!rest.trim()) return false;
	if (ATX.test(rest)) return false;
	if (SETEXT_UNDERLINE.test(rest)) return false;
	if (/^(?:`{3,}|~{3,})/.test(rest)) return false; // граница fenced code
	if (rest.startsWith('|')) return false;           // строка таблицы
	return true;
}

/** Индекс закрывающей строки frontmatter или -1, если его нет. */
function frontmatterEnd(lines: string[]): number {
	if (!lines.length || lines[0].replace(/\r$/, '').trim() !== '---') return -1;
	for (let i = 1; i < lines.length; i++) {
		const t = lines[i].replace(/\r$/, '').trim();
		if (t === '---' || t === '...') return i;
	}
	return -1;
}

/**
 * Флаги по строкам текста: true, если строка входит в заголовок
 * (ATX, setext-подчёркивание или текст setext-заголовка).
 */
export function headingLineFlags(text: string): boolean[] {
	const lines = text.split('\n');
	const flags = lines.map(isHeadingLine);
	const fmEnd = frontmatterEnd(lines);

	for (let i = 1; i < lines.length; i++) {
		// frontmatter защищён protect() и не является заголовком.
		if (fmEnd !== -1 && i <= fmEnd) continue;
		if (!setextLevel(lines[i])) continue;

		// Подчёркивание без текста над ним — горизонтальная линия,
		// а не setext-заголовок.
		const textLines: number[] = [];
		for (let j = i - 1; j >= 0; j--) {
			if (fmEnd !== -1 && j === fmEnd) break;
			if (!isSetextTextLine(lines[j])) break;
			textLines.push(j);
		}
		if (!textLines.length) continue;

		flags[i] = true;
		for (const j of textLines) flags[j] = true;
	}

	return flags;
}
