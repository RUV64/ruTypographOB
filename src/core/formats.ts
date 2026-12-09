/**
 * Режимы обработки по формату (по мотивам polytypo): text / html / yaml.
 *
 * Реализовано собственными минимальными сканерами — без внешних зависимостей
 * (принцип проекта: ноль рантайм-зависимостей). Правила применяются только
 * к «прозе»:
 *   • html — к текстовым узлам (теги, атрибуты, комментарии и содержимое
 *     «кодовых» элементов не трогаются);
 *   • yaml — к значениям перечисленных ключей (простые скаляры).
 *
 * В каждом режиме результат — исходная строка с набором замен только в
 * текстовых фрагментах; разметка возвращается байт-в-байт.
 */

/** Элементы HTML, содержимое которых не трогаем (как в polytypo). */
export const HTML_SKIPPED_ELEMENTS: readonly string[] = [
	'code', 'pre', 'kbd', 'samp', 'var', 'script', 'style', 'textarea', 'svg', 'math'
];

/** Разбивает HTML на фрагменты и прогоняет `transform` по текстовым узлам. */
export function transformHtml(html: string, transform: (text: string) => string): string {
	const skip = new Set(HTML_SKIPPED_ELEMENTS);
	let out = '';
	let i = 0;
	let skipDepth = 0;

	const emitText = (segment: string): void => {
		out += skipDepth > 0 ? segment : transform(segment);
	};

	while (i < html.length) {
		const lt = html.indexOf('<', i);
		if (lt < 0) {
			emitText(html.slice(i));
			break;
		}
		emitText(html.slice(i, lt));

		// Комментарий <!-- … -->.
		if (html.startsWith('<!--', lt)) {
			const end = html.indexOf('-->', lt + 4);
			const stop = end < 0 ? html.length : end + 3;
			out += html.slice(lt, stop);
			i = stop;
			continue;
		}

		const gt = html.indexOf('>', lt);
		if (gt < 0) {
			out += html.slice(lt);
			break;
		}
		const tag = html.slice(lt, gt + 1);
		const m = /^<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9-]*)/.exec(tag);
		if (m && skip.has(m[2].toLowerCase())) {
			if (m[1] === '/') skipDepth = Math.max(0, skipDepth - 1);
			else if (!tag.endsWith('/>')) skipDepth++;
		}
		out += tag;
		i = gt + 1;
	}
	return out;
}

/**
 * Прогоняет `transform` по значениям ключей `keys` в YAML.
 * Обрабатываются простые скаляры (plain и двойные кавычки). Блочные скаляры
 * (`|`, `>`) и одинарные кавычки с экранированием не трогаются.
 */
export function transformYaml(yaml: string, keys: readonly string[], transform: (text: string) => string): string {
	const wanted = new Set(keys);
	const lines = yaml.split('\n');
	const out: string[] = [];
	let blockIndent = -1;

	for (const line of lines) {
		// Внутри блочного скаляра — до строки с меньшим или равным отступом.
		if (blockIndent >= 0) {
			const indent = line.length - line.trimStart().length;
			if (line.trim() === '' || indent > blockIndent) {
				out.push(line);
				continue;
			}
			blockIndent = -1;
		}

		const m = /^(\s*)([^#:\s][^:]*?):(\s*)(.*)$/.exec(line);
		if (!m) {
			out.push(line);
			continue;
		}
		const [, indent, key, gap, value] = m;
		if (!wanted.has(key.trim())) {
			out.push(line);
			continue;
		}
		// Блочный скаляр или пустое значение — оставляем как есть.
		const isBlockScalar = value.startsWith('|') || value.startsWith('>');
		if (value === '' || isBlockScalar || value.startsWith("'")) {
			if (isBlockScalar) blockIndent = indent.length;
			out.push(line);
			continue;
		}
		// Простой скаляр или двойные кавычки: обрабатываем содержимое.
		const quoted = /^"(.*)"$/.exec(value);
		out.push(quoted ? `${indent}${key}:${gap}"${transform(quoted[1])}"` : `${indent}${key}:${gap}${transform(value)}`);
	}
	return out.join('\n');
}
