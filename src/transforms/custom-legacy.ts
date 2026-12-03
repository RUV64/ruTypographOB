/**
 * Разбор и миграция «пользовательских замен» (RFC 0001, Фаза 2c).
 *
 * Новый формат (три отдельные секции, каждая — свой простой синтаксис):
 *   • Замены (customRulesText):
 *       # комментарий
 *       текст -> замена               — литеральная замена
 *       ~регулярка/флаги -> замена    — регулярка (флаги после последнего «/»)
 *   • Защита (protectedPhrasesText):
 *       фраза                          — не типографировать
 *       фраза -> замена                — принудительная замена
 *   • Свои ё-слова (yoWordsText):
 *       елка -> ёлка
 *
 * Здесь же — разбор СТАРОГО формата (`customReplacements`) и миграция
 * старой строки в три новые секции (без потерь).
 */
export interface ParsedRule {
	kind: 'plain' | 'regex';
	source: string;
	flags: string;
	replacement: string;
}

/** Разбор нового формата секции «Замены». */
export function parseRulesText(text: string): ParsedRule[] {
	const rules: ParsedRule[] = [];
	for (const raw of text.split('\n')) {
		const line = raw.trim();
		if (!line || line.startsWith('#')) continue;
		const arrow = line.indexOf('->');
		if (arrow < 0) continue;
		const left = line.slice(0, arrow).trim();
		const right = line.slice(arrow + 2).trim();
		if (!left) continue;

		if (left.startsWith('~')) {
			const body = left.slice(1);
			const slash = body.lastIndexOf('/');
			const source = slash > 0 ? body.slice(0, slash) : body;
			const flags = slash > 0 ? body.slice(slash + 1) : 'g';
			rules.push({ kind: 'regex', source, flags: flags || 'g', replacement: right });
		} else {
			rules.push({ kind: 'plain', source: left, flags: 'g', replacement: right });
		}
	}
	return rules;
}

/** Разбор секции «Свои ё-слова»: `елка -> ёлка`. */
export function parseYoWords(text: string): Array<{ wrong: string; right: string }> {
	const out: Array<{ wrong: string; right: string }> = [];
	for (const raw of text.split('\n')) {
		const line = raw.trim();
		if (!line || line.startsWith('#')) continue;
		const arrow = line.indexOf('->');
		if (arrow < 0) continue;
		const wrong = line.slice(0, arrow).trim();
		const right = line.slice(arrow + 2).trim();
		if (wrong && right) out.push({ wrong, right });
	}
	return out;
}

/**
 * Извлекает ё-слова из УСТАРЕВШЕГО поля `customReplacements`:
 * строки с «ё» без «|» (например, «ёлка»). Строки-замены и защиты
 * (`!`), а также комментарии — пропускаются.
 */
export function parseLegacyYoWords(text: string): Array<{ wrong: string; right: string }> {
	const out: Array<{ wrong: string; right: string }> = [];
	for (const raw of (text || '').split('\n')) {
		const line = raw.trim();
		if (!line || line.startsWith('#') || line.startsWith('!')) continue;
		if (line.includes('|')) continue;
		if (!/[ёЁ]/.test(line)) continue;
		out.push({ wrong: line.replace(/[ёЁ]/g, 'е').toLowerCase(), right: line });
	}
	return out;
}

/** Разбор секции «Защита»: `фраза` или `фраза -> замена`. */
export function parseProtectedPhrases(text: string): Array<{ phrase: string; replacement: string | null }> {
	const out: Array<{ phrase: string; replacement: string | null }> = [];
	for (const raw of text.split('\n')) {
		const line = raw.trim();
		if (!line || line.startsWith('#')) continue;
		const arrow = line.indexOf('->');
		if (arrow < 0) {
			out.push({ phrase: line, replacement: null });
		} else {
			const phrase = line.slice(0, arrow).trim();
			const replacement = line.slice(arrow + 2).trim();
			if (phrase) out.push({ phrase, replacement: replacement || null });
		}
	}
	return out;
}

/**
 * Разбирает строки защит, начинающиеся с «!»: `!фраза` или `!фраза -> замена`.
 * Возвращает фразы в порядке следования; используется в protect().
 */
export function parseProtectedLines(text: string): Array<{ phrase: string; replacement: string | null }> {
	const out: Array<{ phrase: string; replacement: string | null }> = [];
	for (const raw of (text || '').split('\n')) {
		const trimmed = raw.trim();
		if (!trimmed.startsWith('!')) continue;
		const body = trimmed.slice(1).trim();
		if (!body) continue;

		const hasArrow = body.includes('->');
		const [phrase, replacement] = hasArrow
			? body.split('->').map((s) => s.trim())
			: [body, null];
		if (!phrase) continue;
		out.push({ phrase, replacement: replacement || null });
	}
	return out;
}

/** Разбор СТАРОГО формата в структурированные правила (для fallback и миграции). */
export function parseLegacyReplacements(text: string): ParsedRule[] {
	const rules: ParsedRule[] = [];
	for (const raw of text.split('\n')) {
		const line = raw.trim();
		if (!line || line.startsWith('#') || line.startsWith('!')) continue;

		const arrow = line.indexOf('->');
		const pipe = line.indexOf('|');
		let left: string;
		let right: string;
		if (arrow >= 0) {
			left = line.slice(0, arrow).trim();
			right = line.slice(arrow + 2).trim();
		} else if (pipe >= 0) {
			left = line.slice(0, pipe).trim();
			right = line.slice(pipe + 1).trim();
		} else {
			continue;
		}
		if (!left) continue;

		if (left.startsWith('/')) {
			// `/шаблон/флаги` — разбираем по ПОСЛЕДНЕМУ слэшу (flags после него).
			const lastSlash = left.lastIndexOf('/');
			const source = lastSlash > 0 ? left.slice(1, lastSlash) : '';
			const flags = lastSlash > 0 ? left.slice(lastSlash + 1) : '';
			// Не валидная регулярка — пропускаем (как в v1).
			if (!source || !/^[gimsuy]*$/.test(flags)) continue;
			rules.push({ kind: 'regex', source, flags: flags || 'g', replacement: right });
		} else {
			rules.push({ kind: 'plain', source: left, flags: 'g', replacement: right });
		}
	}
	return rules;
}

/**
 * Миграция старой строки в три новые секции (без потерь).
 * Идемпотентна: повторный вызов на результате вернёт то же.
 */
export function migrateLegacy(text: string): { rulesText: string; protectedText: string; yoText: string } {
	const rules: string[] = [];
	const protectedLines: string[] = [];
	const yo: string[] = [];

	for (const raw of text.split('\n')) {
		const line = raw.trim();
		if (!line || line.startsWith('#')) continue;

		if (line.startsWith('!')) {
			protectedLines.push(line.slice(1).trim());
			continue;
		}
		if (line.includes('|') || line.includes('->')) {
			const arrow = line.indexOf('->');
			const pipe = line.indexOf('|');
			let left: string;
			let right: string;
			if (arrow >= 0) {
				left = line.slice(0, arrow).trim();
				right = line.slice(arrow + 2).trim();
			} else {
				left = line.slice(0, pipe).trim();
				right = line.slice(pipe + 1).trim();
			}
			if (!left) continue;
			const m = left.match(/^\/(.*)\/([gimsuy]*)$/);
			if (m) rules.push(`~${m[1]}/${m[2] || 'g'} -> ${right}`);
			else if (!left.startsWith('/')) rules.push(`${left} -> ${right}`);
			continue;
		}
		if (/[ёЁ]/.test(line)) {
			yo.push(`${line.replace(/[ёЁ]/g, 'е').toLowerCase()} -> ${line}`);
		}
	}

	return {
		rulesText: rules.join('\n'),
		protectedText: protectedLines.join('\n'),
		yoText: yo.join('\n')
	};
}

/**
 * Собирает защитные строки для protect() из двух источников:
 * устаревшего `customReplacements` (строки с `!`) и новой секции
 * `protectedPhrasesText`. Возвращает строку в старом формате (`!фраза`).
 */
export function combineProtectedLines(customReplacements: string, protectedPhrasesText: string): string {
	const lines: string[] = [];
	for (const raw of (customReplacements || '').split('\n')) {
		if (raw.trim().startsWith('!')) lines.push(raw.trim());
	}
	for (const raw of (protectedPhrasesText || '').split('\n')) {
		const line = raw.trim();
		if (!line || line.startsWith('#')) continue;
		if (!line.startsWith('!')) lines.push(`!${line}`);
	}
	return lines.join('\n');
}
