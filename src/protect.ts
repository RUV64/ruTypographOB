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
 *   • KaTeX/MathJax: `$…$`, `$$…$$`, и опционально `\(…\)`, `\[…\]`.
 *   • A10: «!»-фразы из customReplacements.
 *
 * Порядок замен критичен:
 *   1.  frontmatter (с \r\n)
 *   2.  HTML-комментарии
 *   3.  callout-маркер
 *   4.  разделитель таблицы
 *   5.  fenced code (` ``` ` и `~~~`) с привязкой к началу строки
 *   6.  inline code (с поддержкой `` `code with ` inside` ``)
 *   7.  Templater
 *   8.  %%комментарии%%
 *   9.  autolinks <https://…> и <mailto:…>
 *   10. inline-HTML (с балансировкой кавычек в атрибутах)
 *   11. wiki-links и embeds
 *   12. markdown-ссылки/изображения (со скобками в URL)
 *   13. reference-style ссылки: [text][ref], [text][]
 *   14. reference-определения: [ref]: url
 *   15. блочная math $$…$$
 *   16. display MathJax \[…\] (опционально, см. protectMathJax)
 *   17. inline MathJax \(…\) (опционально, см. protectMathJax)
 *   18. inline math $…$ — с пробелами внутри, с учётом \$
 *   19. теги #тег
 *   20. Obsidian block-id ^id
 *   21. «!»-фразы (A10)
 *
 * Почему 16–17 идут до 18:
 *   `\(…\)` и `\[…\]` могут содержать `$`, и если сначала обработать
 *   `$…$`, оно захватит фрагмент `\(…\)` неправильно. Наоборот —
 *   безопасно: `\(…\)` маскируется целиком, и внутренние `$` не видны.
 *
 * Семантика A10:
 *   `!фраза`            — защита; оригинал совпадения (регистр, форма)
 *                          сохраняется как в тексте.
 *   `!фраза -> замена`  — принудительная замена на указанный текст,
 *                          независимо от других правил.
 *
 * @param text                исходный текст
 * @param customReplacements  содержимое «Правил замен» (для A10 `!`-фраз)
 * @param protectMathJax      защищать ли \(...\) и \[...\] (по умолчанию — да;
 *                            отключайте, только если уверены, что \( и \[ —
 *                            обычные экранированные скобки в ваших заметках)
 */
export function protect(
	text: string,
	customReplacements: string = '',
	protectMathJax: boolean = true
): { masked: string; restore: (s: string) => string } {
    const store: string[] = [];

    /**
     * Сохраняет регион в store и возвращает плейсхолдер.
     *
     * ВАЖНО: если `m` уже содержит плейсхолдеры (вложенность — например,
     * HTML-комментарий был замаскирован раньше, а теперь fenced code
     * захватывает его вместе с собой), они **восстанавливаются** перед
     * сохранением. Это гарантирует, что store[i] никогда не содержит
     * вложенных плейсхолдеров, и `restore` справляется за один проход.
     */
    const put = (m: string): string => {
	    const clean = m.replace(/\uE000(\d+)\uE001/g, (match, i) => {
		    const idx = +i;
		    return idx >= 0 && idx < store.length ? store[idx] : match;
	    });
	    return `\uE000${store.push(clean) - 1}\uE001`;
    };;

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
		.replace(/<\/?[a-z][a-z0-9-]*(?:\s+(?:[^<>"']|"[^"]*"|'[^']*')*)?\s*\/?>/gi, put)
		// 11. Wiki-links и embeds: [[…]], ![[…]]
		.replace(/!?\[\[[^\]]+\]\]/g, put)
		// 12. Markdown-ссылки/изображения, допускаем скобки в URL:
		//     [text](url с (скобками)), ![alt](url)
		.replace(/!?\[[^\]]*\]\((?:[^()\n]|\([^()\n]*\))*\)/g, put)
		// 13. Reference-style ссылки: [text][ref], [text][]
		.replace(/!?\[[^\]]*\]\[[^\]]*\]/g, put)
		// 14. Reference-определения: [ref]: url
		.replace(/^[ \t]*\[[^\]]+\]:[ \t]*\S+.*$/gm, put)
		// 15. Блочная math $$…$$
		.replace(/\$\$[\s\S]*?\$\$/g, put);

	// 16–17. MathJax-делимитеры \[…\] и \(…\)
	//        Опционально: \( и \[ в обычном тексте — это экранированные
	//        квадратная/круглая скобки. Если у вас такие встречаются —
	//        отключите protectMathJax. По умолчанию защищаем: в русских
	//        заметках MathJax-формулы распространены, а «экранированные
	//        скобки вне формул» — редкость.
	if (protectMathJax) {
		masked = masked
			.replace(/\\\[[\s\S]*?\\\]/g, put)   // display \[ … \]
			.replace(/\\\([\s\S]*?\\\)/g, put);  // inline  \( … \)
	}

	// 18. Инлайн math $…$ — расширенный вариант.
	//
	//     (?<![а-яёa-z0-9\\]) — не после буквы/цифры/экранирующего \.
	//     (?!\$)             — не $$ (блочная уже съедена шагом 15).
	//     ([^$\n]+?)         — лениво, любое без $ и перевода строки.
	//                          ПРОБЕЛЫ РАЗРЕШЕНЫ — $ x^2 $ защищается.
	//     (?<!\\)            — перед закрывающим $ не \ (экранированный \$).
	//     (?![а-яёa-z0-9])   — после закрывающего $ не буква/цифра.
	//                          «$5 и $10»: после второго $ стоит 1 → провал.
	masked = masked
		.replace(/(?<![а-яёa-z0-9\\])\$(?!\$)([^$\n]+?)(?<!\\)\$(?![а-яёa-z0-9])/gi, put)
		// 19. Теги #тег (Unicode-буквы, цифры, _, /, -)
		.replace(/#[\p{L}\p{N}_/-]+/gu, put)
		// 20. Obsidian block-id ^id в конце строки
		.replace(/[ \t]+\^[a-zA-Z0-9-]+[ \t]*$/gm, put);

	// 21. A10: «!»-фразы
	//
	//   `!фраза`            — защита; оригинал совпадения (m) сохраняется
	//                          как в тексте (регистр, форма).
	//   `!фраза -> замена`  — принудительная замена на указанный текст,
	//                          независимо от других правил.
	//
	//   Если right === null (нет `->`) — сохраняем `m`, а не lowercase-ключ
	//   из правила. Иначе `!все люди` превращало бы `Все люди` в `все люди`.
	if (customReplacements) {
		for (const line of customReplacements.split('\n')) {
			const trimmed = line.trim();
			if (!trimmed.startsWith('!')) continue;
			const body = trimmed.slice(1).trim();
			if (!body) continue;

			const hasArrow = body.includes('->');
			const [wrong, right] = hasArrow
				? body.split('->').map(s => s.trim())
				: [body, null];
			if (!wrong) continue;

			const escaped = wrong.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
			const pattern = /\s/.test(wrong) ? escaped.replace(/\s+/g, '\\s+') : escaped;
			const re = new RegExp(`(?<![а-яёa-z])${pattern}(?![а-яёa-z])`, 'gi');
			masked = masked.replace(re, (m) => put(right !== null ? right : m));
		}
	}

	return {
		masked,
        restore: s => s.replace(/\uE000(\d+)\uE001/g, (match, i) => {
            const idx = +i;
            return idx >= 0 && idx < store.length ? store[idx] : match;
    })
	};
}
