import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Lookbehind не поддерживается на iOS < 16.4 (движок JSC): regex-литерал
 * с `(?<=` / `(?<!` даёт ошибку **на этапе разбора** `main.js`, и плагин
 * не загружается. Поэтому в поставляемом коде lookbehind быть не должно —
 * границы проверяются захватом предшествующего символа или через offset
 * в колбэке (см. `src/transforms/spaces.ts`).
 *
 * Комментарии игнорируются: в пояснениях допустимо упоминать синтаксис.
 */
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

/** Убирает блочные и строчные комментарии (не трогая `://` в URL). */
function stripComments(source: string): string {
	return source
		.replace(/\/\*[\s\S]*?\*\//g, '')
		.replace(/(^|[^:])\/\/[^\n]*/g, '$1');
}

const LOOKBEHIND = /\(\?<[=!]/;

describe('no lookbehind (совместимость с iOS < 16.4)', () => {
	it('в src/ и main.ts нет lookbehind в коде', () => {
		const files = [...collectSources('src'), 'main.ts'];
		const offenders = files.filter((file) =>
			LOOKBEHIND.test(stripComments(readFileSync(file, 'utf8')))
		);

		expect(
			offenders,
			`Lookbehind в коде: ${offenders.join(', ')} — замените на захват/offset`
		).toEqual([]);
	});
});
