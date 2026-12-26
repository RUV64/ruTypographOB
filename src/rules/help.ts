/**
 * Справка по параметрам (RFC 0001, Фазы 2b и 3b).
 *
 * Храним отдельно от `locales/*.json`, чтобы не нарушать инвариант
 * «наборы ключей во всех локалях совпадают»: справка есть в `ru` и `en`,
 * для остальных языков используется английский fallback (кроме be/uk —
 * они читают русский).
 *
 * Виды текстов:
 *   • справка по правилам (короткая, 1–2 предложения + пример «до → после»);
 *   • справка по прочим настройкам;
 *   • развёрнутая справка по пользовательским заменам (пункты + ссылка).
 *
 * Невидимые символы (NBSP/SHY) в примерах показываются видимыми знаками:
 * это делает модалка справки через `visualizeInvisibles()`.
 */
import type { Locale } from '../i18n';

type HelpMap = Record<string, string>;

/** Ссылка на внешнюю документацию. */
export interface HelpLink {
	label: string;
	url: string;
}

/** Запись справки: краткое описание + необязательные пункты и ссылки. */
export interface HelpEntry {
	/** Одно-два предложения. */
	summary: string;
	/** Дополнительные абзацы/пункты списка. */
	blocks?: string[];
	/** Внешние ссылки (например, документация по регулярным выражениям). */
	links?: HelpLink[];
}

/**
 * Короткая справка по правилам. Ключ — `RuleDefinition.id`.
 * Примеры намеренно содержат настоящие NBSP/SHY: модалка покажет их как ␣/¬.
 */
export const RULE_HELP_RU: HelpMap = {
	bom: 'Удаляет BOM (невидимый символ в начале файла). Пример: «\\uFEFFТекст» → «Текст».',
	normalizeNbsp: 'Приводит все виды неразрывных пробелов к обычному. Рискованно: теряются ваши NBSP. Пример: «а\u00A0б» → «а б».',
	ellipsis: 'Заменяет три точки на многоточие. Пример: «Текст...» → «Текст…».',
	punctuation: 'Убирает повторы знаков пунктуации. Пример: «Да!!!» → «Да!».',
	keyboardLayout: 'Исправляет слова, набранные в неверной раскладке. Пример: «ghbdtn» → «привет», «rjytxyj» → «конечно». По умолчанию выключено.',
	arrows: 'Превращает стрелки в типографские символы. Пример: «a -> b» → «a → b».',
	mathSymbols: 'Заменяет математические обозначения на символы. Пример: «x <= y» → «x ≤ y», «10 x 5» → «10×5».',
	copyright: 'Заменяет (c), (tm), (r) на символы. Пример: «(c) 2026» → «© 2026».',
	fractions: 'Обычные дроби → символы Unicode. Пример: «1/2» → «½».',
	apostrophe: 'Прямой апостроф → типографский. Пример: «don\'t» → «don’t».',
	symbolsMisc: 'Схлопывает двойной знак номера. Пример: «№ №» → «№».',
	minusSign: 'Заменяет дефис-минус на типографский минус (−) в числах. Режим: отрицательные числа (−5) или вычитание (10 − 3). По умолчанию выключено.',
	romanNumerals: 'Кириллические Х/І в римских числах → латиница. Пример: «ХХI» → «XXI».',
	wordRepeats: 'Убирает повтор слова подряд. Пример: «и и» → «и». Агрессивно: проверьте текст.',
	forceSpaces: 'Ставит пробел после знаков, если его забыли. Пример: «Да,конечно» → «Да, конечно».',
	numberFormatting: 'Разряды и десятичная запятая. Пример: «1000000» → «1 000 000», «3.14» → «3,14».',
	currency: 'Сокращает валюты до символа. Пример: «100 руб.» → «100 ₽».',
	ordinals: 'Порядковые числительные. Пример: «1-ый» → «1-й».',
	isoDates: 'ISO-даты → привычный формат. Пример: «2023-10-25» → «25.10.2023».',
	phones: 'Форматирует телефоны. Пример: «+7 999 123-45-67» → «+7 (999) 123-45-67».',
	millionsNbsp: 'Неразрывный пробел в «млн», «млрд», «тыс.». Пример: «5 млн» → «5\u00A0млн» (NBSP → ␣).',
	extendedDashes: 'Дефис → тире в диапазонах и конструкциях. Пример: «10-20» → «10–20».',
	nonBreakingHyphen: 'Делает дефис неразрывным (U+2011): частицы (кто-то, где-нибудь, всё-таки), наречия (по-русски, во-первых), пары (из-за, точь-в-точь), аббревиатуры (ж.-д., р-н), модели и индексы (Ил-76, COVID-19, B-12), наращения (5-й, 100-летие), латиница+слово (web-сайт) и ваш список. По умолчанию выключено.',
	hyphenU2010: 'Заменяет дефис-минус на типографский дефис U+2010 внутри слов (научно-исследовательский, по-русски). По умолчанию выключено: часть шрифтов и поиск работают с U+002D.',
	figureDash: 'Заменяет дефис между цифрами на цифровое тире U+2012 (равно по ширине цифре). Пример: «123-45-67» → «123‒45‒67». По умолчанию выключено: может задеть числовые диапазоны.',
	softHyphens: 'Расставляет мягкие переносы (SHY) по алгоритму переносов. Пример: «типографика» → «ти\u00ADпо\u00ADгра\u00ADфи\u00ADка» (SHY → ¬).',
	functionWords: 'Неразрывный пробел после коротких служебных слов. Пример: «в доме» → «в\u00A0доме» (NBSP → ␣).',
	shortWordsJoin: 'Склейка коротких слов (1–2 буквы) со следующим. Агрессивно — включите с проверкой.',
	particles: 'Неразрывный пробел перед частицами («ли», «же», «бы»). Пример: «сказал ли» → «сказал\u00A0ли» (NBSP → ␣).',
	addressParts: 'Неразрывный пробел в адресах. Пример: «г. Москва» → «г.\u00A0Москва» (NBSP → ␣).',
	references: 'Неразрывный пробел в «№», «§», «стр.». Пример: «стр. 12» → «стр.\u00A012» (NBSP → ␣).',
	units: 'Неразрывный пробел между числом и единицей. Пример: «5 кг» → «5\u00A0кг» (NBSP → ␣).',
	numberWords: 'Неразрывный пробел между числом и словом. Пример: «10 яблок» → «10\u00A0яблок» (NBSP → ␣).',
	parentheses: 'Неразрывный пробел перед скобкой с аббревиатурой. Пример: «(ГОСТ)» остаётся без разрыва.',
	numberAnyWord: 'Неразрывный пробел после числа перед словом. Пример: «2026 год» → «2026\u00A0год» (NBSP → ␣).',
	extendedNbsp: 'NBSP для инициалов, «P.S.», «§» и подобных сокращений. Пример: «А. С. Пушкин».',
	sentenceEndNbsp: 'NBSP перед последним словом фразы, чтобы не оставалось висячих слов.',
	dialogueDashes: 'Оформляет реплики диалога длинным тире. Агрессивно: может задеть markdown-списки.',
	quotes: 'Прямые кавычки → «ёлочки» с вложенностью. Пример: «"слово"» → ««слово»».',
	yo: 'Заменяет «е» на «ё» по словарю. Агрессивно: зависит от контекста. Пример: «еще» → «ещё».',
	yoContext: 'Контекстные фразы ёфикатора: «все равно» → «всё равно», «все же» → «всё же», «он берет» → «он берёт». Агрессивно.',
	spaceCleanup: 'Убирает лишние пробелы, пробелы перед пунктуацией и после скобок.',
	customReplacements: 'Ваши собственные правила замен и защит. Настраиваются тремя списками ниже.',
	noHyphensInHeadings: 'Удаляет мягкие переносы из заголовков Markdown (ATX и Setext).',
	structTrailingSpaces: 'Удаляет пробелы и табы в конце строк — файлы остаются чистыми.',
	structBlankLines: 'Заменяет идущие подряд пустые строки одной. Внутри блоков кода не трогает.',
	structFinalNewline: 'Оставляет ровно один перевод строки в конце файла (частая норма git). Пример: текст без «\\n» в конце → текст с одним «\\n».',
	structHeadingPunctuation: 'Убирает точку и подобную пунктуацию в конце заголовка. Пример: «Заголовок.» → «Заголовок».',
	structBulletMarkers: 'Заменяет типографские маркеры списка (•, ·, ‣, ◦, ▪) на markdown-дефис. Пример: «• пункт» → «- пункт».',
	structEmptyListMarkers: 'Удаляет строки, состоящие только из маркера списка (одинокий «-», «*», «1.»).',
	structFootnotePunctuation: 'Ставит знак сноски после знака препинания (русская норма). Пример: «слово[^1].» → «слово.[^1]».',
	structLinkSpacing: 'Убирает пробелы внутри ссылок. Пример: «[ текст ]( url )» → «[текст](url)».',
	structUnorderedStyle: 'Приводит маркеры неупорядоченного списка «*» и «+» к единому «-». Пример: «* пункт» → «- пункт».',
	structListMarkerSpace: 'Вставляет пробел после маркера списка, если его нет. Пример: «-пункт» → «- пункт»; «1.пункт» → «1. пункт».',
	structConsecutiveListMarkers: 'Схлопывает повторяющиеся маркеры списка одного вида. Пример: «- - пункт» → «- пункт».',
	structListBlankLines: 'Убирает пустые строки между элементами списка (в т.ч. чек-листа). Пример: «- a», пустая строка, «- b» → «- a», «- b».',
	structSpaceAroundChars: 'Убирает пробелы вокруг указанных символов. Пример (набор «/»): «а / б» → «а/б».',
	nbspStyle: 'Каким символом заменяются неразрывные пробелы, расставленные правилами: NBSP (U+00A0), узкий U+202F или обычный пробел.',
	structHyphenatedLineBreaks: 'Соединяет строки, разорванные переносом с дефисом в конце строки.',
	structBlockquoteStyle: 'Добавляет пробел после «>» в цитатах. Пример: «>текст» → «> текст».'
};

export const RULE_HELP_EN: HelpMap = {
	bom: 'Removes the BOM (invisible character at the start of a file). Example: “\\uFEFFText” → “Text”.',
	normalizeNbsp: 'Normalizes all kinds of non-breaking spaces to a regular space. Risky: your NBSP are lost. Example: “а\u00A0б” → “а б”.',
	ellipsis: 'Replaces three dots with an ellipsis. Example: “Text...” → “Text…”.',
	punctuation: 'Collapses repeated punctuation. Example: “Yes!!!” → “Yes!”.',
	keyboardLayout: 'Fixes words typed in the wrong keyboard layout. Example: “ghbdtn” → “привет”, “rjytxyj” → “конечно”. Off by default.',
	arrows: 'Converts arrows to typographic symbols. Example: “a -> b” → “a → b”.',
	mathSymbols: 'Replaces math notation with symbols. Example: “x <= y” → “x ≤ y”, “10 x 5” → “10×5”.',
	copyright: 'Replaces (c), (tm), (r) with symbols. Example: “(c) 2026” → “© 2026”.',
	fractions: 'Plain fractions → Unicode symbols. Example: “1/2” → “½”.',
	apostrophe: 'Straight apostrophe → typographic. Example: “don\'t” → “don’t”.',
	symbolsMisc: 'Collapses a doubled number sign. Example: “№ №” → “№”.',
	minusSign: 'Replaces the hyphen-minus with a typographic minus (−) in numbers. Mode: negative numbers (−5) or subtraction (10 − 3). Off by default.',
	romanNumerals: 'Cyrillic Х/І inside Roman numerals → Latin. Example: “ХХI” → “XXI”.',
	wordRepeats: 'Removes a word repeated twice in a row. Example: “and and” → “and”. Aggressive.',
	forceSpaces: 'Adds a space after punctuation when missing. Example: “Yes,of course” → “Yes, of course”.',
	numberFormatting: 'Thousands separators and decimal comma. Example: “1000000” → “1 000 000”, “3.14” → “3,14”.',
	currency: 'Shortens currencies to a symbol. Example: “100 RUB” → “100 ₽”.',
	ordinals: 'Ordinal numerals. Example: “1st” → “1-й” (Russian style).',
	isoDates: 'ISO dates → local format. Example: “2023-10-25” → “25.10.2023”.',
	phones: 'Formats phone numbers. Example: “+7 999 123-45-67” → “+7 (999) 123-45-67”.',
	millionsNbsp: 'Non-breaking space in “million”, “billion”, “thousand”. Example: “5 million” → “5\u00A0million” (NBSP → ␣).',
	extendedDashes: 'Hyphen → en dash in ranges. Example: “10-20” → “10–20”.',
	nonBreakingHyphen: 'Makes the hyphen non-breaking (U+2011): particles (кто-то, где-нибудь, всё-таки), adverbs (по-русски, во-первых), pairs (из-за, точь-в-точь), abbreviations (ж.-д., р-н), models/indexes (Ил-76, COVID-19, B-12), numerals (5-й, 100-летие), Latin+word (web-сайт) and your list. Off by default.',
	hyphenU2010: 'Replaces the hyphen-minus with the typographic hyphen U+2010 inside words. Off by default: some fonts and search use U+002D.',
	figureDash: 'Replaces the hyphen between digits with the figure dash U+2012 (one digit wide). Example: “123-45-67” → “123‒45‒67”. Off by default: may affect numeric ranges.',
	softHyphens: 'Inserts soft hyphens (SHY) using the hyphenation algorithm. “typography” → “ty\u00ADpog\u00ADra\u00ADphy” (SHY → ¬).',
	functionWords: 'Non-breaking space after short function words (Russian). Example: “в доме” → “в\u00A0доме” (NBSP → ␣).',
	shortWordsJoin: 'Joins short (1–2 letter) words with the next one. Aggressive.',
	particles: 'Non-breaking space before particles (Russian “ли”, “же”, “бы”). Example: “сказал ли” → “сказал\u00A0ли” (NBSP → ␣).',
	addressParts: 'Non-breaking space in addresses (Russian style).',
	references: 'Non-breaking space in “No.”, “§”, “p.” (Russian abbreviation forms).',
	units: 'Non-breaking space between a number and a unit. Example: “5 kg” → “5\u00A0kg” (NBSP → ␣).',
	numberWords: 'Non-breaking space between a number and a word. Example: “10 apples” → “10\u00A0apples” (NBSP → ␣).',
	parentheses: 'Non-breaking space before parentheses with an abbreviation.',
	numberAnyWord: 'Non-breaking space after a number before a word. Example: “2026 year” → “2026\u00A0year” (NBSP → ␣).',
	extendedNbsp: 'NBSP for initials, “P.S.”, “§” and similar abbreviations.',
	sentenceEndNbsp: 'NBSP before the last word of a sentence to avoid orphans.',
	dialogueDashes: 'Formats dialogue lines with an em dash. Aggressive for Markdown lists.',
	quotes: 'Straight quotes → guillemets with nesting. Example: “"word"” → “«word»”.',
	yo: 'Replaces “е” with “ё” using the dictionary. Aggressive: context-dependent.',
	yoContext: 'Yoficator context phrases: “все равно” → “всё равно”, “все же” → “всё же”, “он берет” → “он берёт”. Aggressive.',
	spaceCleanup: 'Removes extra spaces, spaces before punctuation and after brackets.',
	customReplacements: 'Your own replacement and protection rules. Configured in the three lists below.',
	noHyphensInHeadings: 'Removes soft hyphens from Markdown headings (ATX and Setext).',
	structTrailingSpaces: 'Removes spaces and tabs at the end of lines — keeps files clean.',
	structBlankLines: 'Collapses consecutive blank lines into one. Never touches code blocks.',
	structFinalNewline: 'Keeps exactly one newline at the end of the file (a common git norm).',
	structHeadingPunctuation: 'Removes a trailing period and similar punctuation from headings. Example: “Heading.” → “Heading”.',
	structBulletMarkers: 'Replaces typographic list markers (•, ·, ‣, ◦, ▪) with a markdown hyphen. Example: “• item” → “- item”.',
	structEmptyListMarkers: 'Removes lines that consist only of a list marker (a lone “-”, “*”, “1.”).',
	structFootnotePunctuation: 'Places the footnote reference after punctuation (Russian norm). Example: “word[^1].” → “word.[^1]”.',
	structLinkSpacing: 'Removes spaces inside links. Example: “[ text ]( url )” → “[text](url)”.',
	structUnorderedStyle: 'Normalizes unordered list markers “*” and “+” to “-”. Example: “* item” → “- item”.',
	structListMarkerSpace: 'Inserts a space after a list marker when missing. Example: “-item” → “- item”; “1.item” → “1. item”.',
	structConsecutiveListMarkers: 'Collapses repeated list markers of the same kind. Example: “- - item” → “- item”.',
	structListBlankLines: 'Removes blank lines between list items (incl. checklists). Example: “- a”, blank line, “- b” → “- a”, “- b”.',
	structSpaceAroundChars: 'Removes spaces around the given characters. Example (set “/”): “a / b” → “a/b”.',
	nbspStyle: 'Which character non-breaking spaces placed by rules are replaced with: NBSP (U+00A0), narrow U+202F or a plain space.',
	structHyphenatedLineBreaks: 'Joins lines broken with a trailing hyphen.',
	structBlockquoteStyle: 'Adds a space after “>” in blockquotes. Example: “>text” → “> text”.'
};

/** Короткая справка по настройкам, которые не являются правилами. */
const SETTING_HELP_RU: HelpMap = {
	'setting.language': 'Язык интерфейса плагина. «Авто» — по языку Obsidian/системы.',
	'setting.presets': 'Готовые наборы правил. Включают и выключают сразу много правил.',
	'setting.yo.download': 'Скачивает словарь ёфикатора из релиза и сохраняет его в vault.',
	'setting.yo.url': 'Ссылка на файл словаря. По умолчанию — файл из asset текущего релиза.',
	'setting.yo.path': 'Путь к словарю внутри vault (относительный). Например: data/yo.json.',
	'setting.yo.reload': 'Перезагрузить словарь с диска или удалить загруженную копию.',
	'setting.yo.status': 'Текущий источник словаря и число слов в нём.',
	'setting.live.enable': 'Автоматически применять типографику при вводе. Переключается командой «Вкл/выкл live-режим» или индикатором в статус-баре (на мобильных статус-бара нет — используйте палитру команд или этот переключатель).',
	'setting.live.triggers': 'Символы, после которых запускается обработка строки (пробел, знаки, скобки).',
	'setting.live.decorations': 'Подсвечивает невидимые символы (NBSP, мягкие переносы) в редакторе. Текст при этом не изменяется.',
	'setting.live.hints': 'Подсвечивает места, которые типографика изменила бы, — без правки текста.',
	'setting.paste.enable': 'Типографировать текст, вставленный из буфера обмена.',
	'setting.paste.cleanup': 'Перед обработкой: обрезает пробелы по краям, схлопывает пустые строки и убирает маркер списка, если он уже есть в текущей строке.',
	'setting.paste.respectOthers': 'Пока включён плагин, который сам обрабатывает вставку (Paste Table, NamedLinks, Auto Link Title и т. п.), paste-типографика молчит и не мешает ему.',
	'setting.advanced.format': 'Формат вставляемых символов: Unicode (\\u00A0, \\u00AD) или HTML (&nbsp;, &shy;). Для обычной работы — Unicode.',
	'setting.advanced.preview': 'Показывать окно предпросмотра перед применением изменений.',
	'setting.advanced.frontmatterProfiles': 'Профиль заметки берётся из её frontmatter: rutypograph: strict|soft|publishing|hyphens-only (применить пресет) или off (не обрабатывать).',
	'setting.advanced.customProfiles': 'Пользовательские профили в JSON: имя → переопределения настроек. frontmatter ссылается на них как rutypograph: имя.',
	'setting.advanced.profilesManager': 'Кнопка со списком профилей: удаление и добавление нового профиля из текущих настроек.',
	'setting.advanced.folderProfiles': 'Профили по папкам в JSON: путь папки → имя профиля. Применяется, если у заметки нет профиля в frontmatter.',
	'setting.advanced.tagProfiles': 'Профили по тегам в JSON: тег → имя профиля. Применяется, если у заметки нет frontmatter-профиля (перед профилем по папке).',
	'setting.advanced.nbHyphenList': 'По одному слову в строке. Дефисы в этих словах станут неразрывными (U+2011).',
};

const SETTING_HELP_EN: HelpMap = {
	'setting.language': 'Plugin interface language. “Auto” follows Obsidian/OS language.',
	'setting.presets': 'Ready-made rule sets. They toggle many rules at once.',
	'setting.yo.download': 'Downloads the yoficator dictionary from the release and stores it in the vault.',
	'setting.yo.url': 'Dictionary file URL. Defaults to the asset of the current release.',
	'setting.yo.path': 'Path to the dictionary inside the vault (relative). For example: data/yo.json.',
	'setting.yo.reload': 'Reload the dictionary from disk, or delete the downloaded copy.',
	'setting.yo.status': 'Current dictionary source and word count.',
	'setting.live.enable': 'Automatically apply typography while typing. Toggle it with the “Toggle live mode” command or the status bar indicator (mobile has no status bar — use the command palette or this switch).',
	'setting.live.triggers': 'Characters that trigger line processing (space, punctuation, brackets).',
	'setting.live.decorations': 'Highlights invisible characters (NBSP, soft hyphens) in the editor. The text is not modified.',
	'setting.live.hints': 'Highlights what typography would change — without editing the text.',
	'setting.paste.enable': 'Typograph text pasted from the clipboard.',
	'setting.paste.cleanup': 'Before processing: trims surrounding whitespace, collapses blank lines and drops the list marker if the current line already has one.',
	'setting.paste.respectOthers': 'While a plugin that handles paste itself is enabled (Paste Table, NamedLinks, Auto Link Title, etc.), paste typography stays out of the way.',
	'setting.advanced.format': 'Format of inserted characters: Unicode (\\u00A0, \\u00AD) or HTML (&nbsp;, &shy;). Use Unicode for normal work.',
	'setting.advanced.preview': 'Show the preview window before applying changes.',
	'setting.advanced.frontmatterProfiles': 'The note profile is read from its frontmatter: rutypograph: strict|soft|publishing|hyphens-only (apply preset) or off (skip).',
	'setting.advanced.customProfiles': 'Custom profiles as JSON: name → setting overrides. frontmatter references them as rutypograph: name.',
	'setting.advanced.profilesManager': 'Button with the profile list: delete a profile or add a new one from the current settings.',
	'setting.advanced.folderProfiles': 'Folder profiles as JSON: folder path → profile name. Used when a note has no frontmatter profile.',
	'setting.advanced.tagProfiles': 'Tag profiles as JSON: tag → profile name. Used when a note has no frontmatter profile (before the folder profile).',
	'setting.advanced.nbHyphenList': 'One word per line. Their hyphens become non-breaking (U+2011).',
};

const MDN_RU = 'https://developer.mozilla.org/ru/docs/Web/JavaScript/Guide/Regular_expressions';
const MDN_EN = 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_expressions';

/** Развёрнутая справка по пользовательским заменам (со ссылкой на regex). */
const ADVANCED_HELP_RU: Record<string, HelpEntry> = {
	customReplacements: {
		summary: 'Свои замены, защита фраз и собственные ё-слова. Настройки — в трёх списках ниже; каждое правило на отдельной строке.',
		blocks: [
			'Пустые строки и строки, начинающиеся с «#», игнорируются.',
			'Старый формат (одно поле) переносится автоматически при первом запуске; старое значение сохраняется в data.json.'
		]
	},
	'setting.advanced.rules': {
		summary: 'Замены по простому синтаксису — по одному правилу в строке.',
		blocks: [
			'текст -> замена — литеральная замена: ищется ровно этот текст.',
			'~шаблон/флаги -> замена — замена по регулярному выражению. Флаги пишутся после последнего «/», например ~\\b(США|ОАЭ)\\b/gi. В замене можно ссылаться на группы: $1.',
			'# комментарий — пояснение, не является правилом.'
		],
		links: [{ label: 'Справка по регулярным выражениям (MDN)', url: MDN_RU }]
	},
	'setting.advanced.protected': {
		summary: 'Фразы, которые не нужно типографировать — по одной в строке.',
		blocks: [
			'фраза — оставить как есть (исключить из обработки).',
			'фраза -> замена — заменить принудительно, вместо типографики.'
		]
	},
	'setting.advanced.yoWords': {
		summary: 'Свои пары для ёфикатора — по одной в строке.',
		blocks: ['елка -> ёлка — добавить пару в словарь ёфикатора (работает при включённом ёфикаторе).']
	}
};

const ADVANCED_HELP_EN: Record<string, HelpEntry> = {
	customReplacements: {
		summary: 'Your own replacements, phrase protection and custom ё-words. Configured in the three lists below; one rule per line.',
		blocks: [
			'Empty lines and lines starting with “#” are ignored.',
			'The old single-field format is migrated automatically on first launch; the old value stays in data.json.'
		]
	},
	'setting.advanced.rules': {
		summary: 'Replacements with a simple syntax — one rule per line.',
		blocks: [
			'text -> replacement — literal replacement: this exact text is matched.',
			'~pattern/flags -> replacement — regular-expression replacement. Flags go after the last “/”, e.g. ~\\b(USA|UAE)\\b/gi. Use $1 etc. for capture groups.',
			'# comment — a note, not a rule.'
		],
		links: [{ label: 'Regular expressions guide (MDN)', url: MDN_EN }]
	},
	'setting.advanced.protected': {
		summary: 'Phrases that must not be typographed — one per line.',
		blocks: [
			'phrase — leave as is (exclude from processing).',
			'phrase -> replacement — force a replacement instead of typography.'
		]
	},
	'setting.advanced.yoWords': {
		summary: 'Your own pairs for the yoficator — one per line.',
		blocks: ['елка -> ёлка — add a pair to the yoficator dictionary (active when the yoficator is on).']
	}
};

/** Русская справка — для ru/be/uk, иначе английская. */
function isRussian(locale: Locale): boolean {
	return locale === 'ru' || locale === 'be' || locale === 'uk';
}

/** Короткая справка по правилу: ru для русской локали, иначе — английская версия. */
export function getRuleHelp(ruleId: string, locale: Locale): string | undefined {
	return isRussian(locale)
		? RULE_HELP_RU[ruleId] ?? RULE_HELP_EN[ruleId]
		: RULE_HELP_EN[ruleId];
}

/**
 * Универсальная справка по параметру (правилу или настройке).
 *
 * Порядок поиска: развёрнутая справка (замены) → справка по правилу →
 * справка по настройке. Возвращает undefined, если текста нет.
 */
export function getHelpEntry(id: string, locale: Locale): HelpEntry | undefined {
	const ru = isRussian(locale);

	const advanced = ru ? ADVANCED_HELP_RU[id] ?? ADVANCED_HELP_EN[id] : ADVANCED_HELP_EN[id];
	if (advanced) return advanced;

	const rule = ru ? RULE_HELP_RU[id] ?? RULE_HELP_EN[id] : RULE_HELP_EN[id];
	if (rule) return { summary: rule };

	const setting = ru ? SETTING_HELP_RU[id] ?? SETTING_HELP_EN[id] : SETTING_HELP_EN[id];
	if (setting) return { summary: setting };

	return undefined;
}
