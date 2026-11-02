// ─────────────────────────────────────────────────────────────────────────
// Rushyfen — типографика для русского текста в Obsidian.
//
// Ключевой принцип безопасности:
//   Перед любой трансформацией код-блоки, math, ссылки, frontmatter,
//   комментарии %%...%% и теги #тег маскируются — иначе мягкие переносы
//   попали бы внутрь `кода` и сломали бы его. Маскировка и восстановление
//   реализованы в protect().
//
// Ключевой принцип однородности:
//   Внутри пайплайна все неразрывные пробелы и мягкие переносы ВСЕГДА
//   в Unicode-форме: NBSP (\u00A0) и SHY (\u00AD). Трансформации не
//   смотрят на настройки пользователя. Формат HTML применяется только
//   на выходе — в fromUnicode(). Поэтому:
//     • addSoftHyphens корректен независимо от формата пользователя;
//     • join* не смешивают &nbsp; и \u00A0 в одном тексте;
//     • повторный запуск не удваивает переносы при смене формата.
// ─────────────────────────────────────────────────────────────────────────

import { App, Editor, MarkdownView, Notice, Plugin, PluginSettingTab, Setting, TextAreaComponent } from 'obsidian';
import Hypher from 'hypher';
import russianPatterns from 'hyphenation.ru';

// ─────────────────────────────────────────────────────────────────────────
// Символы «внутри пайплайна».
//
// Трансформации всегда вставляют именно эти константы, не this.nbsp.
// Пользовательский формат (Unicode vs HTML) применяется только на
// границах — в toUnicode() при входе и fromUnicode() при выходе.
// Это делает пайплайн однородным и идемпотентным.
// ─────────────────────────────────────────────────────────────────────────
const NBSP = '\u00A0';
const SHY  = '\u00AD';

interface RushyfenSettings {
	enableSoftHyphens: boolean;
	enableFunctionWords: boolean;
	enableAddressParts: boolean;
	enableUnits: boolean;
	enableNumberWords: boolean;
	enableParentheses: boolean;
	enableQuotes: boolean;
	enableCustomReplacements: boolean;
	customReplacements: string;
	useUnicodeEntities: boolean;
}

const DEFAULT_SETTINGS: RushyfenSettings = {
	enableSoftHyphens: true,
	enableFunctionWords: true,
	enableAddressParts: true,
	enableUnits: true,
	enableNumberWords: true,
	enableParentheses: true,
	enableQuotes: true,
	enableCustomReplacements: false,
	customReplacements: '',
	useUnicodeEntities: true
};

export default class RushyfenPlugin extends Plugin {
	settings: RushyfenSettings;
	hypher: Hypher;

	async onload() {
		await this.loadSettings();
		this.hypher = new Hypher(russianPatterns);

		this.addCommand({
			id: 'apply-typography',
			name: 'Применить типографику к заметке',
			editorCallback: (editor: Editor, _view: MarkdownView) => {
				this.applyTypography(editor);
			}
		});

		this.addCommand({
			id: 'remove-all-typography',
			name: 'Убрать все типографские символы',
			editorCallback: (editor: Editor, _view: MarkdownView) => {
				this.removeAllTypography(editor);
			}
		});

		this.addSettingTab(new RushyfenSettingTab(this.app, this));
	}

	onunload() {}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}

	// ─────────────────────────────────────────────────────────────────────
	// toUnicode() конвертирует HTML-сущности в Unicode-символы. Вызывается
	// в начале пайплайна, чтобы трансформации работали с однородным текстом.
	// Без этого addSoftHyphens не распознал бы уже существующий &shy; как
	// «уже перенесённое слово» и поставил бы второй перенос.
	//
	// fromUnicode() — обратная конвертация в HTML, если пользователь выбрал
	// HTML-режим. Вызывается в конце пайплайна, перед restore.
	//
	// Обратите внимание: getters nbsp/shy удалены — трансформации больше не
	// зависят от пользовательской настройки. Всё общение с форматом — здесь.
	// ─────────────────────────────────────────────────────────────────────
	private toUnicode(text: string): string {
		return text
			.replace(/&nbsp;/gi, NBSP)
			.replace(/&shy;/gi, SHY);
	}

	private fromUnicode(text: string): string {
		if (this.settings.useUnicodeEntities) return text;
		return text
			.replace(/\u00A0/g, '&nbsp;')
			.replace(/\u00AD/g, '&shy;');
	}

	// ─────────────────────────────────────────────────────────────────────
	// protect(text) — маскирование «защищённых» регионов.
	//
	// Возвращает masked (с токенами \uE000N\uE001 вместо защищённых
	// кусков) и restore(s) для обратной замены.
	//
	// ПОРЯДОК ЗАМЕН КРИТИЧЕН:
	//   1. Frontmatter первым — иначе содержимое YAML могло бы быть
	//      съедено следующими правилами.
	//   2. Fenced code раньше inline: ```...``` захватывает целиком.
	//   3. %%...%% раньше тегов: #тег внутри комментария не должен
	//      маскироваться отдельно.
	//   4. $$...$$ раньше $...$: иначе inline-math съел бы первый $
	//      блочной формулы.
	//   5. Ссылки и wiki-links раньше тегов: # не должен попасть в URL.
	//   6. Теги последними — всё внутри защищённых регионов уже
	//      замаскировано и не считается тегом.
	// ─────────────────────────────────────────────────────────────────────
	private protect(text: string): { masked: string; restore: (s: string) => string } {
		const store: string[] = [];
		const put = (m: string) => `\uE000${store.push(m) - 1}\uE001`;
		const masked = text
			.replace(/^---\n[\s\S]*?\n---/, put)            // YAML frontmatter
			.replace(/```[\s\S]*?```/g, put)                // fenced code
			.replace(/`[^`\n]+`/g, put)                     // inline code
			.replace(/%%[\s\S]*?%%/g, put)                  // Obsidian-комментарии
			.replace(/\[\[[^\]]+\]\]/g, put)                // wiki-links
			.replace(/!?\[[^\]]*\]\([^)]*\)/g, put)         // markdown links / images
			.replace(/\$\$[\s\S]*?\$\$/g, put)              // block math
			.replace(/\$[^$\n]+\$/g, put)                   // inline math
			.replace(/#[\p{L}\p{N}_/-]+/gu, put);           // теги #тег
		return {
			masked,
			restore: s => s.replace(/\uE000(\d+)\uE001/g, (_, i) => store[+i])
		};
	}

	// ─────────────────────────────────────────────────────────────────────
	// replaceEditorContent — замена всего текста с сохранением undo-стека.
	//
	// В отличие от editor.setValue(), который сбрасывает историю и
	// заставляет пользователя потерять все предыдущие правки в Ctrl+Z,
	// editor.replaceRange() с диапазоном (0,0) → (lastLine, lastCh)
	// сохраняет undo как одну операцию «заменили весь текст».
	// ─────────────────────────────────────────────────────────────────────
	private replaceEditorContent(editor: Editor, newText: string) {
		const lastLine = editor.lineCount() - 1;
		const lastCh = (editor.getLine(lastLine) ?? '').length;
		editor.replaceRange(
			newText,
			{ line: 0, ch: 0 },
			{ line: lastLine, ch: lastCh }
		);
	}

	// ─────────────────────────────────────────────────────────────────────
	// Главный поток применения типографики.
	//
	// Шаги: прочитать оригинал → protect → toUnicode → трансформации →
	// fromUnicode → restore → если изменилось, записать и восстановить курсор.
	//
	// Порядок трансформаций:
	//   • addSoftHyphens первым: вставляет SHY внутрь слов. SHY не входит
	//     в [а-яё], поэтому последующие join* слово не трогают.
	//   • convertQuotes последним из встроенных — «ёлочки» не влияют на
	//     другие замены, но семантически финальная косметика в конце.
	//   • applyCustomReplacements — самый последний: пользователь видит
	//     финальный результат и может переопределить что угодно.
	// ─────────────────────────────────────────────────────────────────────
	applyTypography(editor: Editor) {
		const originalText = editor.getValue();
		const cursor = editor.getCursor();

		const { masked, restore } = this.protect(originalText);
		let text = this.toUnicode(masked);

		if (this.settings.enableSoftHyphens)         text = this.addSoftHyphens(text);
		if (this.settings.enableFunctionWords)       text = this.joinFunctionWords(text);
		if (this.settings.enableAddressParts)        text = this.joinAddressParts(text);
		if (this.settings.enableUnits)               text = this.joinUnits(text);
		if (this.settings.enableNumberWords)         text = this.joinNumberWords(text);
		if (this.settings.enableParentheses)         text = this.joinParentheses(text);
		if (this.settings.enableQuotes)              text = this.convertQuotes(text);
		if (this.settings.enableCustomReplacements)  text = this.applyCustomReplacements(text);

		text = this.fromUnicode(text);
		text = restore(text);

		if (text !== originalText) {
			this.replaceEditorContent(editor, text);
			try { editor.setCursor(cursor); } catch {}
			new Notice('Rushyfen: Типографика применена успешно!');
		} else {
			new Notice('Rushyfen: Изменений не найдено.');
		}
	}

	// ─────────────────────────────────────────────────────────────────────
	// Обратная операция: удалить всё, что мог вставить плагин.
	//
	// ВАЖНО: деструктивно — удаляет ВСЕ &nbsp;/&shy;/\u00A0/\u00AD в файле,
	// даже если пользователь поставил их сам (например, для вёрстки в
	// HTML-блоке). Осознанный компромисс: отличить «наши» символы от
	// «пользовательских» без маркеров в тексте невозможно.
	// ─────────────────────────────────────────────────────────────────────
	removeAllTypography(editor: Editor) {
		const originalText = editor.getValue();
		const cursor = editor.getCursor();
		let text = originalText;

		text = text.replace(/&nbsp;/gi, ' ');
		text = text.replace(/&shy;/gi, '');
		text = text.replace(/\u00A0/g, ' ');
		text = text.replace(/\u00AD/g, '');

		if (text !== originalText) {
			this.replaceEditorContent(editor, text);
			try { editor.setCursor(cursor); } catch {}
			new Notice('Rushyfen: Все типографские символы удалены!');
		} else {
			new Notice('Rushyfen: Типографских символов не найдено.');
		}
	}

	// ─────────────────────────────────────────────────────────────────────
	// addSoftHyphens — расстановка мягких переносов внутри слов.
	//
	// Регэксп /([а-яё\u00AD]+(?:-[а-яё\u00AD]+)*)/gi разбирает:
	//   [а-яё\u00AD]+         — буквы (включая SHY для идемпотентности)
	//   (?:-[а-яё\u00AD]+)*   — «дефис + буквы» для «какой-то», «когда-нибудь»
	//
	// Hypher плохо понимает составные слова с дефисом (не знает, что
	// «какой-то» — два слова). split('-') + обработка частей + join('-').
	//
	// includes(SHY) — идемпотентность. Благодаря toUnicode() в начале
	// пайплайна, здесь всегда SHY, даже если пользователь выбрал
	// HTML-формат на выходе. Повторный запуск не удвоит переносы.
	// ─────────────────────────────────────────────────────────────────────
	addSoftHyphens(text: string): string {
		return text.replace(/([а-яё\u00AD]+(?:-[а-яё\u00AD]+)*)/gi, (word) => {
			if (word.includes(SHY)) return word;
			return word.split('-').map(part => {
				if (part.length < 5) return part;
				const hyphenated = this.hypher.hyphenate(part);
				if (hyphenated.length === 1) return part;
				return hyphenated.join(SHY);
			}).join('-');
		});
	}

	// ─────────────────────────────────────────────────────────────────────
	// joinFunctionWords — склейка предлогов/союзов со следующим словом.
	//
	//   (?<![а-яё])                     — lookbehind: перед предлогом не
	//                                     должно быть кириллицы. Заменяет \b,
	//                                     который в JS не работает с кириллицей.
	//   (${funcWords})                  — группа 1: сам предлог.
	//   \s+                             — пробельные символы.
	//   (?!(?:${funcWords})(?:\s|$))    — negative lookahead: если следующее
	//                                     слово тоже служебное — не склеиваем
	//                                     (иначе «в и что» дало бы двойную).
	//   (?=[а-яёa-z])                   — positive lookahead: за пробелом
	//                                     должна быть буква (отсекает «в 5»).
	//
	// Lookbehind фиксированной длины — (?<![а-яё]+) даст SyntaxError.
	// ─────────────────────────────────────────────────────────────────────
	joinFunctionWords(text: string): string {
		const funcWords = 'в|на|под|со|для|от|до|из|к|у|и|а|но|или|же|бы|ли|про|с|о|об|без|через|между|над|перед|при|не|ни';
		const regex = new RegExp(
			`(?<![а-яё])(${funcWords})\\s+(?!(?:${funcWords})(?:\\s|$))(?=[а-яёa-z])`,
			'gi'
		);
		return text.replace(regex, `$1${NBSP}`);
	}

	// ─────────────────────────────────────────────────────────────────────
	// joinAddressParts — склейка адресных частей с номером.
	//
	// Два независимых прохода — нельзя в одном регэкспе с одним флагом
	// сделать «ключевые слова регистронезависимо, а имена собственные —
	// строго с заглавной». Флаг i разворачивает [А-ЯЁ] до [а-яёА-ЯЁ],
	// и «Вчера 5» ложно склеивалось бы.
	//
	// Проход 2: имена собственные — с фильтром (?<!^) и (?<![.!?;:…]\s),
	// чтобы не ловить слово в начале строки или сразу после точки.
	// Компромисс: «Либихнехта 14» в начале строки тоже не сработает,
	// но это реже, чем «Вчера 5».
	// ─────────────────────────────────────────────────────────────────────
	joinAddressParts(text: string): string {
		const keywords = 'дом|корпус|строение|квартира|офис|ул\\.?|улица|проспект\\.?|пр\\.?|переулок\\.?|пер\\.?|бульвар\\.?|б-р\\.?|наб\\.?|набережная|шоссе|пл\\.?|площадь|проезд|тупик|аллея';
		text = text.replace(
			new RegExp(
				`(?<![а-яё])(${keywords})\\s+(\\d+[а-яёА-ЯЁ]?)(?![а-яёА-ЯЁ0-9])`,
				'gi'
			),
			`$1${NBSP}$2`
		);

		text = text.replace(
			/(?<!^)(?<![.!?;:…]\s)([А-ЯЁ][а-яё]{2,})\s+(\d+[а-яёА-ЯЁ]?)(?![а-яёА-ЯЁ0-9])/g,
			`$1${NBSP}$2`
		);

		return text;
	}

	// ─────────────────────────────────────────────────────────────────────
	// joinUnits — склейка числа с единицей измерения.
	//
	// Порядок альтернаций ВАЖЕН: длинные раньше коротких.
	// «км/ч» до «км», иначе «5 км/ч» матчнется как «5 км» + висящее «/ч».
	//
	// °[CcСс] — 4 варианта: латинская C/c и КИРИЛЛИЧЕСКАЯ С/с
	// (визуально неотличимы, но это разные кодпоинты; в русском тексте
	// кириллическая встречается очень часто).
	//
	// \s* (а не \s+) — склеит и «5кг» → «5\u00A0кг». Осознанный компромисс.
	// (?![а-яёa-z]) — не трогать «5 кгс» (кг + с = килограмм-сила).
	// ─────────────────────────────────────────────────────────────────────
	joinUnits(text: string): string {
		const units = 'процентов|кг|мл|мм|см|км\\/ч|м\\/с|байт|Мб|Гб|Тб|Кб|км|руб|г|т|л|м|°[CcСс]|°|%|₽|\\$|€';
		const regex = new RegExp(`(\\d+)\\s*(${units})(?![а-яёa-z])`, 'gi');
		return text.replace(regex, `$1${NBSP}$2`);
	}

	// ─────────────────────────────────────────────────────────────────────
	// joinNumberWords — склейка числа со словом.
	//
	// Числовая часть: целое + опциональная десятичная + опциональный диапазон:
	//   \d+ (?:[.,]\d+)? (?:[-–—]\s*\d+ (?:[.,]\d+)?)?
	// Покрывает 5, 5.5, 5,5, 5–6, 5-6, 5 — 6.
	//
	// \s+ (а не \s*) — «5лет» НЕ склеиваем: без пробела это опечатка.
	// (?![а-яё]) — критично для год|года|лет: без него «года» матчнулось бы
	// как «год» + висящая «а» (год — первая альтернатива).
	// ─────────────────────────────────────────────────────────────────────
	joinNumberWords(text: string): string {
		const words = 'год|года|лет|месяц|месяца|месяцев|неделя|недели|недель|день|дня|дней|час|часа|часов|минута|минуты|минут|секунда|секунды|секунд|раз|раза|процент|процента|процентов|человек|человека|людей|штука|штуки|штук|тысяч|тысячи|миллионов|миллиардов';
		const regex = new RegExp(
			`(\\d+(?:[.,]\\d+)?(?:\\s*[-–—]\\s*\\d+(?:[.,]\\d+)?)?)\\s+(${words})(?![а-яё])`,
			'gi'
		);
		return text.replace(regex, `$1${NBSP}$2`);
	}

	// ─────────────────────────────────────────────────────────────────────
	// joinParentheses — склейка слова с аббревиатурой в скобках.
	//
	// ОГРАНИЧЕНИЕ: только один токен в скобках ([а-яёa-z0-9]+).
	// «текст (кг/м³)» не сработает. Расширение до \\([^)]+\\) возможно,
	// но «съест» скобки в «сказал (шёпотом)».
	// ─────────────────────────────────────────────────────────────────────
	joinParentheses(text: string): string {
		const regex = /([а-яёa-z0-9]+)\s+\(([а-яёa-z0-9]+)\)/gi;
		return text.replace(regex, `$1${NBSP}($2)`);
	}

	// ─────────────────────────────────────────────────────────────────────
	// convertQuotes — замена прямых кавычек на «ёлочки».
	//
	//   (^|[^а-яёa-z0-9"])   — открывающая кавычка в начале строки или
	//                          после не-буквы/цифры/кавычки. Знаки
	//                          препинания подходят → «"привет",» работает.
	//   "([^"\n]+)"          — содержимое без вложенных кавычек и без \n.
	//   (?=[^а-яёa-z0-9"]|$) — закрывающая перед не-буквой/цифрой/кавычкой
	//                          или концом строки → «"привет".» работает.
	//
	// ОГРАНИЧЕНИЯ: вложенные «"он сказал "привет""» не поддерживаются;
	// многострочные кавычки не трогаются (обычно это непарные кавычки).
	// ─────────────────────────────────────────────────────────────────────
	convertQuotes(text: string): string {
		return text.replace(
			/(^|[^а-яёa-z0-9"])"([^"\n]+)"(?=[^а-яёa-z0-9"]|$)/gi,
			'$1«$2»'
		);
	}

	// ─────────────────────────────────────────────────────────────────────
	// applyCustomReplacements — пользовательские замены из настроек.
	//
	// Формат строк:
	//   #комментарий                          — игнорируется
	//   /регулярка/флаги|замена               — regex-режим
	//   обычный_текст|замена                  — plain-режим
	//
	// REGEX-РЕЖИМ:
	//   • /^\/(.*)\/([gimsuy]*)$/ — жадный .* до ПОСЛЕДНЕГО / в строке.
	//     Слэш внутри регулярки надо экранировать (\/).
	//   • parts.slice(1).join('|') — замена может содержать |, сохранится.
	//   • match[2] || 'g' — дефолтные флаги g (все совпадения).
	//   • try/catch — некорректная регулярка → Notice + console.error.
	//
	// PLAIN-РЕЖИМ:
	//   • search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') — экранирует
	//     все regex-спецсимволы.
	//
	// ОГРАНИЧЕНИЕ: в plain-режиме $1 в замене не сработает (нет групп).
	// ─────────────────────────────────────────────────────────────────────
	applyCustomReplacements(text: string): string {
		let res = text;
		const lines = this.settings.customReplacements.split('\n');
		for (const line of lines) {
			const trimmed = line.trim();
			if (!trimmed || trimmed.startsWith('#')) continue;

			if (trimmed.startsWith('/') && trimmed.includes('|')) {
				const parts = trimmed.split('|');
				const regexPart = parts[0];
				const replacePart = parts.slice(1).join('|');

				const match = regexPart.match(/^\/(.*)\/([gimsuy]*)$/);
				if (match) {
					try {
						const regex = new RegExp(match[1], match[2] || 'g');
						res = res.replace(regex, replacePart);
					} catch (e) {
						new Notice(`Rushyfen: Ошибка в регулярном выражении: ${regexPart}`);
						console.error('Rushyfen:', e);
					}
				}
			} else if (trimmed.includes('|')) {
				const [search, replace] = trimmed.split('|');
				if (search) {
					const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
					res = res.replace(regex, replace);
				}
			}
		}
		return res;
	}
}

// ─────────────────────────────────────────────────────────────────────────
// Вкладка настроек плагина.
//
// createToggle получил четвёртый опциональный параметр afterSave —
// колбэк, вызываемый ПОСЛЕ сохранения настройки. Используется для
// тумблера №8: после переключения нужно обновить disabled-состояние
// textarea «Правила замен». Без afterSave пришлось бы либо перерисовывать
// всю вкладку (display()), либо захватывать ссылку в замыкании и
// дублировать логику onChange.
//
// Порядок создания в display() ВАЖЕН:
//   1. Создаём все тумблеры 1–7.
//   2. Создаём тумблер 8 с afterSave → customReplTextArea?.setDisabled().
//      На момент создания ссылка ещё undefined — нормально.
//   3. Создаём format-toggle.
//   4. Создаём textarea — присваиваем customReplTextArea, сразу
//      выставляем disabled по текущей настройке.
// К моменту клика пользователя по тумблеру №8 textarea уже создана,
// customReplTextArea определена, afterSave работает.
// ─────────────────────────────────────────────────────────────────────────
class RushyfenSettingTab extends PluginSettingTab {
	plugin: RushyfenPlugin;

	constructor(app: App, plugin: RushyfenPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();
		containerEl.createEl('h2', { text: 'Настройки Rushyfen' });

		// Захватываем ссылку на textarea, чтобы менять disabled из afterSave
		// тумблера №8. На момент создания тумблера переменная undefined —
		// это нормально: afterSave вызовется только при клике пользователя,
		// а к тому времени display() уже отработает полностью.
		let customReplTextArea: TextAreaComponent | undefined;

		const createToggle = (
			name: string,
			desc: string,
			key: keyof RushyfenSettings,
			afterSave?: (value: boolean) => void
		) => {
			new Setting(containerEl)
				.setName(name)
				.setDesc(desc)
				.addToggle(toggle => toggle
					.setValue(this.plugin.settings[key] as boolean)
					.onChange(async (value) => {
						// Скобки вокруг (this.plugin.settings[key] as boolean)
						// ОБЯЗАТЕЛЬНЫ — без них синтаксическая ошибка.
						(this.plugin.settings[key] as boolean) = value;
						await this.plugin.saveSettings();
						afterSave?.(value);
					}));
		};

		createToggle('1. Мягкие переносы', 'Добавлять мягкие переносы внутри длинных русских слов (используется библиотека Hypher).', 'enableSoftHyphens');
		createToggle('2. Служебные слова', 'Склеивать предлоги и союзы со следующим словом.', 'enableFunctionWords');
		createToggle('3. Адресные части', 'Склеивать адресные части с номером (дом 14, Либихнехта 14).', 'enableAddressParts');
		createToggle('4. Единицы измерения', 'Склеивать число с единицей измерения (15 кг, 25 °C).', 'enableUnits');
		createToggle('5. Числа и слова', 'Склеивать число и следующее слово (5 лет, 2024 год, 5–6 лет).', 'enableNumberWords');
		createToggle('6. Слово с аббревиатурой', 'Склеивать слово с аббревиатурой в скобках (текст (кг) → текст (кг)).', 'enableParentheses');
		createToggle('7. Конвертация кавычек', 'Заменять прямые кавычки на «ёлочки».', 'enableQuotes');

		// №8: при переключении обновляем disabled-состояние textarea.
		createToggle(
			'8. Пользовательские замены',
			'Включить применение пользовательских замен. Если выключено — textarea ниже недоступна для редактирования.',
			'enableCustomReplacements',
			(value) => customReplTextArea?.setDisabled(!value)
		);

		new Setting(containerEl)
			.setName('Формат символов')
			.setDesc('Рекомендуется Unicode: невидимые символы корректно отображаются во всех режимах Obsidian и не ломают поиск по файлу. HTML-сущности (&nbsp;, &shy;) стоит использовать только для экспорта в HTML.')
			.addToggle(toggle => toggle
				.setValue(this.plugin.settings.useUnicodeEntities)
				.setTooltip('Включено = Unicode, выключено = HTML-сущности')
				.onChange(async (value) => {
					this.plugin.settings.useUnicodeEntities = value;
					await this.plugin.saveSettings();
					new Notice(`Rushyfen: теперь используется ${value ? 'Unicode' : 'HTML'} формат`);
				}));

		// Textarea. Сохраняем ссылку для afterSave тумблера №8 и сразу
		// выставляем disabled по текущей настройке — иначе при первом
		// открытии вкладки состояние было бы «включена», хотя тумблер
		// выключен.
		new Setting(containerEl)
			.setName('Правила замен')
			.setDesc('Каждое правило с новой строки. Формат: /регулярное_выражение/флаги|замена или просто текст|замена. Строки с # игнорируются.')
			.addTextArea(text => {
				customReplTextArea = text;
				text.setPlaceholder('/\\b(т\\.е\\.)\\b/gi|то есть\nслово1|слово2')
					.setValue(this.plugin.settings.customReplacements)
					.onChange(async (value) => {
						this.plugin.settings.customReplacements = value;
						await this.plugin.saveSettings();
					});
				text.setDisabled(!this.plugin.settings.enableCustomReplacements);
			});
	}
}
