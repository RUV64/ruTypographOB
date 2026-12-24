import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Фаза 6 RFC 0001: ядро не зависит от Obsidian API.
 *
 * `src/core`, `src/rules` и `src/transforms` должны оставаться headless —
 * это задел на вынос `@rutypograph/core`. UI-слой (модалки, settings-tab)
 * и `src/rules/ui.ts` — исключения: они по определению работают с DOM/API.
 */
const ALLOWED = new Set(['src/rules/ui.ts']);

function collectSources(dir: string, acc: string[] = []): string[] {
	for (const entry of readdirSync(dir)) {
		const full = join(dir, entry);
		if (statSync(full).isDirectory()) {
			collectSources(full, acc);
		} else if (full.endsWith('.ts')) {
			acc.push(full);
		}
	}
	return acc;
}

describe('headless core (Фаза 6)', () => {
	it('src/core, src/rules и src/transforms не импортируют obsidian/CM/fflate/node', () => {
		const files = [
			...collectSources('src/core'),
			...collectSources('src/rules'),
			...collectSources('src/transforms')
		].filter((file) => !ALLOWED.has(file.replace(/\\/g, '/')));

		const forbidden = [
			/from\s+['"]obsidian['"]/,
			/from\s+['"]@codemirror\//,
			/from\s+['"]fflate['"]/,
			/from\s+['"]node:/
		];
		const offenders = files.filter((file) => {
			const source = readFileSync(file, 'utf8');
			return forbidden.some((re) => re.test(source));
		});

		expect(offenders, `Запрещённый импорт в: ${offenders.join(', ')}`).toEqual([]);
	});
});
