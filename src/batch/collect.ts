/**
 * Сбор файлов для пакетной обработки (RFC 0001, Фаза 7).
 *
 * Чистая логика без Obsidian и fs — легко тестируется.
 */

/** Преобразует маску (`templates/**`) в RegExp. */
export function maskToRegExp(mask: string): RegExp {
	const escaped = mask.trim().replace(/[.+^${}()|[\]\\]/g, '\\$&');
	// `**` — «любые пути», `*` — «в пределах сегмента». Разбираем одним проходом,
	// без placeholder-трюка (иначе маска могла бы «сломать» его подстрокой).
	let source = '';
	for (let i = 0; i < escaped.length; i++) {
		if (escaped[i] !== '*') {
			source += escaped[i];
		} else if (escaped[i + 1] === '*') {
			source += '.*';
			i++;
		} else {
			source += '[^/]*';
		}
	}
	return new RegExp(`^${source}$`);
}

/** Маски из многострочной строки настроек. */
export function parseExcludes(text: string): RegExp[] {
	return (text || '')
		.split('\n')
		.map((line) => line.trim())
		.filter((line) => line && !line.startsWith('#'))
		.map(maskToRegExp);
}

export function isExcluded(path: string, excludes: RegExp[]): boolean {
	return excludes.some((re) => re.test(path));
}

/**
 * Отбирает markdown-файлы внутри папки.
 * @param allPaths все md-пути vault
 * @param folder   текущая папка (без завершающего слэша)
 * @param recursive включать вложенные папки
 */
export function collectMarkdownPaths(
	allPaths: readonly string[],
	folder: string,
	recursive: boolean,
	excludes: RegExp[] = []
): string[] {
	const prefix = folder ? folder.replace(/\/+$/, '') + '/' : '';
	return allPaths
		.filter((path) => {
			if (folder && !path.startsWith(prefix)) return false;
			const rest = folder ? path.slice(prefix.length) : path;
			if (!rest) return false;
			if (!recursive && rest.includes('/')) return false;
			return !isExcluded(path, excludes);
		})
		.sort();
}

/** Папка для файла («a/b/c.md» → «a/b»), либо '' для корня vault. */
export function folderOf(path: string): string {
	const index = path.lastIndexOf('/');
	return index < 0 ? '' : path.slice(0, index);
}
