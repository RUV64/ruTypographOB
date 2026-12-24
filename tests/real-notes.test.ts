/**
 * Snapshot-тесты на реальных заметках.
 *
 * Каждый .md из tests/real-notes/ прогоняется через полный пайплайн
 * (protect → pipeline → restore) и сравнивается со снапшотом.
 *
 * Зачем:
 *   • ловит регрессии на реалистичных данных, а не на синтетических
 *     unit-примерах;
 *   • гарантирует, что новые правила не ломают уже работающие
 *     сценарии (формулы, код, callouts, вложенные кавычки);
 *   • при изменении поведения diff в .snap показывает, что именно
 *     изменилось — можно оценить осмысленность.
 *
 * При первом запуске снапшоты создаются. Обновление — `pnpm test -- -u`
 * (только если diff осмысленный!).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { protect } from '../src/protect';
import { toUnicode, fromUnicode } from '../src/format';
import { applyPipeline } from '../src/transforms';
import { settings } from './_helpers';

/**
 * Полный пайплайн: то же, что в typography.ts, но без превью и без
 * применение к редактору. Возвращает финальный текст.
 *
 * Для фейкового hypher используем identity — на реальных заметках
 * мягкие переносы не нужны (это исказит сравнение с ручным
 * «эталоном»). Проверка переносов — отдельно, в real-hypher.test.ts.
 */
function applyFull(text: string): string {
	const { masked, restore } = protect(text, '');

	const { text: transformed } = applyPipeline(toUnicode(masked), {
		settings: settings({ enableSoftHyphens: false }),  // не искажаем переносами
		hypher: { hyphenate: (w: string) => [w] } as any,
		yoDictionary: new Map()
	});

	return restore(fromUnicode(transformed, true));
}

// Читаем все .md из папки.
const NOTES_DIR = join(__dirname, 'real-notes');
const files = readdirSync(NOTES_DIR).filter(f => f.endsWith('.md')).sort();

describe('Real notes — snapshot', () => {
	if (files.length === 0) {
		it('папка real-notes пуста', () => {
			expect(files.length).toBeGreaterThan(0);
		});
		return;
	}

	for (const file of files) {
		it(file, () => {
			const input = readFileSync(join(NOTES_DIR, file), 'utf-8');
			const output = applyFull(input);
			expect(output).toMatchSnapshot();
		});
	}
});
