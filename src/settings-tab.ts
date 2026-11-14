import { App, Notice, PluginSettingTab, Setting, TextAreaComponent } from 'obsidian';
import type RuTypographOBPlugin from '../main';
import type { RushyfenSettings } from './types';
import { DEFAULT_SETTINGS } from './defaults';

const formatDescription = (unicode: boolean): string =>
	unicode
		? 'Сейчас: Unicode (\\u00A0, \\u00AD).'
		: 'Сейчас: HTML (&nbsp;, &shy;).';

const expandedGroups = new Set<string>();

function createCollapsibleGroup(parent: HTMLElement, title: string): HTMLElement {
	const header = parent.createEl('h3', { cls: 'rutypograph-group-header' });
	header.style.cssText = 'cursor:pointer;user-select:none;display:flex;align-items:center;gap:6px';
	const arrow = header.createSpan({ text: expandedGroups.has(title) ? '▾' : '▸' });
	arrow.style.cssText = 'display:inline-block;width:1em;font-size:0.85em;opacity:0.7';
	header.createSpan({ text: title });
	const body = parent.createEl('div');
	body.style.cssText = `display:${expandedGroups.has(title) ? 'block' : 'none'};margin-left:18px;margin-bottom:8px`;
	header.addEventListener('click', () => {
		const isOpen = expandedGroups.has(title);
		if (isOpen) { expandedGroups.delete(title); body.style.display = 'none'; arrow.textContent = '▸'; }
		else { expandedGroups.add(title); body.style.display = 'block'; arrow.textContent = '▾'; }
	});
	return body;
}

function getPresetValues(name: string): Partial<RushyfenSettings> {
	const allKeys = (Object.keys(DEFAULT_SETTINGS) as (keyof RushyfenSettings)[])
		.filter(k => k.startsWith('enable'))
		.filter(k => k !== 'enableLiveMode' && k !== 'enableCustomReplacements' && k !== 'enablePasteTypograph');
	const setAll = (v: boolean): Partial<RushyfenSettings> =>
		Object.fromEntries(allKeys.map(k => [k, v])) as Partial<RushyfenSettings>;

	switch (name) {
		case 'hyphens-only':
			return { ...setAll(false), enableSoftHyphens: true };
		case 'strict':
			return { ...setAll(true), enableCommaBeforeConj: false, enableYo: false };
		case 'soft':
			return {
				...setAll(false),
				enableSoftHyphens: true, enableFunctionWords: true, enableParticles: true,
				enableUnits: true, enableEllipsis: true, enableQuotes: true,
				enableCopyright: true, enableFractions: true, enableApostrophe: true,
				enableIsoDates: true
			};
		case 'publishing':
			return {
				...setAll(true),
				enableSoftHyphens: false, enableDialogueDashes: false,
				enableYo: false, enableCommaBeforeConj: false, enableWordRepeats: false
			};
		default:
			return {};
	}
}

export class RushyfenSettingTab extends PluginSettingTab {
	plugin: RuTypographOBPlugin;

	constructor(app: App, plugin: RuTypographOBPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();
		containerEl.createEl('h2', { text: 'Настройки ruTypographOB' });

		let customReplTextArea: TextAreaComponent | undefined;
		let yoStatusContainer: HTMLElement | null = null;

		const renderYoStatus = (): void => {
			if (!yoStatusContainer) return;
			yoStatusContainer.empty();
			const s = this.plugin.yoStatus;
			const text = s.error
				? `⚠ Словарь не загружен: ${s.error} (${s.path})`
				: `✔ Загружено ${s.count} слов из ${s.path}`;
			yoStatusContainer.createEl('div', { text, cls: 'setting-item-description' });
		};

		const createToggle = (
			parent: HTMLElement, name: string, desc: string,
			key: keyof RushyfenSettings,
			afterSave?: (value: boolean) => void
		) => {
			new Setting(parent)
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

		// ─── Пресеты ────────────────────────────────────────────────────
		{
			const presetRow = containerEl.createEl('div');
			presetRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px';
			const presets: [string, string, string][] = [
				['strict', 'Строгая', 'Все правила (кроме рискованных и ёфикатора)'],
				['soft', 'Мягкая', 'Только безопасные правила'],
				['publishing', 'Издательская', 'Типограф.ru-стиль, без переносов'],
				['hyphens-only', 'Только переносы', 'Только мягкие переносы']
			];
			for (const [id, label, desc] of presets) {
				const btn = presetRow.createEl('button', { text: label });
				btn.setAttribute('title', desc);
				btn.addEventListener('click', async () => {
					const preset = getPresetValues(id);
					Object.assign(this.plugin.settings, preset);
					await this.plugin.saveSettings();
					new Notice(`ruTypographOB: применён пресет «${label}»`);
					this.display();
				});
			}
		}

		// ─── Переносы ───────────────────────────────────────────────────
		{
			const g = createCollapsibleGroup(containerEl, 'Переносы');
			createToggle(g, 'Мягкие переносы',
				'Добавлять мягкие переносы (U+00AD) внутри длинных русских слов.',
				'enableSoftHyphens');
			new Setting(g)
				.setName('Минимальная длина слова для переноса')
				.setDesc('Слова короче этого значения не разбиваются.')
				.addSlider(slider => slider
					.setLimits(3, 8, 1)
					.setValue(this.plugin.settings.minWordLength)
					.setDynamicTooltip()
					.onChange(async (value) => {
						this.plugin.settings.minWordLength = value;
						await this.plugin.saveSettings();
					}));
		}

		// ─── Пробелы и склейки ──────────────────────────────────────────
		{
			const g = createCollapsibleGroup(containerEl, 'Пробелы и склейки');
			createToggle(g, 'Служебные слова', 'Склеивать предлоги, союзы и короткие (1–2 символа) слова со следующим словом.', 'enableFunctionWords');
            createToggle(
	            g,
	            'Короткие слова (1–2 буквы)',
	            'Склеивать короткие слова со следующим: «он был» → «он был». ' +
	            'Нестандартное поведение (обычно в типографике склеивают только предлоги/союзы/частицы). ' +
	            'Включайте, если нужна вёрстка без висячих коротких слов.',
	            'enableShortWordsJoin'
            );
			createToggle(g, 'Частицы', 'Склеивать «бы», «ли», «же» с предыдущим словом.', 'enableParticles');
			createToggle(g, 'Адресные части', 'Склеивать адресные части с номером.', 'enableAddressParts');
			createToggle(g, 'Ссылки (№, §, стр.)', 'Склеивать сокращения с номером.', 'enableReferences');
			createToggle(g, 'Единицы измерения', 'Склеивать число с единицей (15 кг, 25 °C).', 'enableUnits');
			createToggle(g, 'Числа и слова', 'Склеивать число со словом (5 лет, 5 мая).', 'enableNumberWords');
			createToggle(g, 'Слово с аббревиатурой', 'Склеивать слово с аббревиатурой в скобках.', 'enableParentheses');
			createToggle(g, 'NBSP после числа', 'Общее правило: 5 грамм → 5 грамм (NBSP между числом и любым словом).', 'enableNumberAnyWord');
			createToggle(g, 'Расширенные NBSP', 'Инициалы, §, P.S., т. д., вв., гг., ООО, руб./коп.', 'enableExtendedNbsp');
			createToggle(g, 'NBSP в конце фразы', 'Не отрывать последнее короткое слово/число: «за 5.», «и вот.».', 'enableSentenceEndNbsp');
			createToggle(g, 'Лишние пробелы', 'Удалять двойные пробелы, пробелы перед пунктуацией.', 'enableSpaceCleanup');
		}

		// ─── Символы ────────────────────────────────────────────────────
		{
			const g = createCollapsibleGroup(containerEl, 'Символы');
			createToggle(g, 'Многоточие', '«...» → «…».', 'enableEllipsis');
			createToggle(g, 'Повторяющаяся пунктуация', '!!! → !, !? → ?!, ?… → ?..', 'enablePunctuation');
			createToggle(g, 'Стрелки', '-> → →, => → ⇒, --> → ⟶', 'enableArrows');
			createToggle(g, 'Математические символы', '!= → ≠, <= → ≤, +- → ±', 'enableMathSymbols');
			createToggle(g, 'Копирайт', '(c) → ©, (tm) → ™', 'enableCopyright');
			createToggle(g, 'Дроби', '1/2 → ½, 1/4 → ¼, 3/4 → ¾', 'enableFractions');
			createToggle(g, 'Апостроф', "О'Коннор → О’Коннор", 'enableApostrophe');
			createToggle(g, 'Спецсимволы', '№№ → №, …друг → … друг', 'enableSymbolsMisc');
			createToggle(g, 'Римские цифры', 'Кириллические Х/І в римских числительных → латинские: ХХI → XXI.', 'enableRomanNumerals');
			createToggle(g, 'Повторы слов', 'Удалять повторы: «и и» → «и». Осторожно: может задеть поэзию.', 'enableWordRepeats');
			createToggle(g, 'Пробел после знаков', 'Если после : , ; ! ? нет пробела — добавить.', 'enableForceSpaces');
			createToggle(g, 'Нормализация NBSP', 'Перед обработкой заменить NBSP на пробел. Строгая идемпотентность, но теряет пользовательские NBSP.', 'enableNormalizeNbsp');
		}

		// ─── Числа и валюта ────────────────────────────────────────────
		{
			const g = createCollapsibleGroup(containerEl, 'Числа и валюта');
			createToggle(g, 'Формат чисел', '2345123 → 2 345 123, 3.14 → 3,14. Не трогает годы и IP.', 'enableNumberFormatting');
			createToggle(g, 'Валюта', '100 руб. → 100 ₽, $100 → 100 $.', 'enableCurrency');
			createToggle(g, 'Порядковые', '25-ый → 25-й, 10-ого → 10-го.', 'enableOrdinals');
			createToggle(g, 'ISO-даты и месяцы', '2023-10-25 → 25.10.2023, 2 Мая → 2 мая.', 'enableIsoDates');
			createToggle(g, 'Млн/млрд NBSP', '5 млн → 5 млн.', 'enableMillionsNbsp');
			createToggle(g, 'Телефоны', '8 (800) 555-55-50 → +7 (800) 555-55-50.', 'enablePhones');
		}

		// ─── Кавычки и тире ─────────────────────────────────────────────
		{
			const g = createCollapsibleGroup(containerEl, 'Кавычки и тире');
			createToggle(g, 'Конвертация кавычек',
				'"привет" → «привет», "a "b"" → «a „b“».', 'enableQuotes');
			createToggle(g, 'Диалоговые тире',
				'- Привет → — Привет (в начале строки перед заглавной).', 'enableDialogueDashes');
			createToggle(g, 'Расширенные тире',
				'80-90-е, XVII-XVIII, 10-15 мая, пн-вт, кое-кто, из-за, слово - слово.', 'enableExtendedDashes');
		}

		// ─── Ёфикатор ───────────────────────────────────────────────────
		{
			const g = createCollapsibleGroup(containerEl, 'Ёфикатор');
			createToggle(g, 'Ёфикатор (е → ё)', 'Заменять «е» на «ё» по словарю yo.json.', 'enableYo', () => renderYoStatus());
			new Setting(g)
				.setName('Путь к словарю')
				.setDesc('Папка с yo.json относительно папки плагина. Пусто = «data/».')
				.addText(text => text
					.setPlaceholder('data')
					.setValue(this.plugin.settings.yoDictionaryPath)
					.onChange(async (value) => {
						this.plugin.settings.yoDictionaryPath = value.trim();
						await this.plugin.saveSettings();
					}));
			new Setting(g)
				.setName('Перезагрузить словарь')
				.addButton(btn => btn
					.setButtonText('Перезагрузить')
					.setCta()
					.onClick(async () => {
						await this.plugin.reloadYoDictionary(true);
						renderYoStatus();
					}));
			yoStatusContainer = g.createEl('div');
			renderYoStatus();
		}

		// ─── Live-режим ─────────────────────────────────────────────────
		{
			const g = createCollapsibleGroup(containerEl, 'Live-режим');
			createToggle(g, 'Живой режим (без переносов)',
				'Автоприменение при вводе. Мягкие переносы в live НЕ ставятся. Undo откатывает всю строку.',
				'enableLiveMode', () => this.plugin.updateStatusBar());
			new Setting(g)
				.setName('Триггерные символы')
				.setDesc('Символы, после ввода которых срабатывает live. Enter обрабатывает предыдущую строку.')
				.addText(text => text
					.setPlaceholder(' .,!?;:…—–"»)]}')
					.setValue(this.plugin.settings.liveTriggerChars)
					.onChange(async (value) => {
						this.plugin.settings.liveTriggerChars = value.length > 0 ? value : ' ';
						await this.plugin.saveSettings();
					}));
		}

		// ─── Paste ──────────────────────────────────────────────────────
		{
			const g = createCollapsibleGroup(containerEl, 'Вставка текста');
			createToggle(g, 'Обрабатывать вставляемый текст',
				'При вставке из буфера применять текущие правила типографики к тексту. Не работает внутри code-блоков и формул.',
				'enablePasteTypograph');
		}

		// ─── Дополнительно ──────────────────────────────────────────────
		{
			const g = createCollapsibleGroup(containerEl, 'Дополнительно');
			createToggle(g, 'Пользовательские замены',
				'Применять правила из textarea ниже.',
				'enableCustomReplacements',
				(value) => customReplTextArea?.setDisabled(!value));

			new Setting(g)
				.setName('Правила замен')
				.setDesc(
					'Каждое правило с новой строки:\n' +
					'• /регулярка/флаги|замена\n' +
					'• текст|замена или текст -> замена\n' +
					'• !фраза — защита\n' +
					'• !фраза -> замена — принудительная\n' +
					'• слово с «ё» — в словарь ёфикатора'
				)
				.addTextArea(text => {
					customReplTextArea = text;
					text.setPlaceholder('/\\b(т\\.е\\.)\\b/gi|то есть\nслово1|слово2\n!все люди\nёлка')
						.setValue(this.plugin.settings.customReplacements)
						.onChange(async (value) => {
							this.plugin.settings.customReplacements = value;
							await this.plugin.saveSettings();
						});
					text.setDisabled(!this.plugin.settings.enableCustomReplacements);
				});

			const formatSetting = new Setting(g)
				.setName('Формат символов')
				.setDesc(formatDescription(this.plugin.settings.useUnicodeEntities));
			formatSetting.addToggle(toggle => toggle
				.setValue(this.plugin.settings.useUnicodeEntities)
				.onChange(async (value) => {
					this.plugin.settings.useUnicodeEntities = value;
					await this.plugin.saveSettings();
					formatSetting.setDesc(formatDescription(value));
					new Notice(`ruTypographOB: ${value ? 'Unicode' : 'HTML'} формат`);
				}));

			new Setting(g)
				.setName('Показывать превью')
				.setDesc('Перед применением показывать модалку со счётчиком и diff.')
				.addToggle(toggle => toggle
					.setValue(this.plugin.settings.showPreview)
					.onChange(async (value) => {
						this.plugin.settings.showPreview = value;
						await this.plugin.saveSettings();
					}));
		}
	}
}
