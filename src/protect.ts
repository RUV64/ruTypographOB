/**
 * Маскирует «защищённые» регионы токенами \uE000N\uE001.
 * Возвращает masked и функцию restore для обратной замены.
 *
 * Порядок замен критичен:
 *   1.  frontmatter — только в начале файла, до всего остального.
 *   2.  callout-маркер — защищаем сам `> [!note]`, содержимое обрабатывается.
 *   3.  разделитель таблицы — защищаем целиком `|---|---|`, ячейки обрабатываются.
 *   4.  fenced code — до inline, чтобы ``` внутри inline не разрывал блок.
 *   5.  inline code
 *   6.  Templater — <% … %> и <%* … %>
 *   7.  %%комментарии%% — до тегов, чтобы #тег внутри не маскировался отдельно.
 *   8.  inline-HTML — до ссылок, чтобы не исказить атрибуты с кавычками/скобками.
 *   9.  wiki-links
 *   10. markdown-ссылки / изображения
 *   11. блочная math — до inline, иначе inline съест первый $.
 *   12. inline math
 *   13. теги — последними, всё защищённое выше уже маскировано.
 */
export function protect(text: string): { masked: string; restore: (s: string) => string } {
	const store: string[] = [];
	const put = (m: string) => `\uE000${store.push(m) - 1}\uE001`;
	const masked = text
		// 1. YAML frontmatter
		.replace(/^---\n[\s\S]*?\n---/, put)
		// 2. Маркер callout: > [!note], > [!tip]-, >> [!warning]+
		//    Содержимое ниже обрабатывается нормально (это обычный текст).
		.replace(/^(?:>\s*)+\[![a-z-]+\][+-]?/gim, put)
		// 3. Разделитель таблицы: |---|---|, | :-- | --: |, |---|
		//    Явно [ \t] а не \s, чтобы не пересекать границы строк.
		.replace(/^[ \t]*\|[ \t|:-]+\|[ \t]*$/gm, put)
		// 4. Fenced code
		.replace(/```[\s\S]*?```/g, put)
		// 5. Inline code
		.replace(/`[^`\n]+`/g, put)
		// 6. Templater: <% … %> и <%* … %> — оба варианта
		.replace(/<%[\s\S]*?%>/g, put)
		// 7. Obsidian-комментарии
		.replace(/%%[\s\S]*?%%/g, put)
		// 8. Inline HTML: <span>, <div class="...">, </span>, <br/>
		//    Требует букву после < или </ — не трогает `a < b`.
		.replace(/<\/?[a-z][a-z0-9-]*(?:\s[^>]*)?\/?>/gi, put)
		// 9. Wiki-links
		.replace(/\[\[[^\]]+\]\]/g, put)
		// 10. Markdown-ссылки / изображения
		.replace(/!?\[[^\]]*\]\([^)]*\)/g, put)
		// 11. Блочная math
		.replace(/\$\$[\s\S]*?\$\$/g, put)
		// 12. Inline math
		.replace(/\$[^$\n]+\$/g, put)
		// 13. Теги #тег
		.replace(/#[\p{L}\p{N}_/-]+/gu, put);
	return {
		masked,
		restore: s => s.replace(/\uE000(\d+)\uE001/g, (_, i) => store[+i])
	};
}
