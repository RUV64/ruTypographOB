import { App, Notice, PluginSettingTab, Setting, TextAreaComponent } from 'obsidian';
import type RushyfenPlugin from '../main';
import type { RushyfenSettings } from './types';

const formatDescription = (unicode: boolean): string =>
	unicode
		? 'Сейчас: Unicode (\\u00A0, \\u00AD). Рекомендуется — невидимые символы корректно отображаются во всех режимах Obsidian и не ломают поиск по файлу.'
		: 'Сейчас: HTML (&nbsp;, &shy;). Используйте только для экспорта в HTML — в обычных заметках ломает поиск по файлу и не декодируется в live preview.';

export class RushyfenSettingTab extends PluginSettingTab {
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
		createToggle('Лишние пробелы', 'Удалять двойные пробелы, пробелы перед знаками препинания и после открывающих скобок/кавычек. Не трогает NBSP и отступы в начале строк.', 'enableSpaceCleanup');

		// ─── Символы ────────────────────────────────────────────────────
		addGroup('Символы');
		createToggle('Многоточие', 'Заменять «...» на «…» (U+2026).', 'enableEllipsis');
		createToggle('Повторяющаяся пунктуация', 'Схлопывать !!! → !, ??? → ?, !? → ?! (стандарт русской типографики).', 'enablePunctuation');
		createToggle('Стрелки', 'Заменять ASCII-стрелки: -> → →, => → ⇒, <- → ←, --> → ⟶, <-> → ↔, <=> → ⇔.', 'enableArrows');
		createToggle('Математические символы', 'Заменять != → ≠, <= → ≤, >= → ≥, +- → ±.', 'enableMathSymbols');
		createToggle('Копирайт', 'Заменять (c) → ©, (tm) → ™, (r) → ®.', 'enableCopyright');

		// ─── Числа и валюта ────────────────────────────────────────────
		addGroup('Числа и валюта');
		createToggle(
			'Форматирование чисел',
			'Разбивать длинные числа по разрядам: 2345123 → 2 345 123. Заменять десятичную точку на запятую: 3.14 → 3,14. Не трогает годы (1900–2100 без маркера), даты и IP-адреса.',
			'enableNumberFormatting'
		);
		createToggle(
			'Валюта',
			'Заменять текстовые обозначения валют на символы и ставить их после числа через NBSP: 100 руб. → 100 ₽, 50 USD → 50 $, 25 EUR → 25 €. Переставляет уже стоящий символ: $100 → 100 $.',
			'enableCurrency'
		);
		createToggle(
			'Порядковые числительные',
			'Исправлять окончания порядковых числительных: 25-ый → 25-й, 10-ой → 10-й, 3-ая → 3-я, 10-ого → 10-го, 5-ому → 5-му.',
			'enableOrdinals'
		);
		createToggle(
			'ISO-даты',
			'Переводить даты из формата ISO в русский: 2023-10-25 → 25.10.2023.',
			'enableIsoDates'
		);

		// ─── Кавычки и тире ─────────────────────────────────────────────
		addGroup('Кавычки и тире');
		createToggle(
			'Конвертация кавычек',
			'Заменять прямые кавычки на «ёлочки» с поддержкой вложенности: "привет" → «привет», "он сказал "привет"" → «он сказал „привет“». Уже готовые «ёлочки» и „лапки“ не трогаются.',
			'enableQuotes'
		);
		createToggle(
			'Диалоговые тире',
			'Заменять «- » на «— » в начале строки, если дальше идёт заглавная буква или кавычка. Markdown-список со строчной не трогается; список с заглавной ошибочно превратится в тире.',
			'enableDialogueDashes'
		);
		createToggle(
			'Расширенные тире и дефисы',
			'Десятилетия: 80-90-е → 80—90-е. Частицы и предлоги: кое кто → кое-кто, кто либо → кто-либо, всё таки → всё-таки, из за → из-за.',
			'enableExtendedDashes'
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

		const formatSetting = new Setting(containerEl)
			.setName('Формат символов')
			.setDesc(formatDescription(this.plugin.settings.useUnicodeEntities));

		formatSetting.addToggle(toggle => toggle
			.setValue(this.plugin.settings.useUnicodeEntities)
			.onChange(async (value) => {
				this.plugin.settings.useUnicodeEntities = value;
				await this.plugin.saveSettings();
				formatSetting.setDesc(formatDescription(value));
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
