/**
 * Вычисляет множество индексов строк, находящихся внутри
 * защищённых multi-line конструкций Markdown/Obsidian:
 *   • fenced code: ``` … ``` или ~~~ … ~~~
 *   • block math:  $$ … $$
 *   • frontmatter: --- … --- в начале файла
 *
 * Маркеры (строки с ``` / ~~~ / $$ / ---) тоже включаются в Set —
 * их нельзя типографировать.
 *
 * Незакрытые конструкции (в процессе редактирования) считаются
 * «до конца файла» — перестраховка: лучше не трогать, чем сломать.
 *
 * Однострочные `$$x$$` НЕ считаются многострочными — их protect
 * обработает на уровне одной строки.
 */
export function computeProtectedLines(lines: string[]): Set<number> {
	const result = new Set<number>();
	let inFence: '`' | '~' | null = null;
	let inBlockMath = false;
	let inFrontmatter = false;
	let fmStart = -1;

	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		const trimmed = line.trimStart();

		// Frontmatter — только в самом начале файла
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

		// Внутри fenced code — закрытие той же серией тиков/тильд
		if (inFence) {
			result.add(i);
			const close = trimmed.match(/^(`{3,}|~{3,})\s*$/);
			if (close && close[1][0] === inFence) {
				inFence = null;
			}
			continue;
		}

		// Внутри block math
		if (inBlockMath) {
			result.add(i);
			if (line.includes('$$')) {
				inBlockMath = false;
			}
			continue;
		}

		// Открытие fenced code
		const open = trimmed.match(/^(`{3,}|~{3,})/);
		if (open) {
			inFence = open[1][0] as '`' | '~';
			result.add(i);
			continue;
		}

		// Открытие block math (только если $$ в начале строки)
		if (trimmed.startsWith('$$')) {
			const rest = trimmed.slice(2);
			if (rest.includes('$$')) {
				// Однострочный $$…$$ — protect закроет на уровне строки
				continue;
			}
			inBlockMath = true;
			result.add(i);
			continue;
		}
	}

	return result;
}
