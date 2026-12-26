/**
 * Опечатки раскладки клавиатуры.
 *
 * Правило исправляет два вида ошибок:
 *   1) целые слова, набранные в английской раскладке вместо русской
 *      («ghbdtn» → «привет», «rjytxyj» → «конечно»);
 *   2) одиночные латинские буквы внутри русских слов
 *      («пpивет», «привeт» → «привет»).
 *
 * Почему так осторожно:
 *   • целые латинские слова заменяются ТОЛЬКО по встроенному словарю частых
 *     русских слов — иначе английский текст («hello», «world») превращался бы
 *     в бессмыслицу;
 *   • одиночные латинские вставки исправляются только внутри слова, когда
 *     слева и справа стоят кириллические буквы, — это практически всегда
 *     опечатка раскладки.
 *
 * Правило по умолчанию выключено: риск ложных срабатываний умеренный.
 * Клиентское приложение (Obsidian) обрабатывает текст целиком, поэтому
 * контекст слова доступен без дополнительных эвристик.
 */
import type { Transform } from '../types';

/**
 * Карта «клавиша английской раскладки → символ русской».
 *
 * Включает буквы и знаки препинания, которые на русской раскладке дают
 * кириллицу (б, ж, х, ъ, э, ю, ё). Благодаря этому находятся слова вроде
 * «vj;yj» (можно) и «k.lb» (люди).
 */
const LAT_TO_CYR: Readonly<Record<string, string>> = {
	// нижний регистр
	q: 'й', w: 'ц', e: 'у', r: 'к', t: 'е', y: 'н', u: 'г', i: 'ш', o: 'щ',
	p: 'з', '[': 'х', ']': 'ъ', a: 'ф', s: 'ы', d: 'в', f: 'а', g: 'п',
	h: 'р', j: 'о', k: 'л', l: 'д', ';': 'ж', "'": 'э', z: 'я', x: 'ч',
	c: 'с', v: 'м', b: 'и', n: 'т', m: 'ь', ',': 'б', '.': 'ю', '/': '.',
	'`': 'ё',
	// верхний регистр
	Q: 'Й', W: 'Ц', E: 'У', R: 'К', T: 'Е', Y: 'Н', U: 'Г', I: 'Ш', O: 'Щ',
	P: 'З', '{': 'Х', '}': 'Ъ', A: 'Ф', S: 'Ы', D: 'В', F: 'А', G: 'П',
	H: 'Р', J: 'О', K: 'Л', L: 'Д', ':': 'Ж', '"': 'Э', Z: 'Я', X: 'Ч',
	C: 'С', V: 'М', B: 'И', N: 'Т', M: 'Ь', '<': 'Б', '>': 'Ю', '?': ',',
	'~': 'Ё'
};

/** Обратная карта только для строчных кириллических букв (для словаря). */
const CYR_TO_LAT: Readonly<Record<string, string>> = Object.fromEntries(
	Object.entries(LAT_TO_CYR)
		.filter(([, cyr]) => /^[а-яё]$/.test(cyr))
		.map(([lat, cyr]) => [cyr, lat])
);

/**
 * Частые русские слова, которые чаще всего набирают не в той раскладке.
 * Из них на старте строится карта «латинское написание → русское слово».
 * Слова короче 3 букв не берём: слишком велик риск совпадений.
 */
const COMMON_WORDS = `
привет здравствуйте извините пока конечно наверное сегодня завтра вчера
сейчас потом надо очень много мало когда где здесь там тут есть нет будет буду
будешь будем будут делать делаю делал делала делали работа работаю работал
работала время слово текст дом город жизнь день ночь утро вечер рука нога
голова глаз душа сердце книга стол окно дверь вода земля небо солнце луна
звезда море река лес поле трава цветок дерево птица рыба кот собака лошадь
корова овца человек люди друг подруга семья мама папа сын дочь брат сестра
дети ребёнок год месяц неделя час минута секунда хорошо плохо можно нужно
нельзя спасибо пожалуйста что чтобы как какой какая какие почему зачем кто
кого кому чем это этот эта эти тот та те весь вся всё ещё уже тоже также
только даже всегда никогда иногда сильно быстро медленно легко сложно просто
язык буква письмо ответ вопрос правильно неправильно ошибка опечатка раскладка
клавиатура русский русская русское русские понимаю понимаешь понимает знаю
знаешь знает думаю думаешь думает говорю говоришь говорит вижу видишь видит
хочу хочешь хочет могу можешь может люблю любишь любит живу живёшь живёт
`;

/** Минимальная длина русского слова для замены целого слова. */
const MIN_WORD_LENGTH = 3;

/** Максимальная длина латинской вставки внутри русского слова. */
const MAX_INLINE_RUN = 3;

/** Карта «неправильное латинское написание → русское слово». */
const KNOWN_LAYOUT_WORDS: ReadonlyMap<string, string> = buildKnownWords();

function buildKnownWords(): Map<string, string> {
	const map = new Map<string, string>();
	const words = COMMON_WORDS.trim().split(/[\s,]+/).filter(Boolean);
	for (const word of words) {
		if (word.length < MIN_WORD_LENGTH) continue;
		const latin = [...word]
			.map((char) => CYR_TO_LAT[char])
			.join('');
		// Слово содержит кириллицу, которой нет в карте (например, «й» есть,
		// а нестандартного символа нет) — пропускаем.
		if (!latin || latin.length !== word.length) continue;
		map.set(latin, word);
	}
	return map;
}

/**
 * Визуально совпадающие латинские буквы → кириллица.
 *
 * Для вставок внутри слова используется только этот набор: здесь важно
 * не «раскладочное» соответствие (p → з), а визуальное (p → р).
 * Набор повторяет правило Typograf `ru/typo/switchingKeyboardLayout`.
 */
const LOOKALIKE_TO_CYR: Readonly<Record<string, string>> = {
	A: 'А', a: 'а', B: 'В', E: 'Е', e: 'е', K: 'К', M: 'М', H: 'Н',
	O: 'О', o: 'о', P: 'Р', p: 'р', C: 'С', c: 'с', T: 'Т', y: 'у',
	X: 'Х', x: 'х'
};

function lookalikeToCyrillic(text: string): string {
	let result = '';
	for (const char of text) result += LOOKALIKE_TO_CYR[char] ?? char;
	return result;
}

/** Восстанавливает регистр исходного латинского слова у русского результата. */
function applyCase(source: string, target: string): string {
	if (source === source.toUpperCase()) return target.toUpperCase();
	if (source[0] === source[0].toUpperCase()) {
		return target[0].toUpperCase() + target.slice(1);
	}
	return target;
}

/** Экранирует символы для использования внутри `[...]` регулярного выражения. */
function escapeClassChars(chars: string): string {
	return chars.replace(/[\\\]]/g, '\\$&');
}

/** Класс символов, которые могут встретиться в «слове» неверной раскладки. */
const WORD_CHARS = escapeClassChars(Object.keys(LAT_TO_CYR).join(''));

/** Максимальная последовательность клавиш раскладки (буквы и пунктуация). */
const FULL_WORD_RE = new RegExp(`[${WORD_CHARS}]+`, 'g');

/** Латинская вставка внутри русского слова: кириллица + 1–3 латиницы + кириллица. */
const INLINE_RUN_RE = new RegExp(
	`([А-Яа-яЁё])([A-Za-z]{1,${MAX_INLINE_RUN}})(?=[А-Яа-яЁё])`,
	'g'
);

/**
 * Пытается заменить целое слово. Хвостовые знаки `.`, `,`, `;` могут быть
 * как частью слова (б, ж, ю на русской раскладке), так и обычной пунктуацией,
 * поэтому сначала проверяем слово целиком, затем постепенно отбрасываем хвост.
 */
function convertFullWord(candidate: string): string | null {
	let core = candidate;
	let suffix = '';
	for (;;) {
		const mapped = KNOWN_LAYOUT_WORDS.get(core.toLowerCase());
		if (mapped && mapped.length >= MIN_WORD_LENGTH) {
			return applyCase(core, mapped) + suffix;
		}
		const last = core.slice(-1);
		if (!core || !/[.,;]/.test(last)) return null;
		suffix = last + suffix;
		core = core.slice(0, -1);
	}
}

/** Есть ли рядом кириллица — граница слова для целых латинских слов. */
function touchesCyrillic(char: string | undefined): boolean {
	return Boolean(char && /[А-Яа-яЁё]/.test(char));
}

export const switchKeyboardLayout: Transform = (text) => {
	let count = 0;

	// 1. Целые слова: только по словарю частых русских слов.
	let result = text.replace(FULL_WORD_RE, (match, offset: number, str: string) => {
		const prev = offset > 0 ? str[offset - 1] : undefined;
		const next = str[offset + match.length];
		// Слово должно быть отдельным: не продолжением русского/латинского слова.
		if (touchesCyrillic(prev) || touchesCyrillic(next)) return match;

		const converted = convertFullWord(match);
		if (converted === null) return match;
		count++;
		return converted;
	});

	// 2. Одиночные латинские вставки внутри русских слов.
	result = result.replace(INLINE_RUN_RE, (_: string, prev: string, run: string) => {
		count++;
		return prev + lookalikeToCyrillic(run);
	});

	return { text: result, count };
};
