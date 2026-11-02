/**
 * Маскирует «защищённые» регионы (frontmatter, код, math, ссылки,
 * %%комментарии%%, теги) токенами \uE000N\uE001. Возвращает masked и
 * функцию restore для обратной замены.
 *
 * Порядок замен критичен — см. комментарии ниже.
 */
export function protect(text: string): { masked: string; restore: (s: string) => string } {
	const store: string[] = [];
	const put = (m: string) => `\uE000${store.push(m) - 1}\uE001`;
	const masked = text
		.replace(/^---\n[\s\S]*?\n---/, put)            // YAML frontmatter
		.replace(/```[\s\S]*?```/g, put)                // fenced code
		.replace(/`[^`\n]+`/g, put)                     // inline code
		.replace(/%%[\s\S]*?%%/g, put)                  // Obsidian-комментарии
		.replace(/\[\[[^\]]+\]\]/g, put)                // wiki-links
		.replace(/!?\[[^\]]*\]\([^)]*\)/g, put)         // markdown links / images
		.replace(/\$\$[\s\S]*?\$\$/g, put)              // block math
		.replace(/\$[^$\n]+\$/g, put)                   // inline math
		.replace(/#[\p{L}\p{N}_/-]+/gu, put);           // теги #тег
	return {
		masked,
		restore: s => s.replace(/\uE000(\d+)\uE001/g, (_, i) => store[+i])
	};
}
