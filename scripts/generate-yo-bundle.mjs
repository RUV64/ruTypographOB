#!/usr/bin/env node
/**
 * Генератор встроенного словаря ёфикатора.
 *
 * Идея: встраиваем в main.js не весь словарь (58k слов → ~250 КиБ gzip),
 * а компактное ЧАСТОТНОЕ ЯДРО (~1–2 тыс. самых нужных ё-слов). Полный словарь
 * пользователь может скачать кнопкой в настройках (data/yo.json не меняется).
 *
 * Как выбирается ядро:
 *   • берём частотный список русского языка (по умолчанию — ruwiki,
 *     MIT: https://github.com/IlyaSemenov/wikipedia-word-frequency);
 *   • для каждой записи словаря (ключ «е»-форма, значение «ё»-форма) считаем
 *     частоту значения (для фраз — сумму частот слов);
 *   • сортируем по частоте и оставляем top-N.
 *
 * Формат компактной записи (секции разделены пустой строкой):
 *   • секция A — слова ровно с одной «е»: хранится только ключ, значение
 *     получается заменой этой «е» на «ё»;
 *   • секция B — слова с несколькими «е»: `ключ<TAB>индекс`, где индекс —
 *     позиция «е», которая становится «ё»;
 *   • секция C — исключения, где замен несколько: `ключ<TAB>значение`.
 *
 * Запуск:
 *   pnpm run generate:yo                         # ядро 1500 слов, частоты скачаются
 *   pnpm run generate:yo -- --core=1000          # другой размер ядра
 *   pnpm run generate:yo -- --freq=/path/ru.txt  # локальный частотный список
 *   pnpm run generate:yo -- --all                # встроить весь словарь (как раньше)
 *
 * Файл src/generated/yo-compact.ts коммитится (чтобы не ломать tsc/IDE).
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { gzipSync } from 'zlib';
import { createHash } from 'crypto';
import { tmpdir } from 'os';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

/** Частотный список по умолчанию (MIT). Формат строки: «слово<пробел>частота». */
const DEFAULT_FREQ_URL =
	'https://raw.githubusercontent.com/IlyaSemenov/wikipedia-word-frequency/master/results/ruwiki-2022-08-29.txt';
const DEFAULT_CORE_SIZE = 1500;

/** Нормализация как в loadYoDictionary: ключи в нижнем регистре, значения trim. */
export function normalizeDictionary(raw) {
	const dict = {};
	for (const [k, v] of Object.entries(raw)) {
		if (typeof v !== 'string') continue;
		const key = k.trim().toLowerCase();
		const val = v.trim();
		if (!key || !val) continue;
		dict[key] = val;
	}
	return dict;
}

/** Кодирует словарь в компактный текст (см. описание формата выше). */
export function encodeYoDictionary(dict) {
	const single = [];
	const multi = [];
	const exceptions = [];

	for (const [word, yo] of Object.entries(dict)) {
		const positions = [];
		for (let i = 0; i < word.length; i++) {
			if (word[i] === 'е') positions.push(i);
		}
		const hits = positions.filter(
			(pos) => `${word.slice(0, pos)}ё${word.slice(pos + 1)}` === yo
		);

		if (hits.length === 1 && positions.length === 1) {
			single.push(word);
		} else if (hits.length === 1) {
			multi.push(`${word}\t${hits[0]}`);
		} else {
			exceptions.push(`${word}\t${yo}`);
		}
	}

	return [single.join('\n'), multi.join('\n'), exceptions.join('\n')].join('\n\n');
}

/** Разбирает строку «слово частота» в Map. */
function parseFrequency(text) {
	const freq = new Map();
	for (const line of text.split('\n')) {
		if (!line) continue;
		const space = line.lastIndexOf(' ');
		if (space <= 0) continue;
		const word = line.slice(0, space);
		const count = Number(line.slice(space + 1));
		if (Number.isFinite(count)) freq.set(word, count);
	}
	return freq;
}

/** Частота «ё»-формы: прямая, иначе — сумма частот слов фразы. */
function frequencyOf(value, freq) {
	const v = value.trim().toLowerCase();
	const direct = freq.get(v);
	if (direct !== undefined) return direct;
	const parts = v.split(' ');
	if (parts.length > 1) return parts.reduce((sum, p) => sum + (freq.get(p) ?? 0), 0);
	return 0;
}

/** Скачивает частотный список и кладёт в кэш tmp (чтобы не тянуть повторно). */
async function loadFrequency(url, explicitPath) {
	if (explicitPath) return readFileSync(explicitPath, 'utf8');

	const cachePath = join(tmpdir(), 'rutypograph-yo-freq.txt');
	if (existsSync(cachePath)) return readFileSync(cachePath, 'utf8');

	console.log(`[generate:yo] скачиваю частотный список: ${url}`);
	const res = await fetch(url);
	if (!res.ok) throw new Error(`не удалось скачать частотный список: HTTP ${res.status}`);
	const text = await res.text();
	writeFileSync(cachePath, text, 'utf8');
	return text;
}

/** Отбирает top-N записей словаря по частоте. */
function selectCore(dict, freq, size) {
	const scored = Object.entries(dict)
		.map(([key, value]) => ({ key, value, score: frequencyOf(value, freq) }))
		.filter((e) => e.score > 0)
		.sort((a, b) => b.score - a.score || a.key.localeCompare(b.key));

	return Object.fromEntries(scored.slice(0, size).map((e) => [e.key, e.value]));
}

function parseArgs(argv) {
	const opts = { core: DEFAULT_CORE_SIZE, freq: null, freqUrl: DEFAULT_FREQ_URL, all: false };
	for (const arg of argv) {
		if (arg === '--all') opts.all = true;
		else if (arg.startsWith('--core=')) opts.core = Number(arg.slice('--core='.length));
		else if (arg.startsWith('--freq=')) opts.freq = arg.slice('--freq='.length);
		else if (arg.startsWith('--freq-url=')) opts.freqUrl = arg.slice('--freq-url='.length);
	}
	return opts;
}

async function main() {
	const opts = parseArgs(process.argv.slice(2));
	const jsonPath = join(root, 'data', 'yo.json');
	const raw = JSON.parse(readFileSync(jsonPath, 'utf8'));
	const full = normalizeDictionary(raw);
	const fullCount = Object.keys(full).length;

	let embedded = full;
	if (!opts.all) {
		const freqText = await loadFrequency(opts.freqUrl, opts.freq);
		const freq = parseFrequency(freqText);
		if (freq.size === 0) throw new Error('частотный список пуст или не распознан');
		embedded = selectCore(full, freq, opts.core);
		if (Object.keys(embedded).length === 0) {
			throw new Error('не удалось отобрать ядро — проверьте частотный список');
		}
	}

	const compact = encodeYoDictionary(embedded);
	const count = Object.keys(embedded).length;

	// Сжимаем компактный текст (gzip) и кладём в бандл как base64.
	const gzipped = gzipSync(Buffer.from(compact, 'utf8'), { level: 9 });
	const base64 = gzipped.toString('base64');

	// sha256 самого data/yo.json — им плагин проверяет СКАЧАННЫЙ полный словарь.
	const sha256 = createHash('sha256').update(readFileSync(jsonPath)).digest('hex');

	const outDir = join(root, 'src', 'generated');
	mkdirSync(outDir, { recursive: true });
	const outPath = join(outDir, 'yo-compact.ts');

	const content =
		'/* AUTO-GENERATED by scripts/generate-yo-bundle.mjs — не редактировать вручную.\n' +
		' * Встроенный словарь — частотное ядро; полный словарь скачивается отдельно.\n' +
		' * Частоты: IlyaSemenov/wikipedia-word-frequency (MIT), ruwiki-2022-08-29. */\n' +
		`export const YO_COUNT = ${count};\n` +
		`export const YO_FULL_COUNT = ${fullCount};\n` +
		`export const YO_SHA256 = ${JSON.stringify(sha256)};\n` +
		`export const YO_COMPACT_GZ = ${JSON.stringify(base64)};\n`;

	writeFileSync(outPath, content, 'utf8');

	console.log(`[generate:yo] полный словарь: ${fullCount} записей`);
	console.log(`[generate:yo] встроенное ядро: ${count} записей${opts.all ? ' (--all)' : ` (top-${opts.core})`}`);
	console.log(`[generate:yo] компактный текст: ${Buffer.byteLength(compact, 'utf8')} байт`);
	console.log(`[generate:yo] gzip: ${gzipped.length} байт → base64 ${base64.length} байт`);
	console.log(`[generate:yo] sha256 (полный): ${sha256}`);
	console.log(`[generate:yo] → ${outPath}`);
}

if (process.argv[1] && process.argv[1].endsWith('generate-yo-bundle.mjs')) {
	main().catch((e) => {
		console.error(`[generate:yo] ошибка: ${e instanceof Error ? e.message : String(e)}`);
		process.exit(1);
	});
}
