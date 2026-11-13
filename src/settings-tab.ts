import { App, Notice, PluginSettingTab, Setting, TextAreaComponent } from 'obsidian';
import type RuTypographOBPlugin from '../main';
import type { RushyfenSettings } from './types';

const formatDescription = (unicode: boolean): string =>
	unicode
		? 'Сейчас: Unicode (\\u00A0, \\u00AD). Рекомендуется — невидимые символы корректно отображаются во всех режимах Obsidian и не ломают поиск по файлу.'
		: 'Сейчас: HTML (&nbsp;, &shy;). Используйте только для экспорта в HTML — в обычных заметках ломает поиск по файлу и не декодируется в live preview.';

/**
 * Состояние раскрытия групп. По умолчанию — все свёрнуты.
 * Живёт на уровне модуля, чтобы Obsidian переживал перерисовку
 * вкладки (display() вызывается при каждом открытии настроек).
 * Ключ — заголовок группы.
 */
const expandedGroups = new Set<string>();

/**
 * Заголовок группы с треугольником и кликом.
 * Возвращает контейнер для содержимого — его наполняет вызывающий код.
 */
function createCollapsibleGroup(
	parent: HTMLElement,
	title: string
): HTMLElement {
	const header = parent.createEl('h3', { cls: 'rutypograph-group-header' });
	header.style.cursor = 'pointer';
	header.style.userSelect = 'none';
	header.style.display = 'flex';
	header.style.alignItems = 'center';
	header.style.gap = '6px';

	const arrow = header.createSpan({ text: expandedGroups.has(title) ? '▾' : '▸' });
	arrow.style.display = 'inline-block';
	arrow.style.width = '1em';
	arrow.style.fontSize = '0.85em';
	arrow.style.opacity = '0.7';

	header.createSpan({ text: title });

	const body = parent.createEl('div');
	body.style.display = expandedGroups.has(title) ? 'block' : 'none';
	body.style.marginLeft = '18px';   // визуальный отступ для содержимого
	body.style.marginBottom = '8px';

	header.addEventListener('click', () => {
		const isOpen = expandedGroups.has(title);
		if (isOpen) {
			expandedGroups.delete(title);
			body.style.display = 'none';
			arrow.textContent = '▸';
		} else {
			expandedGroups.add(title);
			body.style.display = 'block';
			arrow.textContent = '▾';
		}
	});

	return body;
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

		// ─── Контейнеры специальных контролов ────────────────────────────
		// Объявлены ДО групп, чтобы их можно было использовать
		// в замыканиях (afterSave, renderYoStatus).
		let customReplTextArea: TextAreaComponent | undefined;
		let yoStatusContainer: HTMLElement | null = null;

		/**
		 * Отрисовка статуса ёфикатора.
		 *
		 * Объявлена как стрелочная функция ДО первого использования,
		 * чтобы захватить `this` из display() и не попасть в TDZ
		 * (как было бы с `function` в конце display()).
		 *
		 * Замыкается на `yoStatusContainer` (let) — на момент вызова
		 * она уже инициализирована (в блоке «Ёфикатор»).
		 */
		const renderYoStatus = (): void => {
			if (!yoStatusContainer) return;
			yoStatusContainer.empty();
			const s = this.plugin.yoStatus;
			const text = s.error
				? `⚠ Словарь не загружен: ${s.error} (${s.path})`
				: `✔ Загружено ${s.count} слов из ${s.path}`;
			yoStatusContainer.createEl('div', {
				text,
				cls: 'setting-item-description'
			});
		};

		/**
		 * Хелпер для тумблеров. Стрелка — `this` захвачен из display().
		 */
		const createToggle = (
			parent: HTMLElement,
			name: string,
			desc: string,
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

		// ─── Переносы ───────────────────────────────────────────────────
		{
			const g = createCollapsibleGroup(containerEl, 'Переносы');
			createToggle(
				g,
				'Мягкие переносы',
				'Добавлять мягкие переносы (U+00AD) внутри длинных русских слов. Используется библиотека Hypher.',
				'enableSoftHyphens'
			);
			new Setting(g)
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
		}

		// ─── Пробелы и склейки ──────────────────────────────────────────
		{
			const g = createCollapsibleGroup(containerEl, 'Пробелы и склейки');
			createToggle(g, 'Служебные слова', 'Склеивать предлоги и союзы со следующим словом.', 'enableFunctionWords');
			createToggle(g, 'Частицы', 'Склеивать частицы «бы», «ли», «же» с предыдущим словом (если бы, что ли, здесь же).', 'enableParticles');
			createToggle(g, 'Адресные части', 'Склеивать адресные части с номером (дом 14, Либихнехта 14).', 'enableAddressParts');
			createToggle(g, 'Ссылки (№, §, стр.)', 'Склеивать сокращения с номером: № 5, § 3, стр. 10, рис. 2, табл. 4, г. 2024, в. 5.', 'enableReferences');
			createToggle(g, 'Единицы измерения', 'Склеивать число с единицей измерения (15 кг, 25 °C, 25 °С с кириллической С).', 'enableUnits');
			createToggle(g, 'Числа и слова', 'Склеивать число со словом (5 лет, 2024 год, 5–6 лет).', 'enableNumberWords');
			createToggle(g, 'Слово с аббревиатурой', 'Склеивать слово с аббревиатурой в скобках: текст (кг).', 'enableParentheses');
			createToggle(g, 'Расширенные NBSP', 'Инициалы (А.С. Пушкин), § 5, P.S./P.P.S., см./им., м²/м³, lpi/dpi.', 'enableExtendedNbsp');
			createToggle(g, 'Лишние пробелы', 'Удалять двойные пробелы, пробелы перед знаками препинания и после открывающих скобок/кавычек. Не трогает NBSP и отступы в начале строк.', 'enableSpaceCleanup');
		}

		// ─── Символы ────────────────────────────────────────────────────
		{
			const g = createCollapsibleGroup(containerEl, 'Символы');
			createToggle(g, 'Многоточие', 'Заменять «...» на «…» (U+2026).', 'enableEllipsis');
			createToggle(g, 'Повторяющаяся пунктуация', 'Схлопывать !!! → !, ??? → ?, !? → ?! (стандарт русской типографики).', 'enablePunctuation');
			createToggle(g, 'Стрелки', 'Заменять ASCII-стрелки: -> → →, => → ⇒, <- → ←, --> → ⟶, <-> → ↔, <=> → ⇔.', 'enableArrows');
			createToggle(g, 'Математические символы', 'Заменять != → ≠, <= → ≤, >= → ≥, +- → ±.', 'enableMathSymbols');
			createToggle(g, 'Копирайт', 'Заменять (c) → ©, (tm) → ™, (r) → ®.', 'enableCopyright');
            createToggle(
	            g,
	            'Дроби',
	            'Заменять простые дроби на типографские: 1/2 → ½, 1/3 → ⅓, 2/3 → ⅔, 1/4 → ¼, 3/4 → ¾, 1/5…4/5, 1/6 → ⅙, 5/6 → ⅚, 1/7 → ⅐, 1/8 → ⅛, 3/8 → ⅜, 7/8 → ⅞, 1/9 → ⅑, 1/10 → ⅒. Не трогает даты и числа с дробной частью.',
	            'enableFractions'
            );
		}

		// ─── Числа и валюта ────────────────────────────────────────────
		{
			const g = createCollapsibleGroup(containerEl, 'Числа и валюта');
			createToggle(
				g,
				'Форматирование чисел',
				'Разбивать длинные числа по разрядам: 2345123 → 2 345 123. Заменять десятичную точку на запятую: 3.14 → 3,14. Не трогает годы (1900–2100 без маркера), даты и IP-адреса.',
				'enableNumberFormatting'
			);
			createToggle(
				g,
				'Валюта',
				'Заменять текстовые обозначения валют на символы и ставить их после числа через NBSP: 100 руб. → 100 ₽, 50 USD → 50 $, 25 EUR → 25 €. Переставляет уже стоящий символ: $100 → 100 $.',
				'enableCurrency'
			);
			createToggle(
				g,
				'Порядковые числительные',
				'Исправлять окончания порядковых числительных: 25-ый → 25-й, 10-ой → 10-й, 3-ая → 3-я, 10-ого → 10-го, 5-ому → 5-му.',
				'enableOrdinals'
			);
			createToggle(
				g,
				'ISO-даты',
				'Переводить даты из формата ISO в русский: 2023-10-25 → 25.10.2023.',
				'enableIsoDates'
			);
		}

		// ─── Кавычки и тире ─────────────────────────────────────────────
		{
			const g = createCollapsibleGroup(containerEl, 'Кавычки и тире');
			createToggle(
				g,
				'Конвертация кавычек',
				'Заменять прямые кавычки на «ёлочки» с поддержкой вложенности: "привет" → «привет», "он сказал "привет"" → «он сказал „привет“». Уже готовые «ёлочки» и „лапки“ не трогаются.',
				'enableQuotes'
			);
			createToggle(
				g,
				'Диалоговые тире',
				'Заменять «- » на «— » в начале строки, если дальше идёт заглавная буква или кавычка. Markdown-список со строчной не трогается; список с заглавной ошибочно превратится в тире.',
				'enableDialogueDashes'
			);
			createToggle(
				g,
				'Расширенные тире и дефисы',
				'Десятилетия: 80-90-е → 80—90-е. Частицы и предлоги: кое кто → кое-кто, кто либо → кто-либо, всё таки → всё-таки, из за → из-за.',
				'enableExtendedDashes'
			);
		}

		// ─── Ёфикатор ───────────────────────────────────────────────────
		{
			const g = createCollapsibleGroup(containerEl, 'Ёфикатор');
			createToggle(
				g,
				'Ёфикатор (е → ё)',
				'Заменять «е» на «ё» по словарю yo.json и по словам с «ё» в «Правилах замен». Требует загрузки словаря — см. статус ниже.',
				'enableYo',
				() => renderYoStatus()
			);
			new Setting(g)
				.setName('Путь к словарю ёфикатора')
				.setDesc('Папка относительно папки плагина, внутри которой лежит yo.json. Пусто = «data/». Пример: «data» → <plugin>/data/yo.json.')
				.addText(text => text
					.setPlaceholder('data')
					.setValue(this.plugin.settings.yoDictionaryPath)
					.onChange(async (value) => {
						this.plugin.settings.yoDictionaryPath = value.trim();
						await this.plugin.saveSettings();
					}));
			new Setting(g)
				.setName('Перезагрузить словарь')
				.setDesc('Применить изменения в yo.json без перезапуска Obsidian.')
				.addButton(btn => btn
					.setButtonText('Перезагрузить')
					.setCta()
					.onClick(async () => {
						await this.plugin.reloadYoDictionary(true);
						renderYoStatus();
					}));

			// Контейнер инициализируется здесь — замыкание renderYoStatus
			// видит его через let-переменную.
			yoStatusContainer = g.createEl('div');
			renderYoStatus();
		}

		// ─── Live-режим ─────────────────────────────────────────────────
		{
			const g = createCollapsibleGroup(containerEl, 'Live-режим');
			createToggle(
				g,
				'Живой режим (без переносов)',
				'Автоматически применять типографику при вводе. Мягкие переносы в live-режиме НЕ ставятся. ' +
				'Обрабатывается текущая строка (или выделение). Многострочные code-блоки и $$…$$ защищены. ' +
				'Undo откатывает всю строку.',
				'enableLiveMode',
				() => this.plugin.updateStatusBar()
			);

			new Setting(g)
				.setName('Триггерные символы')
				.setDesc(
					'Символы, после ввода которых срабатывает live-обработка. ' +
					'Пробел — самый частый триггер; Enter обрабатывается отдельно (обрабатывает предыдущую строку). ' +
					'Пустое поле = пробел.'
				)
				.addText(text => text
					.setPlaceholder(' .,!?;:…—–"»)]}')
					.setValue(this.plugin.settings.liveTriggerChars)
					.onChange(async (value) => {
						const chars = value.length > 0 ? value : ' ';
						this.plugin.settings.liveTriggerChars = chars;
						await this.plugin.saveSettings();
					}));
		}

		// ─── Дополнительно ──────────────────────────────────────────────
		{
			const g = createCollapsibleGroup(containerEl, 'Дополнительно');
			createToggle(
				g,
				'Пользовательские замены',
				'Включить применение пользовательских замен. Если выключено — textarea ниже недоступна.',
				'enableCustomReplacements',
				(value) => customReplTextArea?.setDisabled(!value)
			);

			new Setting(g)
				.setName('Правила замен')
				.setDesc(
					'Каждое правило с новой строки. Формат:\n' +
					'• /регулярка/флаги|замена — regex-режим\n' +
					'• текст|замена — plain-режим\n' +
					'• !фраза — защита от всех правил (не заменяется)\n' +
					'• !фраза -> замена — принудительная замена с защитой от других правил\n' +
					'• слово с «ё» — добавляется в словарь ёфикатора\n' +
					'• #... — комментарий'
				)
				.addTextArea(text => {
					customReplTextArea = text;
					text.setPlaceholder(
						'/\\b(т\\.е\\.)\\b/gi|то есть\n' +
						'слово1|слово2\n' +
						'!все люди\n' +
						'ёлка'
					)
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
					new Notice(`ruTypographOB: теперь используется ${value ? 'Unicode' : 'HTML'} формат`);
				}));

			new Setting(g)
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
}
