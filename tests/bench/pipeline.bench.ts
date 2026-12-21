/**
 * Performance benchmarks для пайплайна.
 *
 * Запуск: `pnpm run bench` (vitest 5: `test` + фикстура `bench` из контекста).
 *
 * Что измеряется:
 *   • applyFull — полный пайплайн (protect → pipeline → restore)
 *     на текстах разного размера (1 КБ / 10 КБ / 100 КБ / 1 МБ);
 *   • protect — отдельно (самая дорогая часть на больших текстах);
 *   • applyPipeline без protect — чистая стоимость трансформаций.
 *
 * Назначение:
 *   • отслеживать регрессии при добавлении правил;
 *   • понимать, где узкое место (protect / transforms / restore).
 *
 * Не входит в `pnpm test` — это отдельная команда.
 */
import { test } from 'vitest';
import { protect } from '../../src/protect';
import { toUnicode, fromUnicode } from '../../src/format';
import { applyPipeline } from '../../src/transforms';
import { settings } from '../_helpers';

/**
 * Генерирует текст заданного размера из осмысленных фрагментов.
 * Плотность спецсимволов ~5–10% — это типичная заметка Obsidian.
 */
function makeText(size: number): string {
	const fragments = [
		'Обычный русский текст с "кавычками". ',
		'Формула $x^2 + y^2 = z^2$ inline. ',
		'Ссылка [текст](https://example.com/path). ',
		'Код: `let x = 1;` — простой. ',
		'> [!note] Callout-заголовок\n',
		'Текст с **жирным** и *курсивом*. ',
		'5 кг, 25 °C, № 5, стр. 10. ',
		'Он сказал "привет". ',
		'```js\nconst x = "не трогать";\n```\n',
		'| a | b |\n|---|---|\n| 1 | 2 |\n',
		'#тег и [[wiki]]. ',
		'См. А.С. Пушкина, т. д., P.S. ',
		'\n\n'
	];

	let result = '';
	while (result.length < size) {
		result += fragments[Math.floor(Math.random() * fragments.length)];
	}
	return result.slice(0, size);
}

/**
 * Полный пайплайн (то же, что в typography.ts).
 * @param useHypher — включить мягкие переносы (самая дорогая операция).
 */
function applyFull(text: string, useHypher = false): string {
	const { masked, restore } = protect(text, '');
	const { text: transformed } = applyPipeline(toUnicode(masked), {
		settings: settings({ enableSoftHyphens: useHypher }),
		hypher: useHypher
			? { hyphenate: (w: string) => (w.length > 5 ? [w.slice(0, 2), w.slice(2)] : [w]) } as any
			: { hyphenate: (w: string) => [w] } as any,
		yoDictionary: new Map()
	});
	return restore(fromUnicode(transformed, true));
}

// ─── Фикстуры разного размера (создаются один раз) ───────────────────
const SMALL = makeText(1_000);
const MEDIUM = makeText(10_000);
const LARGE = makeText(100_000);
const HUGE = makeText(1_000_000);

// Сохраняем ссылки локально, чтобы избежать накладных расходов геттеров Vite.
const _applyFull = applyFull;
const _protect = protect;
const _applyPipeline = applyPipeline;

test('Pipeline: applyFull (без переносов)', async ({ bench }) => {
	await bench.compare(
		bench('1 KB', () => { _applyFull(SMALL); }),
		bench('10 KB', () => { _applyFull(MEDIUM); }),
		bench('100 KB', () => { _applyFull(LARGE); }),
		bench('1 MB', () => { _applyFull(HUGE); }),
	);
});

test('Pipeline: applyFull (с переносами)', async ({ bench }) => {
	// Только 1 KB и 10 KB — Hypher на 1 MB это уже не unit, а stress-test.
	await bench.compare(
		bench('1 KB + hyphens', () => { _applyFull(SMALL, true); }),
		bench('10 KB + hyphens', () => { _applyFull(MEDIUM, true); }),
	);
});

test('protect — отдельно', async ({ bench }) => {
	await bench.compare(
		bench('1 KB', () => { _protect(SMALL); }),
		bench('10 KB', () => { _protect(MEDIUM); }),
		bench('100 KB', () => { _protect(LARGE); }),
		bench('1 MB', () => { _protect(HUGE); }),
	);
});

test('applyPipeline — без protect', async ({ bench }) => {
	const ctx = {
		settings: settings(),
		hypher: { hyphenate: (w: string) => [w] } as any,
		yoDictionary: new Map()
	};
	await bench.compare(
		bench('1 KB', () => { _applyPipeline(SMALL, ctx); }),
		bench('10 KB', () => { _applyPipeline(MEDIUM, ctx); }),
		bench('100 KB', () => { _applyPipeline(LARGE, ctx); }),
	);
});
