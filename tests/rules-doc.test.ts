import { describe, it, expect } from 'vitest';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { buildRulesDoc } from '../src/rules/doc';

/**
 * Фаза 5 RFC 0001: docs/rules.md генерируется из реестра.
 * Обновление файла: `pnpm run rules:doc`.
 */
describe('rules doc', () => {
	it('docs/rules.md актуален', () => {
		const expected = buildRulesDoc();
		if (process.env.UPDATE_RULES_DOC) {
			writeFileSync('docs/rules.md', expected, 'utf8');
			return;
		}
		expect(existsSync('docs/rules.md')).toBe(true);
		expect(readFileSync('docs/rules.md', 'utf8').replace(/\r\n/g, '\n')).toBe(expected);
	});
});
