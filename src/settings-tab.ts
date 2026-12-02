/**
 * Вкладка настроек плагина.
 *
 * Архитектура:
 *   • PluginSettingTab.display() вызывается при каждом открытии вкладки
 *     (и при вызове this.display() после изменений). Поэтому containerEl.empty()
 *     обязателен — иначе элементы продублируются.
 *   • Группы сворачиваемые — состояние в expandedGroups (на уровне модуля,
 *     чтобы переживало перерисовку).
 *   • Все строки — через t() из i18n.
 *   • Пресеты — 4 кнопки над группами, применение → saveSettings + display().
 */
import { App, Notice, PluginSettingTab, Setting, TextAreaComponent } from 'obsidian';
import type RuTypographOBPlugin from '../main';
import type { RushyfenSettings } from './types';
import { DEFAULT_SETTINGS } from './defaults';
import { yoDictionaryUrl } from './constants';
import { t, detectLocale, nativeName, type LanguageSetting } from './i18n';

/**
 * Состояние раскрытия групп. Живёт на уровне модуля (не экземпляра),
 * чтобы Obsidian переживал перерисовку вкладки: setLocale → display()
 * не должен сбрасывать раскрытые группы.
 *
 * Ключ — заголовок группы. Если перевести заголовок на другой язык —
 * состояние сбросится (ключ изменился). Это осознанный компромисс:
 * можно было бы использовать стабильные id ('groups.symbols'), но
 * тогда при добавлении новой группы нужно помнить про id.
 */
const expandedGroups = new Set<string>();

/**
 * Создаёт сворачиваемый заголовок группы.
 * Возвращает контейнер для содержимого.
 *
 * Использование:
 *   const g = createCollapsibleGroup(containerEl, 'Символы');
 *   createToggle(g, 'enableEllipsis', ...);
 */
function createCollapsibleGroup(parent: HTMLElement, title: string): HTMLElement {
	// Заголовок с треугольником-стрелкой.
	// Инлайн-стили, а не CSS-классы, — чтобы не тащить styles.css.
	const header = parent.createEl('h3');
	header.style.cssText = 'cursor:pointer;user-select:none;display:flex;align-items:center;gap:6px';

	const arrow = header.createSpan({ text: expandedGroups.has(title) ? '▾' : '▸' });
	arrow.style.cssText = 'display:inline-block;width:1em;font-size:0.85em;opacity:0.7';

	header.createSpan({ text: title });

	const body = parent.createEl('div');
	body.style.cssText = `display:${expandedGroups.has(title) ? 'block' : 'none'};margin-left:18px;margin-bottom:8px`;

	header.addEventListener('click', () => {
		const open = expandedGroups.has(title);
		if (open) {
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
		containerEl.empty();  // обязательно — display() вызывается повторно
		containerEl.createEl('h2', { text: t('settings.title') });

		// ─── Выбор языка ─────────────────────────────────────────────────
		// detectLocale() возвращает текущий язык ОС/Obsidian — нужен
		// для строки «Авто (English)». nativeName() — нативное название.
		const detected = nativeName(detectLocale());
		new Setting(containerEl)
			.setName(t('settings.language.name'))
			.setDesc(t('settings.language.desc'))
			.addDropdown(dd => dd
				.addOption('auto', t('settings.language.auto', { detected }))
				.addOption('ru', t('settings.language.ru'))
				.addOption('en', t('settings.language.en'))
				.addOption('be', t('settings.language.be'))
				.addOption('uk', t('settings.language.uk'))
				.addOption('de', t('settings.language.de'))
				.addOption('zh-CN', t('settings.language.zhCN'))
				.addOption('fr', t('settings.language.fr'))
				.setValue(this.plugin.settings.language)
				.onChange(async (v) => {
					// При смене языка: сохранить настройку → refreshLocale
					// (setLocale + updateStatusBar) → перерисовать вкладку.
					// refreshLocale вызывается до display(), чтобы t() работал
					// уже с новым словарём.
					this.plugin.settings.language = v as LanguageSetting;
					await this.plugin.saveSettings();
					await this.plugin.refreshLocale();
					this.display();
				}));

		// ─── Пресеты ─────────────────────────────────────────────────────
		this.renderPresets(containerEl);

		// Переменные для специальных контролов, создаваемых внутри групп.
		let customReplTextArea: TextAreaComponent | undefined;
		let yoStatusContainer: HTMLElement | null = null;

		// Функция отрисовки статуса ёфикатора (вызывается из нескольких мест:
		// после reload, после toggle enableYo, после скачивания словаря).
		// Стрелочная — захватывает this.
		const renderYoStatus = (): void => {
			if (!yoStatusContainer) return;
			yoStatusContainer.empty();
			const s = this.plugin.yoStatus;
			const text = s.source === 'file'
				? t('settings.yo.statusFile', { count: s.count, path: s.path })
				: s.source === 'builtin'
					? t('settings.yo.statusBuiltin', { count: s.count })
					: t('settings.yo.statusError', { error: s.error ?? '', path: s.path });
			yoStatusContainer.createEl('div', { text, cls: 'setting-item-description' });

			const downloadedAt = this.plugin.settings.yoDictionaryDownloadedAt;
			if (downloadedAt) {
				yoStatusContainer.createEl('div', {
					text: t('settings.yo.downloadedAt', { date: downloadedAt.slice(0, 10) }),
					cls: 'setting-item-description'
				});
			}
		};

		/**
		 * Хелпер для тумблера. Принимает:
		 *   parent     — контейнер группы
		 *   key        — ключ настройки (типизированный)
		 *   nameKey    — ключ локализации для названия
		 *   descKey    — ключ локализации для описания
		 *   afterSave  — опциональный колбэк после saveSettings
		 */
		const toggle = (
			parent: HTMLElement,
			key: keyof RushyfenSettings,
			nameKey: string,
			descKey: string,
			afterSave?: (v: boolean) => void
		) => {
			new Setting(parent)
				.setName(t(nameKey))
				.setDesc(t(descKey))
				.addToggle(tog => tog
					.setValue(this.plugin.settings[key] as boolean)
					.onChange(async (v) => {
						// Скобки вокруг (this.plugin.settings[key] as boolean)
						// ОБЯЗАТЕЛЬНЫ — без них TS парсит `as boolean = v`
						// как type assertion с присваиванием, синтаксическая
						// ошибка.
						(this.plugin.settings[key] as boolean) = v;
						await this.plugin.saveSettings();
						afterSave?.(v);
					}));
		};

		// ─── Переносы ────────────────────────────────────────────────────
		{
			const g = createCollapsibleGroup(containerEl, t('settings.groups.hyphens'));
			toggle(g, 'enableSoftHyphens', 'settings.hyphens.softHyphens.name', 'settings.hyphens.softHyphens.desc');
			toggle(g, 'enableNoHyphensInHeadings', 'settings.hyphens.noHeadings.name', 'settings.hyphens.noHeadings.desc');

			// Слайдер — не тумблер, поэтому вручную.
			new Setting(g)
				.setName(t('settings.hyphens.minWordLength.name'))
				.setDesc(t('settings.hyphens.minWordLength.desc'))
				.addSlider(sl => sl.setLimits(3, 8, 1)   // 3..8 с шагом 1
					.setValue(this.plugin.settings.minWordLength)
					.setDynamicTooltip()
					.onChange(async (v) => {
						this.plugin.settings.minWordLength = v;
						await this.plugin.saveSettings();
					}));
		}

		// ─── Пробелы и склейки ──────────────────────────────────────────
		{
			const g = createCollapsibleGroup(containerEl, t('settings.groups.spacesAndJoins'));
			// Префикс p — чтобы не дублировать 'settings.spacesAndJoins.' в каждом ключе.
			const p = 'settings.spacesAndJoins';
			toggle(g, 'enableFunctionWords', `${p}.functionWords.name`, `${p}.functionWords.desc`);
			toggle(g, 'enableShortWordsJoin', `${p}.shortWords.name`, `${p}.shortWords.desc`);
			toggle(g, 'enableParticles', `${p}.particles.name`, `${p}.particles.desc`);
			toggle(g, 'enableAddressParts', `${p}.addressParts.name`, `${p}.addressParts.desc`);
			toggle(g, 'enableReferences', `${p}.references.name`, `${p}.references.desc`);
			toggle(g, 'enableUnits', `${p}.units.name`, `${p}.units.desc`);
			toggle(g, 'enableNumberWords', `${p}.numberWords.name`, `${p}.numberWords.desc`);
			toggle(g, 'enableParentheses', `${p}.parentheses.name`, `${p}.parentheses.desc`);
			toggle(g, 'enableNumberAnyWord', `${p}.numberAnyWord.name`, `${p}.numberAnyWord.desc`);
			toggle(g, 'enableExtendedNbsp', `${p}.extendedNbsp.name`, `${p}.extendedNbsp.desc`);
			toggle(g, 'enableSentenceEndNbsp', `${p}.sentenceEndNbsp.name`, `${p}.sentenceEndNbsp.desc`);
			toggle(g, 'enableSpaceCleanup', `${p}.spaceCleanup.name`, `${p}.spaceCleanup.desc`);
		}

		// ─── Символы ────────────────────────────────────────────────────
		{
			const g = createCollapsibleGroup(containerEl, t('settings.groups.symbols'));
			const p = 'settings.symbols';
			toggle(g, 'enableEllipsis', `${p}.ellipsis.name`, `${p}.ellipsis.desc`);
			toggle(g, 'enablePunctuation', `${p}.punctuation.name`, `${p}.punctuation.desc`);
			toggle(g, 'enableArrows', `${p}.arrows.name`, `${p}.arrows.desc`);
			toggle(g, 'enableMathSymbols', `${p}.mathSymbols.name`, `${p}.mathSymbols.desc`);
			toggle(g, 'enableCopyright', `${p}.copyright.name`, `${p}.copyright.desc`);
			toggle(g, 'enableFractions', `${p}.fractions.name`, `${p}.fractions.desc`);
			toggle(g, 'enableApostrophe', `${p}.apostrophe.name`, `${p}.apostrophe.desc`);
			toggle(g, 'enableSymbolsMisc', `${p}.symbolsMisc.name`, `${p}.symbolsMisc.desc`);
			toggle(g, 'enableRomanNumerals', `${p}.romanNumerals.name`, `${p}.romanNumerals.desc`);
			toggle(g, 'enableWordRepeats', `${p}.wordRepeats.name`, `${p}.wordRepeats.desc`);
			toggle(g, 'enableForceSpaces', `${p}.forceSpaces.name`, `${p}.forceSpaces.desc`);
			toggle(g, 'enableNormalizeNbsp', `${p}.normalizeNbsp.name`, `${p}.normalizeNbsp.desc`);
		}

		// ─── Числа и валюта ────────────────────────────────────────────
		{
			const g = createCollapsibleGroup(containerEl, t('settings.groups.numbers'));
			const p = 'settings.numbers';
			toggle(g, 'enableNumberFormatting', `${p}.numberFormatting.name`, `${p}.numberFormatting.desc`);
			toggle(g, 'enableCurrency', `${p}.currency.name`, `${p}.currency.desc`);
			toggle(g, 'enableOrdinals', `${p}.ordinals.name`, `${p}.ordinals.desc`);
			toggle(g, 'enableIsoDates', `${p}.isoDates.name`, `${p}.isoDates.desc`);
			toggle(g, 'enableMillionsNbsp', `${p}.millionsNbsp.name`, `${p}.millionsNbsp.desc`);
			toggle(g, 'enablePhones', `${p}.phones.name`, `${p}.phones.desc`);
		}

		// ─── Кавычки и тире ─────────────────────────────────────────────
		{
			const g = createCollapsibleGroup(containerEl, t('settings.groups.quotesAndDashes'));
			const p = 'settings.quotesAndDashes';
			toggle(g, 'enableQuotes', `${p}.quotes.name`, `${p}.quotes.desc`);
			toggle(g, 'enableDialogueDashes', `${p}.dialogueDashes.name`, `${p}.dialogueDashes.desc`);
			toggle(g, 'enableExtendedDashes', `${p}.extendedDashes.name`, `${p}.extendedDashes.desc`);
		}

		// ─── Ёфикатор ───────────────────────────────────────────────────
		{
			const g = createCollapsibleGroup(containerEl, t('settings.groups.yo'));
			toggle(g, 'enableYo', 'settings.yo.enable.name', 'settings.yo.enable.desc',
				() => { void this.plugin.reloadYoDictionary(false).then(renderYoStatus); });

			// Скачать словарь из релиза (обновление без переустановки плагина).
			new Setting(g)
				.setName(t('settings.yo.download.name'))
				.setDesc(t('settings.yo.download.desc'))
				.addButton(btn => btn
					.setButtonText(t('settings.yo.download.button'))
					.setCta()
					.onClick(async () => {
						btn.setDisabled(true);
						btn.setButtonText(t('settings.yo.download.inProgress'));
						await this.plugin.downloadYoDictionary();
						btn.setDisabled(false);
						btn.setButtonText(t('settings.yo.download.button'));
						renderYoStatus();
					}));

			new Setting(g)
				.setName(t('settings.yo.url.name'))
				.setDesc(t('settings.yo.url.desc'))
				.addText(tx => tx
					.setPlaceholder(yoDictionaryUrl(this.plugin.manifest.version))
					.setValue(this.plugin.settings.yoDictionaryUrl)
					.onChange(async (v) => {
						this.plugin.settings.yoDictionaryUrl = v.trim();
						await this.plugin.saveSettings();
					}));

			new Setting(g)
				.setName(t('settings.yo.path.name'))
				.setDesc(t('settings.yo.path.desc'))
				.addText(tx => tx
					.setPlaceholder('data')
					.setValue(this.plugin.settings.yoDictionaryPath)
					.onChange(async (v) => {
						this.plugin.settings.yoDictionaryPath = v.trim();
						await this.plugin.saveSettings();
					}));

			new Setting(g)
				.setName(t('settings.yo.reload.name'))
				.setDesc(t('settings.yo.reload.desc'))
				.addButton(btn => btn
					.setButtonText(t('settings.yo.reload.button'))
					.onClick(async () => {
						await this.plugin.reloadYoDictionary(true);
						renderYoStatus();  // обновить статус после загрузки
					}))
				.addButton(btn => btn
					.setButtonText(t('settings.yo.remove.button'))
					.setWarning()
					.onClick(async () => {
						await this.plugin.removeYoDictionary();
						renderYoStatus();
					}));

			yoStatusContainer = g.createEl('div');
			renderYoStatus();
		}

		// ─── Live-режим ─────────────────────────────────────────────────
		{
			const g = createCollapsibleGroup(containerEl, t('settings.groups.live'));
			toggle(g, 'enableLiveMode', 'settings.live.enable.name', 'settings.live.enable.desc',
				() => this.plugin.updateStatusBar());  // обновить индикатор в статус-баре

			new Setting(g)
				.setName(t('settings.live.triggers.name'))
				.setDesc(t('settings.live.triggers.desc'))
				.addText(tx => tx
					.setPlaceholder(' .,!?;:…—–"»)]}')
					.setValue(this.plugin.settings.liveTriggerChars)
					.onChange(async (v) => {
						// Пустая строка = пробел. Иначе live не работает вообще.
						this.plugin.settings.liveTriggerChars = v.length > 0 ? v : ' ';
						await this.plugin.saveSettings();
					}));
		}

		// ─── Вставка ────────────────────────────────────────────────────
		{
			const g = createCollapsibleGroup(containerEl, t('settings.groups.paste'));
			toggle(g, 'enablePasteTypograph', 'settings.paste.enable.name', 'settings.paste.enable.desc');
		}

		// ─── Дополнительно ──────────────────────────────────────────────
		{
			const g = createCollapsibleGroup(containerEl, t('settings.groups.advanced'));
			const p = 'settings.advanced';

			// Тумблер + textarea. afterSave отключает/включает textarea
			// синхронно с тумблером. customReplTextArea объявлена выше.
			toggle(g, 'enableCustomReplacements', `${p}.customReplacements.name`, `${p}.customReplacements.desc`,
				(v) => customReplTextArea?.setDisabled(!v));

			new Setting(g)
				.setName(t(`${p}.rules.name`))
				.setDesc(t(`${p}.rules.desc`))
				.addTextArea(tx => {
					customReplTextArea = tx;
					tx.setPlaceholder(t(`${p}.rules.placeholder`))
						.setValue(this.plugin.settings.customReplacements)
						.onChange(async (v) => {
							this.plugin.settings.customReplacements = v;
							await this.plugin.saveSettings();
						});
					// Начальное состояние disabled — по значению enableCustomReplacements.
					tx.setDisabled(!this.plugin.settings.enableCustomReplacements);
				});

			// Формат символов — динамическое описание. formatSetting
			// сохраняется в переменную, чтобы можно было менять desc при toggle.
			const formatSetting = new Setting(g)
				.setName(t(`${p}.format.name`))
				.setDesc(t(this.plugin.settings.useUnicodeEntities
					? `${p}.format.descUnicode`
					: `${p}.format.descHtml`));
			formatSetting.addToggle(tg => tg
				.setValue(this.plugin.settings.useUnicodeEntities)
				.onChange(async (v) => {
					this.plugin.settings.useUnicodeEntities = v;
					await this.plugin.saveSettings();
					formatSetting.setDesc(t(v ? `${p}.format.descUnicode` : `${p}.format.descHtml`));
					new Notice(v ? t('notices.formatUnicode') : t('notices.formatHtml'));
				}));

			toggle(g, 'showPreview', `${p}.preview.name`, `${p}.preview.desc`);
		}
	}

	/**
	 * Отрисовка четырёх кнопок-пресетов.
	 * Каждая кнопка:
	 *   1. Получает набор Partial<RushyfenSettings> из getPresetValues.
	 *   2. Object.assign поверх текущих настроек.
	 *   3. saveSettings + Notice + перерисовка вкладки.
	 *
	 * Пресеты НЕ трогают:
	 *   • enableLiveMode (это отдельный режим, не типографика);
	 *   • enableCustomReplacements (пользовательские замены);
	 *   • enablePasteTypograph (paste-обработка);
	 *   • все не-enable поля (minWordLength, language, customReplacements и т.п.).
	 */
	private renderPresets(containerEl: HTMLElement): void {
		const row = containerEl.createEl('div');
		row.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px';

		const presets: Array<{ id: string; nameKey: string; tooltipKey: string }> = [
			{ id: 'strict', nameKey: 'settings.presets.strict', tooltipKey: 'settings.presets.strict.tooltip' },
			{ id: 'soft', nameKey: 'settings.presets.soft', tooltipKey: 'settings.presets.soft.tooltip' },
			{ id: 'publishing', nameKey: 'settings.presets.publishing', tooltipKey: 'settings.presets.publishing.tooltip' },
			{ id: 'hyphens-only', nameKey: 'settings.presets.hyphensOnly', tooltipKey: 'settings.presets.hyphensOnly.tooltip' }
		];

		for (const p of presets) {
			const btn = row.createEl('button', { text: t(p.nameKey) });
			btn.setAttribute('title', t(p.tooltipKey));
			btn.addEventListener('click', async () => {
				Object.assign(this.plugin.settings, this.getPresetValues(p.id));
				await this.plugin.saveSettings();
				new Notice(t('notices.presetApplied', { name: t(p.nameKey) }));
				this.display();
			});
		}
	}

	/**
	 * Набор настроек для каждого пресета.
	 *
	 * Логика setAll(v):
	 *   • собрать ВСЕ enable-ключи из DEFAULT_SETTINGS;
	 *   • исключить enableLiveMode, enableCustomReplacements, enablePasteTypograph
	 *     (это «не типографика», пресеты не должны их сбрасывать);
	 *   • вернуть объект { 'enableXxx': v, ... }.
	 *
	 * Затем частично переопределяем специфичные ключи для каждого пресета.
	 */
	private getPresetValues(name: string): Partial<RushyfenSettings> {
		const allKeys = (Object.keys(DEFAULT_SETTINGS) as (keyof RushyfenSettings)[])
			.filter(k => k.startsWith('enable'))
			.filter(k => k !== 'enableLiveMode' && k !== 'enableCustomReplacements' && k !== 'enablePasteTypograph');

		const setAll = (v: boolean): Partial<RushyfenSettings> =>
			Object.fromEntries(allKeys.map(k => [k, v])) as Partial<RushyfenSettings>;

		switch (name) {
			case 'hyphens-only':
				// Все правила выключены, работает только enableSoftHyphens.
				return { ...setAll(false), enableSoftHyphens: true };

			case 'strict':
				// Все правила включены, кроме рискованных (ёфикатор — агрессивно,
				// commaBeforeConj — орфография, а не типографика).
				return { ...setAll(true), enableYo: false };

			case 'soft':
				// Только безопасные правила — те, которые не меняют смысл
				// и не могут сломать markdown.
				return {
					...setAll(false),
					enableSoftHyphens: true, enableFunctionWords: true, enableParticles: true,
					enableUnits: true, enableEllipsis: true, enableQuotes: true,
					enableCopyright: true, enableFractions: true, enableApostrophe: true,
					enableIsoDates: true
				};

			case 'publishing':
				// Типограф-стиль для вёрстки: без переносов и диалоговых тире
				// (они ломают markdown-списки), без ёфикатора (агрессивно),
				// без повторов (может испортить литературный текст).
				return {
					...setAll(true),
					enableSoftHyphens: false, enableDialogueDashes: false,
					enableYo: false, enableWordRepeats: false
				};

			default:
				return {};
		}
	}
}
