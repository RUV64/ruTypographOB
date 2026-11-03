/**
 * Маскирует «защищённые» регионы токенами \uE000N\uE001.
 *
 * Покрывает:
 *   • Markdown: frontmatter, fenced code (` ``` ` и `~~~`), inline code,
 *     wiki-links, embeds `![[…]]`, markdown-ссылки (со скобками в URL),
 *     reference-style ссылки/определения, autolinks `<https://…>`,
 *     блочная/инлайн math, теги.
 *   • HTML: комментарии `<!-- -->`, открывающие/закрывающие теги
 *     (с балансировкой кавычек в атрибутах), autolinks.
 *   • Obsidian: callout-маркеры, разделители таблиц, `%%комментарии%%`,
 *     теги `#тег`, `^block-id`.
 *   • Templater: `<% … %>`, `<%* … %>`.
 *   • A10: «!»-фразы из customReplacements.
 *
 * Порядок замен критичен:
 *   1.  frontmatter (с \r\n)
 *   2.  HTML-комментарии
 *   3.  callout-маркер
 *   4.  разделитель таблицы
 *   5.  fenced code (``` и ~~~) с привязкой к началу строки
 *   6.  inline code (с поддержкой `` `code with ` inside` ``)
 *   7.  Templater
 *   8.  %%комментарии%%
 *   9.  autolinks <https://…> и <mailto:…>
 *   10. inline-HTML (с балансировкой кавычек)
 *   11. wiki-links и embeds
 *   12. markdown-ссылки/изображения (со скобками в URL)
 *   13. reference-style ссылки: [text][ref], [text][], [text]
 *   14. reference-определения: [ref]: url
 *   15. блочная math $$…$$
 *   16. инлайн math $…$ (консервативно)
 *   17. теги #тег
 *   18. Obsidian block-id ^id
 *   19. «!»-фразы (A10)
 */
export function protect(
	text: string,
	customReplacements: string = ''
): { masked: string; restore: (s: string) => string } {
	const store: string[] = [];
	const put = (m: string) => `\uE000${store.push(m) - 1}\uE001`;

	let masked = text
		// 1. YAML frontmatter — \r?\n для Windows-файлов
		.replace(/^---\r?\n[\s\S]*?\r?\n---/, put)
		// 2. HTML-комментарии <!-- ... -->
		.replace(/<!--[\s\S]*?-->/g, put)
		// 3. Callout-маркер > [!note], > [!tip]-, >> [!warning]+
		.replace(/^(?:>[ \t]*)+\[![a-z-]+\][+-]?/gim, put)
		// 4. Разделитель таблицы |---|---|
		.replace(/^[ \t]*\|[ \t|:-]+\|[ \t]*$/gm, put)
		// 5. Fenced code: ``` и ~~~, начало строки, тот же разделитель в конце.
		//    \1 — захваченный разделитель (`` или ```` или `~~~`).
		//    Закрытие — на отдельной строке ([ \t]*$).
		.replace(/^[ \t]*(`{3,}|~{3,})[^\n]*\n[\s\S]*?\n[ \t]*\1[ \t]*$/gm, put)
		// 6. Inline code: `code` или ``code`` (двойные бэктики для кода с `).
		//    Жадный до тех же N бэктиков.
		.replace(/(`+)(?!`)([\s\S]*?[^`])\1(?!`)/g, put)
		// 7. Templater: <% … %> и <%* … %>
		.replace(/<%[\s\S]*?%>/g, put)
		// 8. Obsidian-комментарии
		.replace(/%%[\s\S]*?%%/g, put)
		// 9. Autolinks: <https://…> и <mailto:…> — как единый регион,
		//    до inline-HTML, чтобы не разрезать на «<https:» + «…>»
		.replace(/<(https?:\/\/|mailto:)[^<>\s]+>/g, put)
		// 10. Inline HTML: <span>, <div class="...">, </span>, <br/>.
		//     Балансировка кавычек в атрибутах: <div data-x="a > b">.
		//     (?:[^<>"']|"[^"]*"|'[^']*')* — внутри тега не может быть
		//     непарных <>, кавычки парные.
		.replace(/<\/?[a-z][a-z0-9-]*(?:\s+(?:[^<>"']|"[^"]*"|'[^']*')*)?\s*\/?>/gi, put)
		// 11. Wiki-links и embeds: [[…]], ![[…]]
		.replace(/!?\[\[[^\]]+\]\]/g, put)
		// 12. Markdown-ссылки/изображения, допускаем скобки в URL:
		//     [text](url с (скобками)), ![alt](url)
		.replace(/!?\[[^\]]*\]\((?:[^()\n]|\([^()\n]*\))*\)/g, put)
		// 13. Reference-style ссылки: [text][ref], [text][], [text]
		//     (последний — shortcut; только если рядом есть определение,
		//     но для простоты защищаем и его — риск ложного срабатывания
		//     невелик, а ложный пропуск дороже).
		//     Не пересекается с шагом 12 (там `]` + `(`, здесь — `]` + `[`).
		.replace(/!?\[[^\]]*\]\[[^\]]*\]/g, put)
		// 14. Reference-определения: [ref]: url
		.replace(/^[ \t]*\[[^\]]+\]:[ \t]*\S+.*$/gm, put)
		// 15. Блочная math $$…$$
		.replace(/\$\$[\s\S]*?\$\$/g, put)
		// 16. Инлайн math $…$ — консервативно:
		//     $ не после буквы/цифры, содержимое без $, вокруг не буква/цифра.
		//     Это отсекает «Цена $5 и $10» (после $5 идёт пробел, не матчится).
		.replace(/(?<![а-яёa-z0-9])\$(?!\s)([^$\n]*?)(?<!\s)\$(?![а-яёa-z0-9])/gi, put)
		// 17. Теги #тег (Unicode-буквы, цифры, _, /, -)
		.replace(/#[\p{L}\p{N}_/-]+/gu, put)
		// 18. Obsidian block-id ^id в конце строки
		.replace(/[ \t]+\^[a-zA-Z0-9-]+[ \t]*$/gm, put);

	// 19. A10: «!»-фразы
	if (customReplacements) {
		for (const line of customReplacements.split('\n')) {
			const trimmed = line.trim();
			if (!trimmed.startsWith('!')) continue;
			const body = trimmed.slice(1).trim();
			if (!body) continue;
			const [wrong, right] = body.includes('->')
				? body.split('->').map(s => s.trim())
				: [body, body];
			if (!wrong) continue;
			const escaped = wrong.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
			const pattern = /\s/.test(wrong) ? escaped.replace(/\s+/g, '\\s+') : escaped;
			const re = new RegExp(`(?<![а-яёa-z])${pattern}(?![а-яёa-z])`, 'gi');
			masked = masked.replace(re, () => put(right || wrong));
		}
	}

	return {
		masked,
		restore: s => s.replace(/\uE000(\d+)\uE001/g, (_, i) => store[+i])
	};
}
