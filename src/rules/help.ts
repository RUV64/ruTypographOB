/**
 * Подробная справка по правилам (RFC 0001, Фаза 2b).
 *
 * Храним отдельно от `locales/*.json`, чтобы не нарушать инвариант
 * «наборы ключей во всех локалях совпадают»: справка есть в `ru` и `en`,
 * для остальных языков используется английский fallback.
 *
 * Формат текста: 1–2 предложения + пример «до → после».
 */
import type { Locale } from '../i18n';

type HelpMap = Record<string, string>;

export const RULE_HELP_RU: HelpMap = {
	bom: 'Удаляет BOM (невидимый символ в начале файла). Пример: «\\uFEFFТекст» → «Текст».',
	normalizeNbsp: 'Приводит все виды неразрывных пробелов к обычному. Рискованно: теряются ваши NBSP. Пример: «а\\u00A0б» → «а б».',
	ellipsis: 'Заменяет три точки на многоточие. Пример: «Текст...» → «Текст…».',
	punctuation: 'Убирает повторы знаков пунктуации. Пример: «Да!!!» → «Да!».',
	arrows: 'Превращает стрелки в типографские символы. Пример: «a -> b» → «a → b».',
	mathSymbols: 'Заменяет математические обозначения на символы. Пример: «x <= y» → «x ≤ y».',
	copyright: 'Заменяет (c), (tm), (r) на символы. Пример: «(c) 2026» → «© 2026».',
	fractions: 'Обычные дроби → символы Unicode. Пример: «1/2» → «½».',
	apostrophe: 'Прямой апостроф → типографский. Пример: «don\'t» → «don’t».',
	symbolsMisc: 'Прочие символы: ™, ®, +−, × и т. п. Пример: «a+-b» → «a ± b».',
	romanNumerals: 'Кириллические Х/І в римских числах → латиница. Пример: «ХХI» → «XXI».',
	wordRepeats: 'Убирает повтор слова подряд. Пример: «и и» → «и». Агрессивно: проверьте текст.',
	forceSpaces: 'Ставит пробел после знаков, если его забыли. Пример: «Да,конечно» → «Да, конечно».',
	numberFormatting: 'Разряды и десятичная запятая. Пример: «1000000» → «1 000 000», «3.14» → «3,14».',
	currency: 'Сокращает валюты до символа. Пример: «100 руб.» → «100 ₽».',
	ordinals: 'Порядковые числительные. Пример: «1-ый» → «1-й».',
	isoDates: 'ISO-даты → привычный формат. Пример: «2023-10-25» → «25.10.2023».',
	phones: 'Форматирует телефоны. Пример: «+7 999 123-45-67» → «+7 (999) 123-45-67».',
	millionsNbsp: 'Неразрывный пробел в «млн», «млрд», «тыс.». Пример: «5 млн» → «5 млн» (NBSP).',
	extendedDashes: 'Дефис → тире в диапазонах и конструкциях. Пример: «10-20» → «10–20».',
	softHyphens: 'Расставляет мягкие переносы (SHY) по алгоритму переносов. Пример: «типографика» → «ти\u00ADпо\u00ADгра\u00ADфи\u00ADка».',
	functionWords: 'Неразрывный пробел после коротких служебных слов. Пример: «в доме» → «в доме» (NBSP).',
	shortWordsJoin: 'Склейка коротких слов (1–2 буквы) со следующим. Агрессивно — включите с проверкой.',
	particles: 'Неразрывный пробел перед частицами («ли», «же», «бы»). Пример: «сказал ли» → «сказал ли» (NBSP).',
	addressParts: 'Неразрывный пробел в адресах. Пример: «г. Москва» → «г. Москва» (NBSP).',
	references: 'Неразрывный пробел в «№», «§», «стр.». Пример: «стр. 12» → «стр. 12» (NBSP).',
	units: 'Неразрывный пробел между числом и единицей. Пример: «5 кг» → «5 кг» (NBSP).',
	numberWords: 'Неразрывный пробел между числом и словом. Пример: «10 яблок» → «10 яблок» (NBSP).',
	parentheses: 'Неразрывный пробел перед скобкой с аббревиатурой. Пример: «(ГОСТ)» остаётся без разрыва.',
	numberAnyWord: 'Неразрывный пробел после числа перед словом. Пример: «2026 год» → «2026 год» (NBSP).',
	extendedNbsp: 'NBSP для инициалов, «P.S.», «§» и подобных сокращений. Пример: «А. С. Пушкин».',
	sentenceEndNbsp: 'NBSP перед последним словом фразы, чтобы не оставалось висячих слов.',
	dialogueDashes: 'Оформляет реплики диалога длинным тире. Агрессивно: может задеть markdown-списки.',
	quotes: 'Прямые кавычки → «ёлочки» с вложенностью. Пример: «"слово"» → ««слово»».',
	yo: 'Заменяет «е» на «ё» по словарю. Агрессивно: зависит от контекста. Пример: «еще» → «ещё».',
	spaceCleanup: 'Убирает лишние пробелы, пробелы перед пунктуацией и после скобок.',
	customReplacements: 'Ваши собственные правила замен и защит. Настраиваются ниже.',
	noHyphensInHeadings: 'Удаляет мягкие переносы из заголовков Markdown (ATX и Setext).'
};

export const RULE_HELP_EN: HelpMap = {
	bom: 'Removes the BOM (invisible character at the start of a file). Example: “\\uFEFFText” → “Text”.',
	normalizeNbsp: 'Normalizes all kinds of non-breaking spaces to a regular space. Risky: your NBSP are lost.',
	ellipsis: 'Replaces three dots with an ellipsis. Example: “Text...” → “Text…”.',
	punctuation: 'Collapses repeated punctuation. Example: “Yes!!!” → “Yes!”.',
	arrows: 'Converts arrows to typographic symbols. Example: “a -> b” → “a → b”.',
	mathSymbols: 'Replaces math notation with symbols. Example: “x <= y” → “x ≤ y”.',
	copyright: 'Replaces (c), (tm), (r) with symbols. Example: “(c) 2026” → “© 2026”.',
	fractions: 'Plain fractions → Unicode symbols. Example: “1/2” → “½”.',
	apostrophe: 'Straight apostrophe → typographic. Example: “don\'t” → “don’t”.',
	symbolsMisc: 'Miscellaneous symbols: ™, ®, ±, × and more.',
	romanNumerals: 'Cyrillic Х/І inside Roman numerals → Latin. Example: “ХХI” → “XXI”.',
	wordRepeats: 'Removes a word repeated twice in a row. Example: “and and” → “and”. Aggressive.',
	forceSpaces: 'Adds a space after punctuation when missing. Example: “Yes,of course” → “Yes, of course”.',
	numberFormatting: 'Thousands separators and decimal comma. Example: “1000000” → “1 000 000”, “3.14” → “3,14”.',
	currency: 'Shortens currencies to a symbol. Example: “100 RUB” → “100 ₽”.',
	ordinals: 'Ordinal numerals. Example: “1st” → “1-й” (Russian style).',
	isoDates: 'ISO dates → local format. Example: “2023-10-25” → “25.10.2023”.',
	phones: 'Formats phone numbers. Example: “+7 999 123-45-67” → “+7 (999) 123-45-67”.',
	millionsNbsp: 'Non-breaking space in “million”, “billion”, “thousand”.',
	extendedDashes: 'Hyphen → en dash in ranges. Example: “10-20” → “10–20”.',
	softHyphens: 'Inserts soft hyphens (SHY) using the hyphenation algorithm.',
	functionWords: 'Non-breaking space after short function words (Russian).',
	shortWordsJoin: 'Joins short (1–2 letter) words with the next one. Aggressive.',
	particles: 'Non-breaking space before particles (Russian “ли”, “же”, “бы”).',
	addressParts: 'Non-breaking space in addresses (Russian style).',
	references: 'Non-breaking space in “No.”, “§”, “p.” (Russian abbreviation forms).',
	units: 'Non-breaking space between a number and a unit. Example: “5 kg” → “5 kg” (NBSP).',
	numberWords: 'Non-breaking space between a number and a word.',
	parentheses: 'Non-breaking space before parentheses with an abbreviation.',
	numberAnyWord: 'Non-breaking space after a number before a word.',
	extendedNbsp: 'NBSP for initials, “P.S.”, “§” and similar abbreviations.',
	sentenceEndNbsp: 'NBSP before the last word of a sentence to avoid orphans.',
	dialogueDashes: 'Formats dialogue lines with an em dash. Aggressive for Markdown lists.',
	quotes: 'Straight quotes → guillemets with nesting. Example: “"word"” → “«word»”.',
	yo: 'Replaces “е” with “ё” using the dictionary. Aggressive: context-dependent.',
	spaceCleanup: 'Removes extra spaces, spaces before punctuation and after brackets.',
	customReplacements: 'Your own replacement and protection rules. Configured below.',
	noHyphensInHeadings: 'Removes soft hyphens from Markdown headings (ATX and Setext).'
};

/** Справка по правилу: ru для русской локали, иначе — английская версия. */
export function getRuleHelp(ruleId: string, locale: Locale): string | undefined {
	if (locale === 'ru' || locale === 'be' || locale === 'uk') {
		return RULE_HELP_RU[ruleId] ?? RULE_HELP_EN[ruleId];
	}
	return RULE_HELP_EN[ruleId];
}
