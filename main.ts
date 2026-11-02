// ─────────────────────────────────────────────────────────────────────────
// Rushyfen — типографика для русского текста в Obsidian.
//
// Ключевые принципы:
//   • Безопасность: protect() маскирует код, math, ссылки, frontmatter,
//     %%комментарии%%, теги — иначе мягкие переносы попали бы внутрь `кода`.
//   • Однородность: внутри пайплайна всё в Unicode (NBSP, SHY). HTML-формат
//     применяется только на границах — toUnicode() / fromUnicode().
//   • Наблюдаемость: каждая трансформация возвращает { text, count }.
//     applyTypography собирает статистику для превью-модалки.
// ─────────────────────────────────────────────────────────────────────────

import { App, Editor, MarkdownView, Modal, Notice, Plugin, PluginSettingTab, Setting, TextAreaComponent } from 'obsidian';
import Hypher from 'hypher';
import russianPatterns from 'hyphenation.ru';

// ─── Внутрипайплайновые символы (не зависят от настроек пользователя) ─────
const NBSP = '\u00A0';
const SHY  = '\u00AD';

// Результат одной трансформации: новый текст + сколько замен сделано.
// Единый тип позволяет собирать статистику в applyTypography без
// дублирования логики подсчёта.
interface TransformResult {
	text: string;
	count: number;
}

interface RushyfenSettings {
	// Переносы
	enableSoftHyphens: boolean;
	minWordLength: number;
	// Пробелы и склейки
	enableFunctionWords: boolean;
	enableParticles: boolean;
	enableAddressParts: boolean;
	enableReferences: boolean;
	enableUnits: boolean;
	enableNumberWords: boolean;
	enableParentheses: boolean;
	// Символы
	enableEllipsis: boolean;
	enableArrows: boolean;
	enableMathSymbols: boolean;
	enableCopyright: boolean;
	// Кавычки и тире
	enableQuotes: boolean;
	enableDialogueDashes: boolean;
	// Дополнительно
	enableCustomReplacements: boolean;
	customReplacements: string;
	useUnicodeEntities: boolean;
	showPreview: boolean;
}

const DEFAULT_SETTINGS: RushyfenSettings = {
	enableSoftHyphens: true,
	minWordLength: 5,
	enableFunctionWords: true,
	enableParticles: true,
	enableAddressParts: true,
	enableReferences: true,
	enableUnits: true,
	enableNumberWords: true,
	enableParentheses: true,
	enableEllipsis: true,
	enableArrows: false,
	enableMathSymbols: false,
	enableCopyright: true,
	enableQuotes: true,
	enableDialogueDashes: false,
	enableCustomReplacements: false,
	customReplacements: '',
	useUnicodeEntities: true,
	// Превью включено по умолчанию: пользователь видит, что происходит,
	// и может отменить. Опытные — отключают в модалке («Больше не показывать»).
	showPreview: true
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
			// Горячие клавиши по умолчанию. Mod = Cmd на macOS, Ctrl на Win/Linux.
			// Если конфликтуют с другими плагинами — переназначаются в Obsidian.
			hotkeys: [{ modifiers: ['Mod', 'Shift'], key: 'T' }],
			editorCallback: (editor: Editor, _view: MarkdownView) => {
				this.applyTypography(editor);
			}
		});

		this.addCommand({
			id: 'remove-all-typography',
			name: 'Убрать все типографские символы',
			hotkeys: [{ modifiers: ['Mod', 'Shift', 'Alt'], key: 'T' }],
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

	// ─── Нормализация формата ────────────────────────────────────────────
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

	// ─── Маскирование защищённых регионов ────────────────────────────────
	// Порядок замен критичен — см. комментарии в предыдущих версиях.
	private protect(text: string): { masked: string; restore: (s: string) => string } {
		const store: string[] = [];
		const put = (m: string) => `\uE000${store.push(m) - 1}\uE001`;
		const masked = text
			.replace(/^---\n[\s\S]*?\n---/, put)
			.replace(/```[\s\S]*?```/g, put)
			.replace(/`[^`\n]+`/g, put)
			.replace(/%%[\s\S]*?%%/g, put)
			.replace(/\[\[[^\]]+\]\]/g, put)
			.replace(/!?\[[^\]]*\]\([^)]*\)/g, put)
			.replace(/\$\$[\s\S]*?\$\$/g, put)
			.replace(/\$[^$\n]+\$/g, put)
			.replace(/#[\p{L}\p{N}_/-]+/gu, put);
		return {
			masked,
			restore: s => s.replace(/\uE000(\d+)\uE001/g, (_, i) => store[+i])
		};
	}

	// ─── Безопасная замена содержимого (undo-стек сохраняется) ───────────
	private replaceEditorContent(editor: Editor, newText: string) {
		const lastLine = editor.lineCount() - 1;
		const lastCh = (editor.getLine(lastLine) ?? '').length;
		editor.replaceRange(
			newText,
			{ line: 0, ch: 0 },
			{ line: lastLine, ch: lastCh }
		);
	}

	// ─── Главный поток ───────────────────────────────────────────────────
	applyTypography(editor: Editor) {
		// Если есть выделение — обрабатываем только его. Иначе — весь файл.
		// Ограничение: если выделение «разрезает» code-блок (выделено только
		// содержимое без ```), protect не увидит полный блок, и мягкие переносы
		// могут попасть в код. Предупреждение — в описании команды.
		const selection = editor.getSelection();
		const isSelection = selection.length > 0;
		const targetText = isSelection ? selection : editor.getValue();
		const cursor = editor.getCursor();

		const { masked, restore } = this.protect(targetText);
		let text = this.toUnicode(masked);

		// Пайплайн: каждая трансформация возвращает { text, count }.
		// Порядок семантически важен (см. комментарии к отдельным методам).
		const stats: { name: string; count: number }[] = [];
		const run = (name: string, result: TransformResult) => {
			if (result.count > 0) stats.push({ name, count: result.count });
			text = result.text;
		};

		if (this.settings.enableEllipsis)         run('Многоточие', this.convertEllipsis(text));
		if (this.settings.enableArrows)           run('Стрелки', this.convertArrows(text));
		if (this.settings.enableMathSymbols)      run('Матем. символы', this.convertMathSymbols(text));
		if (this.settings.enableCopyright)        run('Копирайт', this.convertCopyright(text));
		if (this.settings.enableSoftHyphens)      run('Мягкие переносы', this.addSoftHyphens(text));
		if (this.settings.enableFunctionWords)    run('Служебные слова', this.joinFunctionWords(text));
		if (this.settings.enableParticles)        run('Частицы', this.joinParticles(text));
		if (this.settings.enableAddressParts)     run('Адресные части', this.joinAddressParts(text));
		if (this.settings.enableReferences)       run('Ссылки (№, §, стр.)', this.joinReferences(text));
		if (this.settings.enableUnits)            run('Единицы измерения', this.joinUnits(text));
		if (this.settings.enableNumberWords)      run('Числа и слова', this.joinNumberWords(text));
		if (this.settings.enableParentheses)      run('Скобки', this.joinParentheses(text));
		if (this.settings.enableDialogueDashes)   run('Диалоговые тире', this.convertDialogueDashes(text));
		if (this.settings.enableQuotes)           run('Кавычки', this.convertQuotes(text));
		if (this.settings.enableCustomReplacements) run('Пользовательские замены', this.applyCustomReplacements(text));

		text = this.fromUnicode(text);
		text = restore(text);

		if (text === targetText) {
			new Notice('Rushyfen: Изменений не найдено.');
			return;
		}

		const apply = () => {
			if (isSelection) {
				editor.replaceSelection(text);
			} else {
				this.replaceEditorContent(editor, text);
				try { editor.setCursor(cursor); } catch {}
			}
			new Notice('Rushyfen: Типографика применена успешно!');
		};

		if (!this.settings.showPreview) {
			apply();
			return;
		}

		// Превью-модалка: счётчик + построчный diff + чекбокс «не показывать».
		new PreviewModal(
			this.app,
			targetText,
			text,
			stats,
			isSelection,
			apply,
			async () => {
				this.settings.showPreview = false;
				await this.saveSettings();
			}
		).open();
	}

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

	// ─── Символьные трансформации (новые) ────────────────────────────────

	// ... → … (три и более точки). Две точки не трогаем: «..» — не многоточие.
	convertEllipsis(text: string): TransformResult {
		let count = 0;
		const result = text.replace(/\.{3,}/g, () => { count++; return '…'; });
		return { text: result, count };
	}

	// Стрелки. Порядок важен: длинные раньше коротких,
	// иначе «-->» матчнется как «-» + «->» = «-» + «→».
	convertArrows(text: string): TransformResult {
		let count = 0;
		const inc = (replacement: string) => () => { count++; return replacement; };
		const result = text
			.replace(/<=>/g, inc('⇔'))
			.replace(/<->/g, inc('↔'))
			.replace(/-->/g, inc('⟶'))
			.replace(/=>/g,  inc('⇒'))
			.replace(/->/g,  inc('→'))
			.replace(/<-/g,  inc('←'));
		return { text: result, count };
	}

	// Математические символы. Порядок: «!=» до «!», «<=» до «<» и т.д.
	// «<=» и «>=» не конфликтуют со стрелками (те уже обработаны, если включены).
	convertMathSymbols(text: string): TransformResult {
		let count = 0;
		const inc = (replacement: string) => () => { count++; return replacement; };
		const result = text
			.replace(/!=/g,  inc('≠'))
			.replace(/<=/g,  inc('≤'))
			.replace(/>=/g,  inc('≥'))
			.replace(/\+\-/g, inc('±'));
		return { text: result, count };
	}

	// (c) → ©, (tm) → ™, (r) → ®. Регистронезависимо.
	// Ловит «(C)», «(c)», «(Tm)» и т.д.
	convertCopyright(text: string): TransformResult {
		let count = 0;
		const map: Record<string, string> = { c: '©', tm: '™', r: '®' };
		const result = text.replace(/\((c|tm|r)\)/gi, (_, m: string) => {
			count++;
			return map[m.toLowerCase()];
		});
		return { text: result, count };
	}

	// ─── Переносы ────────────────────────────────────────────────────────
	addSoftHyphens(text: string): TransformResult {
		const minLen = this.settings.minWordLength;
		let count = 0;
		const result = text.replace(/([а-яё\u00AD]+(?:-[а-яё\u00AD]+)*)/gi, (word) => {
			if (word.includes(SHY)) return word;
			const processed = word.split('-').map(part => {
				if (part.length < minLen) return part;
				const hyphenated = this.hypher.hyphenate(part);
				if (hyphenated.length === 1) return part;
				return hyphenated.join(SHY);
			}).join('-');
			if (processed !== word) count++;
			return processed;
		});
		return { text: result, count };
	}

	// ─── Склейки через NBSP ──────────────────────────────────────────────

	joinFunctionWords(text: string): TransformResult {
		const funcWords = 'в|на|под|со|для|от|до|из|к|у|и|а|но|или|же|бы|ли|про|с|о|об|без|через|между|над|перед|при|не|ни';
		const regex = new RegExp(
			`(?<![а-яё])(${funcWords})\\s+(?!(?:${funcWords})(?:\\s|$))(?=[а-яёa-z])`,
			'gi'
		);
		let count = 0;
		const result = text.replace(regex, (_, p1: string) => {
			count++;
			return `${p1}${NBSP}`;
		});
		return { text: result, count };
	}

	// Частицы «бы», «ли», «же» приклеиваются к ПРЕДЫДУЩЕМУ слову:
	//   «если бы» → «если\u00A0бы», «что ли» → «что\u00A0ли», «здесь же» → «здесь\u00A0же».
	//   (?![а-яё]) — чтобы «былина» или «лист» не сработали: там нет пробела.
	//   [ \t]+ (а не \s+) — не склеиваем через перевод строки: если частица
	//   на новой строке, это скорее разрыв абзаца, чем частица.
	joinParticles(text: string): TransformResult {
		let count = 0;
		const result = text.replace(
			/([а-яё])[ \t]+(бы|ли|же)(?![а-яё])/gi,
			(_, p1: string, p2: string) => {
				count++;
				return `${p1}${NBSP}${p2}`;
			}
		);
		return { text: result, count };
	}

	joinAddressParts(text: string): TransformResult {
		let count = 0;
		const keywords = 'дом|корпус|строение|квартира|офис|ул\\.?|улица|проспект\\.?|пр\\.?|переулок\\.?|пер\\.?|бульвар\\.?|б-р\\.?|наб\\.?|набережная|шоссе|пл\\.?|площадь|проезд|тупик|аллея';
		text = text.replace(
			new RegExp(
				`(?<![а-яё])(${keywords})\\s+(\\d+[а-яёА-ЯЁ]?)(?![а-яёА-ЯЁ0-9])`,
				'gi'
			),
			(_, p1: string, p2: string) => {
				count++;
				return `${p1}${NBSP}${p2}`;
			}
		);
		text = text.replace(
			/(?<!^)(?<![.!?;:…]\s)([А-ЯЁ][а-яё]{2,})\s+(\d+[а-яёА-ЯЁ]?)(?![а-яёА-ЯЁ0-9])/g,
			(_, p1: string, p2: string) => {
				count++;
				return `${p1}${NBSP}${p2}`;
			}
		);
		return { text, count };
	}

	// Ссылки на номер/страницу/раздел: № 5, § 3, стр. 10, рис. 2,
	// табл. 4, г. 2024, в. 5.
	//   (?<![а-яё]) — не после буквы (иначе «друг. 5» → «друг\u00A0. 5» — нет,
	//   тут (?<![а-яё]) перед №/§/стр. — если перед «стр.» стоит буква,
	//   это уже часть слова: «подстр. 5» не сработает — правильно).
	//   \d+ — только число (г. Москва не склеится, но и не надо).
	//   Не включает «с.» (село/страница) и «п.» (пункт/посёлок) — слишком
	//   неоднозначны без контекста.
	joinReferences(text: string): TransformResult {
		let count = 0;
		const regex = /(?<![а-яё])(№|§|стр\.|рис\.|табл\.|г\.|в\.)[ \t]+(\d+)/gi;
		const result = text.replace(regex, (_, p1: string, p2: string) => {
			count++;
			return `${p1}${NBSP}${p2}`;
		});
		return { text: result, count };
	}

	joinUnits(text: string): TransformResult {
		const units = 'процентов|кг|мл|мм|см|км\\/ч|м\\/с|байт|Мб|Гб|Тб|Кб|км|руб|г|т|л|м|°[CcСс]|°|%|₽|\\$|€';
		const regex = new RegExp(`(\\d+)\\s*(${units})(?![а-яёa-z])`, 'gi');
		let count = 0;
		const result = text.replace(regex, (_, p1: string, p2: string) => {
			count++;
			return `${p1}${NBSP}${p2}`;
		});
		return { text: result, count };
	}

	joinNumberWords(text: string): TransformResult {
		const words = 'год|года|лет|месяц|месяца|месяцев|неделя|недели|недель|день|дня|дней|час|часа|часов|минута|минуты|минут|секунда|секунды|секунд|раз|раза|процент|процента|процентов|человек|человека|людей|штука|штуки|штук|тысяч|тысячи|миллионов|миллиардов';
		const regex = new RegExp(
			`(\\d+(?:[.,]\\d+)?(?:\\s*[-–—]\\s*\\d+(?:[.,]\\d+)?)?)\\s+(${words})(?![а-яё])`,
			'gi'
		);
		let count = 0;
		const result = text.replace(regex, (_, p1: string, p2: string) => {
			count++;
			return `${p1}${NBSP}${p2}`;
		});
		return { text: result, count };
	}

	joinParentheses(text: string): TransformResult {
		const regex = /([а-яёa-z0-9]+)\s+\(([а-яёa-z0-9]+)\)/gi;
		let count = 0;
		const result = text.replace(regex, (_, p1: string, p2: string) => {
			count++;
			return `${p1}${NBSP}(${p2})`;
		});
		return { text: result, count };
	}

	// ─── Кавычки и тире ──────────────────────────────────────────────────

	// Диалоговое тире в начале строки: «- Привет» → «—\u00A0Привет».
	//   ^- [ \t]+  — строка начинается с дефиса и пробела
	//   ([А-ЯЁA-Z«"]) — за пробелом идёт заглавная (или кавычка)
	// Markdown-список «- купить хлеб» (с маленькой) НЕ трогается.
	// «- Купить хлеб» (список с заглавной) — ошибочно превратится в тире.
	// Компромисс: в диалогах — заглавная, в списках — обычно строчная.
	// Если у вас все списки с заглавной — не включайте эту опцию.
	convertDialogueDashes(text: string): TransformResult {
		let count = 0;
		const result = text.replace(/^-[ \t]+([А-ЯЁA-Z«"])/gm, (_, p1: string) => {
			count++;
			return `—${NBSP}${p1}`;
		});
		return { text: result, count };
	}

	convertQuotes(text: string): TransformResult {
		let count = 0;
		const result = text.replace(
			/(^|[^а-яёa-z0-9"])"([^"\n]+)"(?=[^а-яёa-z0-9"]|$)/gi,
			(_, p1: string, p2: string) => {
				count++;
				return `${p1}«${p2}»`;
			}
		);
		return { text: result, count };
	}

	// ─── Пользовательские замены ─────────────────────────────────────────
	// count = 1, если были изменения (подсчёт по отдельным правилам был бы
	// неоправданно сложным — replace() не отдаёт счётчик).
	applyCustomReplacements(text: string): TransformResult {
		const original = text;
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
						text = text.replace(regex, replacePart);
					} catch (e) {
						new Notice(`Rushyfen: Ошибка в регулярном выражении: ${regexPart}`);
						console.error('Rushyfen:', e);
					}
				}
			} else if (trimmed.includes('|')) {
				const [search, replace] = trimmed.split('|');
				if (search) {
					const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
					text = text.replace(regex, replace);
				}
			}
		}
		return { text, count: text !== original ? 1 : 0 };
	}
}

// ─────────────────────────────────────────────────────────────────────────
// PreviewModal — предпросмотр перед применением.
//
// Показывает:
//   • Заголовок с указанием контекста («вся заметка» / «выделение»).
//   • Таблицу «Правило → количество замен» (stats).
//   • Построчный diff изменённых строк (до MAX_SHOW, потом «…ещё N»).
//     NBSP и SHY отображаются как ␣ и ¬, иначе их не видно.
//   • Кнопки «Применить» / «Отмена».
//   • Чекбокс «Больше не показывать» (записывает showPreview=false
//     через onDisablePreview).
// ─────────────────────────────────────────────────────────────────────────
class PreviewModal extends Modal {
	constructor(
		app: App,
		private original: string,
		private result: string,
		private stats: { name: string; count: number }[],
		private isSelection: boolean,
		private onApply: () => void,
		private onDisablePreview: () => void
	) {
		super(app);
	}

	onOpen() {
		const { contentEl } = this;
		contentEl.empty();

		contentEl.createEl('h2', {
			text: this.isSelection
				? 'Предпросмотр типографики (выделение)'
				: 'Предпросмотр типографики (вся заметка)'
		});

		// Счётчик по правилам
		if (this.stats.length > 0) {
			contentEl.createEl('h3', { text: 'Изменения по правилам' });
			const ul = contentEl.createEl('ul');
			for (const { name, count } of this.stats) {
				ul.createEl('li', { text: `${name}: ${count}` });
			}
		}

		// Diff: построчно
		const origLines = this.original.split('\n');
		const newLines = this.result.split('\n');
		const maxLines = Math.max(origLines.length, newLines.length);
		const changes: { no: number; before: string; after: string }[] = [];
		for (let i = 0; i < maxLines; i++) {
			const b = origLines[i] ?? '';
			const a = newLines[i] ?? '';
			if (b !== a) changes.push({ no: i + 1, before: b, after: a });
		}

		if (changes.length > 0) {
			contentEl.createEl('h3', { text: 'Изменённые строки' });
			const MAX_SHOW = 20;
			for (const change of changes.slice(0, MAX_SHOW)) {
				const row = contentEl.createEl('div', { cls: 'rushyfen-diff-row' });
				row.createEl('div', { text: `Строка ${change.no}:`, cls: 'rushyfen-diff-line-no' });
				const before = row.createEl('div', { text: `− ${this.escapeVisible(change.before)}` });
				before.style.color = 'var(--text-error)';
				const after = row.createEl('div', { text: `+ ${this.escapeVisible(change.after)}` });
				after.style.color = 'var(--text-success)';
			}
			if (changes.length > MAX_SHOW) {
				contentEl.createEl('div', {
					text: `…и ещё ${changes.length - MAX_SHOW} изменённых строк`,
					cls: 'rushyfen-diff-more'
				});
			}
			contentEl.createEl('p', {
				text: '␣ = неразрывный пробел (NBSP), ¬ = мягкий перенос (SHY)',
				cls: 'rushyfen-diff-legend'
			});
		}

		// Кнопки
		const btnRow = contentEl.createEl('div', { cls: 'rushyfen-buttons' });
		btnRow.style.display = 'flex';
		btnRow.style.gap = '8px';
		btnRow.style.justifyContent = 'flex-end';
		btnRow.style.marginTop = '16px';

		const applyBtn = btnRow.createEl('button', { text: 'Применить', cls: 'mod-cta' });
		applyBtn.addEventListener('click', () => {
			this.onApply();
			this.close();
		});

		const cancelBtn = btnRow.createEl('button', { text: 'Отмена' });
		cancelBtn.addEventListener('click', () => this.close());

		// Чекбокс «Больше не показывать»
		const disableRow = contentEl.createEl('div', { cls: 'rushyfen-disable-preview' });
		disableRow.style.marginTop = '12px';
		const checkboxId = `rushyfen-disable-preview-${Date.now()}`;
		const checkbox = disableRow.createEl('input', { type: 'checkbox' });
		checkbox.id = checkboxId;
		checkbox.addEventListener('change', () => {
			if (checkbox.checked) this.onDisablePreview();
		});
		disableRow.createEl('label', { text: ' Больше не показывать', attr: { for: checkboxId } });
	}

	onClose() {
		this.contentEl.empty();
	}

	// Визуализация невидимых символов в diff.
	private escapeVisible(text: string): string {
		return text
			.replace(/\u00A0/g, '␣')
			.replace(/\u00AD/g, '¬');
	}
}

// ─────────────────────────────────────────────────────────────────────────
// Вкладка настроек. 15 тумблеров + слайдер + 3 специальных контрола
// сгруппированы в 5 разделов (<h3>).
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

		let customReplTextArea: TextAreaComponent | undefined;

		const addGroup = (title: string) => containerEl.createEl('h3', { text: title });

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
						(this.plugin.settings[key] as boolean) = value;
						await this.plugin.saveSettings();
						afterSave?.(value);
					}));
		};

		// ─── Переносы ───────────────────────────────────────────────────
		addGroup('Переносы');
		createToggle(
			'Мягкие переносы',
			'Добавлять мягкие переносы (U+00AD) внутри длинных русских слов. Используется библиотека Hypher.',
			'enableSoftHyphens'
		);
		new Setting(containerEl)
			.setName('Минимальная длина слова для переноса')
			.setDesc('Слова короче этого значения не разбиваются. Стандарт для русского — 5 (минимум 2 буквы слева + 3 справа или наоборот).')
			.addSlider(slider => slider
				.setLimits(3, 8, 1)
				.setValue(this.plugin.settings.minWordLength)
				.setDynamicTooltip()
				.onChange(async (value) => {
					this.plugin.settings.minWordLength = value;
					await this.plugin.saveSettings();
				}));

		// ─── Пробелы и склейки ──────────────────────────────────────────
		addGroup('Пробелы и склейки');
		createToggle('Служебные слова', 'Склеивать предлоги и союзы со следующим словом.', 'enableFunctionWords');
		createToggle('Частицы', 'Склеивать частицы «бы», «ли», «же» с предыдущим словом (если бы, что ли, здесь же).', 'enableParticles');
		createToggle('Адресные части', 'Склеивать адресные части с номером (дом 14, Либихнехта 14).', 'enableAddressParts');
		createToggle('Ссылки (№, §, стр.)', 'Склеивать сокращения с номером: № 5, § 3, стр. 10, рис. 2, табл. 4, г. 2024, в. 5.', 'enableReferences');
		createToggle('Единицы измерения', 'Склеивать число с единицей измерения (15 кг, 25 °C, 25 °С с кириллической С).', 'enableUnits');
		createToggle('Числа и слова', 'Склеивать число со словом (5 лет, 2024 год, 5–6 лет).', 'enableNumberWords');
		createToggle('Слово с аббревиатурой', 'Склеивать слово с аббревиатурой в скобках: текст (кг).', 'enableParentheses');

		// ─── Символы ────────────────────────────────────────────────────
		addGroup('Символы');
		createToggle('Многоточие', 'Заменять «...» на «…» (U+2026).', 'enableEllipsis');
		createToggle('Стрелки', 'Заменять ASCII-стрелки: -> → →, => → ⇒, <- → ←, --> → ⟶, <-> → ↔, <=> → ⇔.', 'enableArrows');
		createToggle('Математические символы', 'Заменять != → ≠, <= → ≤, >= → ≥, +- → ±.', 'enableMathSymbols');
		createToggle('Копирайт', 'Заменять (c) → ©, (tm) → ™, (r) → ®.', 'enableCopyright');

		// ─── Кавычки и тире ─────────────────────────────────────────────
		addGroup('Кавычки и тире');
		createToggle('Конвертация кавычек', 'Заменять прямые кавычки на «ёлочки».', 'enableQuotes');
		createToggle(
			'Диалоговые тире',
			'Заменять «- » на «— » в начале строки, если дальше идёт заглавная буква или кавычка. Markdown-список со строчной не трогается; список с заглавной ошибочно превратится в тире.',
			'enableDialogueDashes'
		);

		// ─── Дополнительно ──────────────────────────────────────────────
		addGroup('Дополнительно');
		createToggle(
			'Пользовательские замены',
			'Включить применение пользовательских замен. Если выключено — textarea ниже недоступна.',
			'enableCustomReplacements',
			(value) => customReplTextArea?.setDisabled(!value)
		);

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

		new Setting(containerEl)
			.setName('Формат символов')
			.setDesc('Рекомендуется Unicode: невидимые символы корректно отображаются во всех режимах Obsidian и не ломают поиск по файлу. HTML-сущности (&nbsp;, &shy;) — только для экспорта в HTML.')
			.addToggle(toggle => toggle
				.setValue(this.plugin.settings.useUnicodeEntities)
				.setTooltip('Включено = Unicode, выключено = HTML-сущности')
				.onChange(async (value) => {
					this.plugin.settings.useUnicodeEntities = value;
					await this.plugin.saveSettings();
					new Notice(`Rushyfen: теперь используется ${value ? 'Unicode' : 'HTML'} формат`);
				}));

		new Setting(containerEl)
			.setName('Показывать превью')
			.setDesc('Перед применением показывать модалку со счётчиком замен и diff. Рекомендуется для первого запуска — потом можно отключить.')
			.addToggle(toggle => toggle
				.setValue(this.plugin.settings.showPreview)
				.onChange(async (value) => {
					this.plugin.settings.showPreview = value;
					await this.plugin.saveSettings();
				}));
	}
}
