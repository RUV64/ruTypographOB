import { App, Editor, MarkdownView, Notice, Plugin, PluginSettingTab, Setting } from 'obsidian';
import Hypher from 'hypher';
// @ts-ignore - hyphenation.ru не имеет типов TypeScript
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
	useUnicodeEntities: false
};

export default class RushyfenPlugin extends Plugin {
	settings: RushyfenSettings;
	hypher: Hypher;

	async onload() {
		await this.loadSettings();
		
		this.hypher = new Hypher(russianPatterns);

		// Команда применения типографики
		this.addCommand({
			id: 'apply-typography',
			name: 'Применить типографику к заметке',
			editorCallback: (editor: Editor, view: MarkdownView) => {
				this.applyTypography(editor);
			}
		});

		// Новая команда: убрать все
		this.addCommand({
			id: 'remove-all-typography',
			name: 'Убрать все типографские символы',
			editorCallback: (editor: Editor, view: MarkdownView) => {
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

	applyTypography(editor: Editor) {
		let text = editor.getValue();
		const originalText = text;

		if (this.settings.enableSoftHyphens) {
			text = this.addSoftHyphens(text);
		}

		if (this.settings.enableFunctionWords) {
			text = this.joinFunctionWords(text);
		}

		if (this.settings.enableAddressParts) {
			text = this.joinAddressParts(text);
		}

		if (this.settings.enableUnits) {
			text = this.joinUnits(text);
		}

		if (this.settings.enableNumberWords) {
			text = this.joinNumberWords(text);
		}

		if (this.settings.enableParentheses) {
			text = this.joinParentheses(text);
		}

		if (this.settings.enableQuotes) {
			text = this.convertQuotes(text);
		}

		if (this.settings.enableCustomReplacements) {
			text = this.applyCustomReplacements(text);
		}

		if (text !== originalText) {
			editor.setValue(text);
			new Notice('Rushyfen: Типографика применена успешно!');
		} else {
			new Notice('Rushyfen: Изменений не найдено.');
		}
	}

	// Новая функция: удаление всех типографских символов
	removeAllTypography(editor: Editor) {
		let text = editor.getValue();
		const originalText = text;

		// Удаляем HTML-сущности
		text = text.replace(/&nbsp;/gi, ' ');
		text = text.replace(/&shy;/gi, '');

		// Удаляем Unicode-символы
		text = text.replace(/\u00A0/g, ' '); // неразрывный пробел -> обычный пробел
		text = text.replace(/\u00AD/g, '');  // мягкий перенос -> удаляем

		if (text !== originalText) {
			editor.setValue(text);
			new Notice('Rushyfen: Все типографские символы удалены!');
		} else {
			new Notice('Rushyfen: Типографских символов не найдено.');
		}
	}

	addSoftHyphens(text: string): string {
		const softHyphen = this.shy;
		
		return text.replace(/([а-яё]+[а-яё-]*)/gi, (word) => {
			if (word.includes(softHyphen) || word.includes('&shy;') || word.includes('\u00AD')) {
				return word;
			}
			
			const hyphenated = this.hypher.hyphenate(word);
			
			if (hyphenated.length === 1) {
				return word;
			}
			
			return hyphenated.join(softHyphen);
		});
	}

	joinFunctionWords(text: string): string {
		const nbsp = this.nbsp;
		const funcWords = 'в|на|под|со|для|от|до|из|к|у|и|а|но|или|же|бы|ли|про|с|о|об|без|через|между|над|перед|при';
		const regex = new RegExp(`\\b(${funcWords})\\s+([а-яёa-z]+)`, 'gi');
		return text.replace(regex, `$1${nbsp}$2`);
	}

	joinAddressParts(text: string): string {
		const nbsp = this.nbsp;
		const regex = /(?:\b|^)(дом|корпус|строение|квартира|офис|ул\.?|улица|проспект\.?|пр\.?|переулок\.?|пер\.?|бульвар\.?|б-р\.?|наб\.?|набережная|шоссе|пл\.?|площадь|проезд|тупик|аллея|[А-ЯЁ][а-яё]{3,})\s+(\d+[а-яёА-ЯЁ]?)\b/gi;
		return text.replace(regex, `$1${nbsp}$2`);
	}

	joinUnits(text: string): string {
		const nbsp = this.nbsp;
		const units = 'кг|г|т|мл|л|мм|см|м|км|м\\/с|км\\/ч|°C|°|процентов|%|руб|₽|\\$|€|байт|Кб|Мб|Гб|Тб';
		const regex = new RegExp(`\\b(\\d+)\\s*(${units})\\b`, 'gi');
		return text.replace(regex, `$1${nbsp}$2`);
	}

	joinNumberWords(text: string): string {
		const nbsp = this.nbsp;
		const words = 'год|года|лет|месяц|месяца|месяцев|неделя|недели|недель|день|дня|дней|час|часа|часов|минута|минуты|минут|секунда|секунды|секунд|раз|раза|процент|процента|процентов|человек|человека|людей|штука|штуки|штук|тысяч|тысячи|миллионов|миллиардов';
		const regex = new RegExp(`\\b(\\d+)\\s+(${words})\b`, 'gi');
		return text.replace(regex, `$1${nbsp}$2`);
	}

	joinParentheses(text: string): string {
		const nbsp = this.nbsp;
		const regex = /([а-яёa-z0-9]+)\s+\(([а-яёa-z0-9]+)\)/gi;
		return text.replace(regex, `$1${nbsp}($2)`);
	}

	convertQuotes(text: string): string {
		let res = text.replace(/(^|\s)"([^"]+)"(\s|$)/g, '$1«$2»$3');
		res = res.replace(/(^|\s)"([^"]+)"(\s|$)/g, '$1«$2»$3');
		return res;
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
						console.error('Rushyfen: Ошибка в регулярном выражении:', regexPart);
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
		createToggle('3. Адресные части', 'Склеивать адресные части с номером (дом 14, Либкнехта 14).', 'enableAddressParts');
		createToggle('4. Единицы измерения', 'Склеивать число с единицей измерения (15 кг, 25 °C).', 'enableUnits');
		createToggle('5. Числа и слова', 'Склеивать число и следующее слово (5 лет, 2024 год).', 'enableNumberWords');
		createToggle('6. Слово с аббревиатурой', 'Склеивать слово с аббревиатурой в скобках (текст (кг) -> текст (кг)).', 'enableParentheses');
		createToggle('7. Конвертация кавычек', 'Заменять прямые кавычки на «елочки».', 'enableQuotes');
		createToggle('8. Пользовательские замены', 'Включить применение пользовательских замен.', 'enableCustomReplacements');

		// Обновленное описание настройки
		new Setting(containerEl)
			.setName('Формат символов')
			.setDesc('Выберите, как вставлять неразрывные пробелы и мягкие переносы: как HTML-сущности (&nbsp;, &shy;) - по умолчанию, или как Unicode-символы (невидимые в тексте) - флажок вкл.')
			.addToggle(toggle => toggle
				.setValue(this.plugin.settings.useUnicodeEntities)
				.setTooltip('Включено = Unicode символы, Выключено = HTML сущности')
				.onChange(async (value) => {
					this.plugin.settings.useUnicodeEntities = value;
					await this.plugin.saveSettings();
					new Notice(`Rushyfen: Теперь используется ${value ? 'Unicode' : 'HTML'} формат`);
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
