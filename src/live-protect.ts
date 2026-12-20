/**
 * Защита multi-line конструкций для live-режима.
 *
 * Проблема: protect() работает на ОДНОЙ строке. Если пользователь
 * редактирует строку внутри ```code``` или $$math$$, protect не знает,
 * что она защищена — и типографика испортит код.
 *
 * Решение: отдельный проход по всему файлу, который возвращает Set
 * индексов «защищённых» строк. applyLiveLine проверяет:
 *   if (protectedLines.has(lineNum)) return;
 *
 * Почему не AST-markdown:
 *   • parser тяжёлый (~500 КБ), медленный (~10 мс на 1000 строк);
 *   • нужна поддержка ТОЛЬКО четырёх конструкций (fence, math, frontmatter);
 *   • простой regex-парсер справляется за ~1 мс и не даёт ложных
 *     срабатываний на «нестандартном» markdown.
 *
 * Ограничения:
 *   • inline-код (`code`) НЕ защищён на уровне файла — protect на строке
 *     его закроет;
 *   • незакрытые конструкции считаются «до конца файла» — перестраховка:
 *     лучше не трогать лишнее, чем сломать код;
 *   • setext headings (`---` под текстом) могут ложно распознаться
 *     как открытие блока math/frontmatter — редкость, компромисс.
 */
export function computeProtectedLines(lines: string[]): Set<number> {
	const result = new Set<number>();

	// Состояние автомата — три независимых флага.
	let inFence: '`' | '~' | null = null;  // открытый fence (тип разделителя)
	let inBlockMath = false;                // открытый $$ … $$
	let inFrontmatter = false;              // открытый frontmatter
	let fmStart = -1;                       // индекс открывающего ---

	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		const trimmed = line.trimStart(); // для проверки «строка начинается с…»

		// ─── 1. Frontmatter ─────────────────────────────────────────────
		// Только в самом начале файла (i === 0). Если файл начинается
		// с «---», всё до следующего «---» — frontmatter (даже если
		// внутри есть ``` или $$).
		if (i === 0 && line.trim() === '---') {
			inFrontmatter = true;
			fmStart = i;
			result.add(i);
			continue;
		}
		if (inFrontmatter) {
			result.add(i);
			if (i > fmStart && line.trim() === '---') {
				inFrontmatter = false;
			}
			continue;
		}

		// ─── 2. Внутри fenced code ──────────────────────────────────────
		// Закрытие — серия того же символа (` или ~) длиной ≥3,
		// без текста после (только пробелы).
		if (inFence) {
			result.add(i);
			const close = trimmed.match(/^(`{3,}|~{3,})\s*$/);
			if (close && close[1][0] === inFence) {
				inFence = null;
			}
			continue;
		}

		// ─── 3. Внутри block math ───────────────────────────────────────
		// Закрытие — если строка содержит `$$` в любом месте.
		// Простая эвристика: пользователь редко пишет `$$` в тексте
		// внутри формулы.
		if (inBlockMath) {
			result.add(i);
			if (line.includes('$$')) {
				inBlockMath = false;
			}
			continue;
		}

		// ─── 4. Открытие fenced code ────────────────────────────────────
		// Строка начинается с трёх и более ` или ~.
		const open = trimmed.match(/^(`{3,}|~{3,})/);
		if (open) {
			inFence = open[1][0] as '`' | '~';
			result.add(i);
			continue;
		}

		// ─── 5. Открытие block math ─────────────────────────────────────
		// Строка начинается с `$$`. Если на этой же строке есть второе `$$`
		// (однострочный $$x$$) — не считаем многострочным: protect
		// обработает на уровне строки.
		if (trimmed.startsWith('$$')) {
			const rest = trimmed.slice(2);
			if (rest.includes('$$')) {
				continue; // однострочный — не добавляем в Set
			}
			inBlockMath = true;
			result.add(i);
			continue;
		}
	}

	return result;
}

/** Пустой результат защиты (когда маркеров в тексте нет). */
export const EMPTY_PROTECTED: ReadonlySet<number> = new Set();

/**
 * Быстрая проверка, есть ли в тексте вообще повод для разбора:
 * нет ``` / ~~~ и `$$`, файл не начинается с `---` (frontmatter).
 */
function hasNoProtectedMarkers(text: string): boolean {
	return !text.includes('```') && !text.includes('~~~') && !text.includes('$$') && !text.startsWith('---');
}

/** Защищённые строки по тексту документа (fast-path без маркеров — пустой Set). */
export function protectedLinesForText(text: string): ReadonlySet<number> {
	if (hasNoProtectedMarkers(text)) return EMPTY_PROTECTED;
	return computeProtectedLines(text.split('\n'));
}

/**
 * Кэш защищённых строк по тексту документа.
 *
 * live-режим вызывает проверку многократно (правки, движение курсора),
 * а полный разбор документа дешёвым не назвать. Пока текст не изменился,
 * возвращаем прошлый результат — тяжёлый разбор пропускается.
 */
export class ProtectedLinesCache {
	private lastText: string | null = null;
	private lastLines: ReadonlySet<number> = EMPTY_PROTECTED;

	get(text: string): ReadonlySet<number> {
		if (this.lastText === text) return this.lastLines;
		this.lastText = text;
		this.lastLines = protectedLinesForText(text);
		return this.lastLines;
	}
}
