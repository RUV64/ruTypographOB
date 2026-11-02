import { App, Editor, MarkdownView, Notice, Plugin, PluginSettingTab, Setting } from 'obsidian';
import Hypher from 'hypher';
// @ts-ignore - hyphenation.ru не имеет собственных типов TypeScript
import russianPatterns from 'hyphenation.ru';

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
	useUnicodeEntities: true      // ← п.5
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

	get nbsp(): string {
		return this.settings.useUnicodeEntities ? '\u00A0' : '&nbsp;';
	}

	get shy(): string {
		return this.settings.useUnicodeEntities ? '\u00AD' : '&shy;';
	}

	// ───────────────────────────────────────────────────────────
	// п.3: маскирование защищённых регионов
	// ───────────────────────────────────────────────────────────
	private protect(text: string): { masked: string; restore: (s: string) => string } {
		const store: string[] = [];
		const put = (m: string) => `\uE000${store.push(m) - 1}\uE001`;
		const masked = text
			.replace(/^---\n[\s\S]*?\n---/, put)            // YAML frontmatter
			.replace(/```[\s\S]*?```/g, put)                // fenced code
			.replace(/`[^`\n]+`/g, put)                     // inline code
			.replace(/\[\[[^\]]+\]\]/g, put)                // wiki-links
			.replace(/!?\[[^\]]*\]\([^)]*\)/g, put)         // markdown links / images
			.replace(/\$\$[\s\S]*?\$\$/g, put)              // block math
			.replace(/\$[^$\n]+\$/g, put);                  // inline math
		return {
			masked,
			restore: s => s.replace(/\uE000(\d+)\uE001/g, (_, i) => store[+i])
		};
	}

	applyTypography(editor: Editor) {
		const originalText = editor.getValue();
		const cursor = editor.getCursor();                     // п.4

		const { masked, restore } = this.protect(originalText); // п.3
		let text = masked;

		if (this.settings.enableSoftHyphens)      text = this.addSoftHyphens(text);
		if (this.settings.enableFunctionWords)    text = this.joinFunctionWords(text);
		if (this.settings.enableAddressParts)     text = this.joinAddressParts(text);
		if (this.settings.enableUnits)            text = this.joinUnits(text);
		if (this.settings.enableNumberWords)      text = this.joinNumberWords(text);
		if (this.settings.enableParentheses)      text = this.joinParentheses(text);
		if (this.settings.enableQuotes)           text = this.convertQuotes(text);
		if (this.settings.enableCustomReplacements) text = this.applyCustomReplacements(text);

		text = restore(text);

		if (text !== originalText) {
			editor.setValue(text);
			try { editor.setCursor(cursor); } catch { /* позиция могла выйти за границы — не критично */ }
			new Notice('Rushyfen: Типографика применена успешно!');
		} else {
			new Notice('Rushyfen: Изменений не найдено.');
		}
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
			editor.setValue(text);
			try { editor.setCursor(cursor); } catch {}
			new Notice('Rushyfen: Все типографские символы удалены!');
		} else {
			new Notice('Rushyfen: Типографских символов не найдено.');
		}
	}

	addSoftHyphens(text: string): string {
		const softHyphen = this.shy;

		return text.replace(/([а-яё\u00AD]+(?:-[а-яё\u00AD]+)*)/gi, (word) => {
			if (word.includes('\u00AD')) return word;

			// Обрабатываем каждую часть составного слова отдельно
			return word.split('-').map(part => {
				if (part.length < 5) return part;
				const hyphenated = this.hypher.hyphenate(part);
				if (hyphenated.length === 1) return part;
				return hyphenated.join(softHyphen);
			}).join('-');
		});
	}

	// п.2: заменяем \b на lookbehind/lookahead
	// Дополнительно: не склеиваем, если следующее слово само служебное
	joinFunctionWords(text: string): string {
		const nbsp = this.nbsp;
		const funcWords = 'в|на|под|со|для|от|до|из|к|у|и|а|но|или|же|бы|ли|про|с|о|об|без|через|между|над|перед|при|не|ни';
		const regex = new RegExp(
			`(?<![а-яё])(${funcWords})\\s+(?!(?:${funcWords})(?:\\s|$))(?=[а-яёa-z])`,
			'gi'
		);
		return text.replace(regex, `$1${nbsp}`);
	}

	joinAddressParts(text: string): string {
		const nbsp = this.nbsp;
		const regex = /(?<![а-яёА-ЯЁ])(дом|корпус|строение|квартира|офис|ул\.?|улица|проспект\.?|пр\.?|переулок\.?|пер\.?|бульвар\.?|б-р\.?|наб\.?|набережная|шоссе|пл\.?|площадь|проезд|тупик|аллея|[А-ЯЁ][а-яё]{2,})\s+(\d+[а-яёА-ЯЁ]?)(?![а-яёА-ЯЁ0-9])/gi;
		return text.replace(regex, `$1${nbsp}$2`);
	}

	joinUnits(text: string): string {
		const nbsp = this.nbsp;
		// Порядок важен: длинные единицы должны идти раньше коротких
		const units = 'процентов|кг|мл|мм|см|км\\/ч|м\\/с|байт|Мб|Гб|Тб|Кб|км|руб|г|т|л|м|°C|°|%|₽|\\$|€';
		const regex = new RegExp(`(\\d+)\\s*(${units})(?![а-яёa-z])`, 'gi');
		return text.replace(regex, `$1${nbsp}$2`);
	}

	joinNumberWords(text: string): string {
		const nbsp = this.nbsp;
		const words = 'год|года|лет|месяц|месяца|месяцев|неделя|недели|недель|день|дня|дней|час|часа|часов|минута|минуты|минут|секунда|секунды|секунд|раз|раза|процент|процента|процентов|человек|человека|людей|штука|штуки|штук|тысяч|тысячи|миллионов|миллиардов';
		const regex = new RegExp(`(\\d+(?:[.,]\\d+)?)\\s+(${words})(?![а-яё])`, 'gi');
		return text.replace(regex, `$1${nbsp}$2`);
	}

	joinParentheses(text: string): string {
		const nbsp = this.nbsp;
		const regex = /([а-яёa-z0-9]+)\s+\(([а-яёa-z0-9]+)\)/gi;
		return text.replace(regex, `$1${nbsp}($2)`);
	}

	// п.6: кавычки работают перед знаками препинания и внутри скобок
	convertQuotes(text: string): string {
		return text.replace(
			/(^|[^а-яёa-z0-9"])"([^"\n]+)"(?=[^а-яёa-z0-9"]|$)/gi,
			'$1«$2»'
		);
	}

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

		const createToggle = (name: string, desc: string, key: keyof RushyfenSettings) => {
			new Setting(containerEl)
				.setName(name)
				.setDesc(desc)
				.addToggle(toggle => toggle
					.setValue(this.plugin.settings[key] as boolean)
					.onChange(async (value) => {
						(this.plugin.settings[key] as boolean) = value;
						await this.plugin.saveSettings();
					}));
		};

		createToggle('1. Мягкие переносы', 'Добавлять мягкие переносы внутри длинных русских слов (используется библиотека Hypher).', 'enableSoftHyphens');
		createToggle('2. Служебные слова', 'Склеивать предлоги и союзы со следующим словом.', 'enableFunctionWords');
		createToggle('3. Адресные части', 'Склеивать адресные части с номером (дом 14, Либихнехта 14).', 'enableAddressParts');
		createToggle('4. Единицы измерения', 'Склеивать число с единицей измерения (15 кг, 25 °C).', 'enableUnits');
		createToggle('5. Числа и слова', 'Склеивать число и следующее слово (5 лет, 2024 год).', 'enableNumberWords');
		createToggle('6. Слово с аббревиатурой', 'Склеивать слово с аббревиатурой в скобках (текст (кг) → текст (кг)).', 'enableParentheses');
		createToggle('7. Конвертация кавычек', 'Заменять прямые кавычки на «ёлочки».', 'enableQuotes');
		createToggle('8. Пользовательские замены', 'Включить применение пользовательских замен.', 'enableCustomReplacements');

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

		new Setting(containerEl)
			.setName('Правила замен')
			.setDesc('Каждое правило с новой строки. Формат: /регулярное_выражение/флаги|замена или просто текст|замена. Строки с # игнорируются.')
			.addTextArea(text => text
				.setPlaceholder('/\\b(т\\.е\\.)\\b/gi|то есть\nслово1|слово2')
				.setValue(this.plugin.settings.customReplacements)
				.onChange(async (value) => {
					this.plugin.settings.customReplacements = value;
					await this.plugin.saveSettings();
				}));
	}
}
