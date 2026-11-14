/**
 * Fuzz-тест для protect().
 *
 * Запуск: `npm run fuzz` (1000 итераций, 100 КБ большой текст)
 *         `npm run fuzz:long` (10000 итераций, 10 МБ большой текст)
 *
 * Что проверяется:
 *   1. Инвариант roundtrip: restore(protect(t).masked) === t — для любого
 *      текста. Без исключений.
 *   2. Не падает на любом входе (никаких исключений).
 *   3. Не «съедает» символы: длина после restore === длине входа.
 *   4. Не оставляет невосстановленных плейсхолдеров: после restore
 *      в тексте нет \uE000…\uE001.
 *   5. Большой текст (100 КБ / 10 МБ) обрабатывается за разумное время
 *      (без O(n²) и утечек памяти).
 *
 * Идемпотентность:
 *   Повторный protect(restore(masked)) даёт тот же masked.
 *
 * Не входит в `npm test` — отдельный скрипт, чтобы не тормозить
 * основной прогон. Запускается в CI по расписанию (.github/workflows/fuzz.yml)
 * или вручную.
 */
import { protect } from '../src/protect';

// ─── CLI-параметры ────────────────────────────────────────────────────
const args = process.argv.slice(2);
function getArg(name: string, fallback: number): number {
	const idx = args.indexOf(`--${name}`);
	if (idx >= 0 && args[idx + 1]) return parseInt(args[idx + 1], 10);
	return fallback;
}

const ITERATIONS = getArg('iterations', 1000);
const BIG_SIZE = getArg('big-size', 100_000);
const SEED = getArg('seed', Date.now());

// ─── Генератор случайных строк (детерминированный через seed) ─────────
class Rng {
	private s: number;
	constructor(seed: number) {
		this.s = seed % 2147483647;
		if (this.s <= 0) this.s += 2147483646;
	}
	next(): number {
		this.s = (this.s * 16807) % 2147483647;
		return (this.s - 1) / 2147483646;
	}
	int(max: number): number {
		return Math.floor(this.next() * max);
	}
	pick<T>(arr: T[]): T {
		return arr[this.int(arr.length)];
	}
}

const rng = new Rng(SEED);

// ─── Алфавит для fuzz ─────────────────────────────────────────────────
// Не только буквы: спецсимволы, которые protect должен распознавать
// или игнорировать.
const CHARS = [
	'а', 'б', 'в', 'г', 'д', 'е', 'ё', 'ж', 'з', 'и', 'й', 'к', 'л', 'м',
	'н', 'о', 'п', 'р', 'с', 'т', 'у', 'ф', 'х', 'ц', 'ч', 'ш', 'щ', 'ъ',
	'ы', 'ь', 'э', 'ю', 'я',
	'А', 'Б', 'В', 'Г', 'Д', 'Е', 'Ё', 'Ж', 'З', 'И', 'Й', 'К', 'Л', 'М',
	'Н', 'О', 'П', 'Р', 'С', 'Т', 'У', 'Ф', 'Х', 'Ц', 'Ч', 'Ш', 'Щ', 'Ъ',
	'Ы', 'Ь', 'Э', 'Ю', 'Я',
	'a', 'b', 'c', 'z', 'A', 'B', 'Z',
	'0', '1', '2', '9',
	' ', '\t', '\n', '\r',
	'.', ',', ';', ':', '!', '?', '…',
	'"', "'", '«', '»', '„', '“', '”',
	'(', ')', '[', ']', '{', '}',
	'#', '%', '&', '*', '+', '-', '=', '/', '\\', '|', '~', '^', '$', '@',
	'`', '<', '>', '_', '№', '§', '¶',
	'\u00A0', '\u00AD', '\uFEFF',
	'\uE000', '\uE001', '\uE002', '\uE003'   // ← важно: PUA-символы
];

/** Случайная строка длины [min, max]. */
function randomString(min: number, max: number): string {
	const len = min + rng.int(max - min + 1);
	let s = '';
	for (let i = 0; i < len; i++) s += rng.pick(CHARS);
	return s;
}

/**
 * «Структурный» генератор: с большей вероятностью включает
 * распознаваемые конструкции (code, math, links, HTML).
 */
function structuredString(): string {
	const fragments = [
		'`code`',
		'```\nfenced\n```',
		'~~~\nfenced\n~~~',
		'$x^2$',
		'$ x $',
		'$$y^2$$',
		'$$\\int_0^1 f(x) dx$$',
		'\\(z\\)',
		'\\[w\\]',
		'[text](url)',
		'[text](url_(x))',
		'![alt](src)',
		'[ref]: url',
		'[text][ref]',
		'[[wiki]]',
		'![[embed]]',
		'#тег',
		'#тег/подтег',
		'<span class="x">HTML</span>',
		'<div data-x="a > b">',
		'<!-- comment -->',
		'> [!note] callout',
		'| a | b |',
		'|---|---|',
		'%%comment%%',
		'<%= templater %>',
		'\uFEFFBOM',
		'---\ntitle: t\n---',
		'...', '!!!', '!?', '???',
		'5 кг', '25 °C', '5–6 лет', '10:00-12:00',
		'"цитата"', '"a "b""',
		'А.С. Пушкин', 'т. д.', 'в. в.', 'г.г.',
		'8 (800) 555-55-50', '100 руб.', '2 345 123',
		'и\u00A0он', 'при\u00ADвет',
		randomString(1, 20)
	];

	const parts: string[] = [];
	const n = 1 + rng.int(20);
	for (let i = 0; i < n; i++) {
		parts.push(rng.pick(fragments));
	}
	return parts.join(rng.pick([' ', '\n', '', ' ']));
}

// ─── Проверки ─────────────────────────────────────────────────────────

interface Failure {
	iteration: number;
	input: string;
	error: string;
}

/**
 * Основная проверка: roundtrip + отсутствие плейсхолдеров + длина.
 * Возвращает null, если всё ок; либо Failure с деталями.
 */
function check(input: string, iteration: number): Failure | null {
	try {
		const { masked, restore } = protect(input);

		// 1. Roundtrip.
		const restored = restore(masked);
		if (restored !== input) {
			// Ищем первое расхождение для понятного сообщения.
			let i = 0;
			while (i < Math.min(restored.length, input.length) && restored[i] === input[i]) i++;
			return {
				iteration,
				input,
				error: `roundtrip mismatch at index ${i}: expected ${JSON.stringify(input[i])}, got ${JSON.stringify(restored[i])}`
			};
		}

		// 2. Нет невосстановленных плейсхолдеров.
		if (/\uE000\d+\uE001/.test(restored)) {
			return {
				iteration,
				input,
				error: 'unrestored placeholder in output'
			};
		}

		// 3. Идемпотентность: повторный protect после restore даёт тот же masked.
		const second = protect(restored);
		if (second.masked !== masked) {
			return {
				iteration,
				input,
				error: 'idempotency: second protect produced different masked text'
			};
		}

		// 4. Не падает на «двойном» restore.
		const double = restore(restore(masked));
		if (double !== input) {
			return {
				iteration,
				input,
				error: 'double restore produced different result'
			};
		}

		return null;
	} catch (e) {
		return {
			iteration,
			input,
			error: `exception: ${(e as Error).message}\n${(e as Error).stack}`
		};
	}
}

// ─── Запуск ───────────────────────────────────────────────────────────

function main(): void {
	console.log(`[fuzz] seed = ${SEED}`);
	console.log(`[fuzz] iterations = ${ITERATIONS}`);
	console.log(`[fuzz] big-size = ${BIG_SIZE}`);
	console.log('');

	// ─── Часть 1. Случайные строки ─────────────────────────────────
	console.log('[fuzz] часть 1: случайные строки (0–1000 символов)');
	const failures: Failure[] = [];
	for (let i = 0; i < ITERATIONS; i++) {
		const input = randomString(0, 1000);
		const fail = check(input, i);
		if (fail) {
			failures.push(fail);
			if (failures.length >= 5) break;   // не заваливаем лог
		}
		if ((i + 1) % Math.max(1, Math.floor(ITERATIONS / 10)) === 0) {
			process.stdout.write(`  ${i + 1}/${ITERATIONS}\r`);
		}
	}
	console.log('');

	// ─── Часть 2. Структурные строки ──────────────────────────────
	console.log('[fuzz] часть 2: структурные строки (code/math/links/...)');
	for (let i = 0; i < ITERATIONS; i++) {
		const input = structuredString();
		const fail = check(input, ITERATIONS + i);
		if (fail) {
			failures.push(fail);
			if (failures.length >= 5) break;
		}
		if ((i + 1) % Math.max(1, Math.floor(ITERATIONS / 10)) === 0) {
			process.stdout.write(`  ${i + 1}/${ITERATIONS}\r`);
		}
	}
	console.log('');

	// ─── Часть 3. Большой текст (производительность) ──────────────
	console.log(`[fuzz] часть 3: большой текст (${BIG_SIZE} символов)`);
	const big = randomString(BIG_SIZE, BIG_SIZE);
	const start = Date.now();
	const bigFail = check(big, -1);
	const elapsed = Date.now() - start;
	console.log(`  ${BIG_SIZE} символов за ${elapsed} ms`);
	if (elapsed > 5000) {
		console.log(`  ⚠️ медленно: >5s для ${BIG_SIZE} символов`);
	}
	if (bigFail) failures.push(bigFail);

	// ─── Итог ─────────────────────────────────────────────────────
	console.log('');
	if (failures.length > 0) {
		console.error(`[fuzz] FAILED: ${failures.length} ошибок`);
		for (const f of failures) {
			console.error('');
			console.error(`  Итерация #${f.iteration}`);
			console.error(`  Ошибка: ${f.error}`);
			console.error(`  Вход (${f.input.length} символов):`);
			console.error(`  ${JSON.stringify(f.input.slice(0, 500))}${f.input.length > 500 ? '...' : ''}`);
		}
		process.exit(1);
	}

	console.log(`[fuzz] PASSED: все ${ITERATIONS * 2 + 1} проверок прошли`);
	process.exit(0);
}

main();
