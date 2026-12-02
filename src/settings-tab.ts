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
import {
	App, Notice, PluginSettingTab, Setting, TextAreaComponent,
	type SettingDefinition, type SettingDefinitionGroup, type SettingDefinitionItem, type SettingGroupItem
} from 'obsidian';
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
	// Заголовок с треугольником-стрелкой. Стили — в styles.css.
	const header = parent.createEl('h3', { cls: 'rutypograph-group-header' });

	const arrow = header.createSpan({
		text: expandedGroups.has(title) ? '▾' : '▸',
		cls: 'rutypograph-group-arrow'
	});

	header.createSpan({ text: title });

	const body = parent.createDiv({
		cls: expandedGroups.has(title)
			? 'rutypograph-group-body'
			: 'rutypograph-group-body is-collapsed'
	});

	header.addEventListener('click', () => {
		const open = expandedGroups.has(title);
		if (open) {
			expandedGroups.delete(title);
			body.addClass('is-collapsed');
			arrow.textContent = '▸';
		} else {
			expandedGroups.add(title);
			body.removeClass('is-collapsed');
			arrow.textContent = '▾';
		}
	});

	return body;
}

/** Пресеты настроек (id + ключи локализации). Общие для display() и декларативных настроек. */
const PRESETS: ReadonlyArray<{ id: string; nameKey: string; tooltipKey: string }> = [
	{ id: 'strict', nameKey: 'settings.presets.strict', tooltipKey: 'settings.presets.strict.tooltip' },
	{ id: 'soft', nameKey: 'settings.presets.soft', tooltipKey: 'settings.presets.soft.tooltip' },
	{ id: 'publishing', nameKey: 'settings.presets.publishing', tooltipKey: 'settings.presets.publishing.tooltip' },
	{ id: 'hyphens-only', nameKey: 'settings.presets.hyphensOnly', tooltipKey: 'settings.presets.hyphensOnly.tooltip' }
];

export class RushyfenSettingTab extends PluginSettingTab {
	plugin: RuTypographOBPlugin;

	constructor(app: App, plugin: RuTypographOBPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();  // обязательно — display() вызывается повторно
		new Setting(containerEl).setName(t('settings.title')).setHeading();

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
			yoStatusContainer.createDiv({ text, cls: 'setting-item-description' });

			const downloadedAt = this.plugin.settings.yoDictionaryDownloadedAt;
			if (downloadedAt) {
				yoStatusContainer.createDiv({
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

			yoStatusContainer = g.createDiv();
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
	 * Декларативные настройки (Obsidian 1.13+). Нужны для поиска настроек.
	 * На Obsidian < 1.13 рендерится display(); на 1.13+ display() пропускается.
	 *
	 * ВАЖНО: список обязан совпадать с display() — при добавлении настройки
	 * правьте оба места.
	 */
	getSettingDefinitions(): SettingDefinitionItem[] {
		const toggle = (key: string, nameKey: string, descKey: string): SettingDefinition => ({
			name: t(nameKey),
			desc: t(descKey),
			control: { type: 'toggle', key }
		});

		const group = (headingKey: string, items: SettingGroupItem[]): SettingDefinitionGroup => ({
			type: 'group',
			heading: t(headingKey),
			items
		});

		const statusText = (): string => {
			const s = this.plugin.yoStatus;
			if (s.source === 'file') return t('settings.yo.statusFile', { count: s.count, path: s.path });
			if (s.source === 'builtin') return t('settings.yo.statusBuiltin', { count: s.count });
			return t('settings.yo.statusError', { error: s.error ?? '', path: s.path });
		};

		const sp = 'settings.spacesAndJoins';
		const sy = 'settings.symbols';
		const nm = 'settings.numbers';
		const qd = 'settings.quotesAndDashes';
		const ad = 'settings.advanced';

		return [
			// ─── Язык ───────────────────────────────────────────────────
			{
				name: t('settings.language.name'),
				desc: t('settings.language.desc'),
				render: (setting) => {
					const detected = nativeName(detectLocale());
					setting.addDropdown(dd => dd
						.addOption('auto', t('settings.language.auto', { detected }))
						.addOption('ru', t('settings.language.ru'))
						.addOption('en', t('settings.language.en'))
						.addOption('be', t('settings.language.be'))
						.addOption('uk', t('settings.language.uk'))
						.addOption('de', t('settings.language.de'))
						.addOption('zh-CN', t('settings.language.zhCN'))
						.addOption('fr', t('settings.language.fr'))
						.setValue(this.plugin.settings.language)
						.onChange((v) => {
							this.plugin.settings.language = v as LanguageSetting;
							void this.plugin.saveSettings()
								.then(() => this.plugin.refreshLocale())
								.then(() => this.update());
						}));
				}
			},
			// ─── Пресеты ────────────────────────────────────────────────
			{
				name: t('settings.presets.heading'),
				render: (setting) => {
					const row = setting.controlEl.createDiv({ cls: 'rutypograph-presets' });
					for (const pr of PRESETS) {
						const btn = row.createEl('button', { text: t(pr.nameKey) });
						btn.setAttribute('title', t(pr.tooltipKey));
						btn.addEventListener('click', () => { void this.applyPreset(pr.id, pr.nameKey); });
					}
				}
			},
			// ─── Переносы ───────────────────────────────────────────────
			group('settings.groups.hyphens', [
				toggle('enableSoftHyphens', 'settings.hyphens.softHyphens.name', 'settings.hyphens.softHyphens.desc'),
				toggle('enableNoHyphensInHeadings', 'settings.hyphens.noHeadings.name', 'settings.hyphens.noHeadings.desc'),
				{
					name: t('settings.hyphens.minWordLength.name'),
					desc: t('settings.hyphens.minWordLength.desc'),
					control: { type: 'slider', key: 'minWordLength', min: 3, max: 8, step: 1 }
				}
			]),
			// ─── Пробелы и склейки ──────────────────────────────────────
			group('settings.groups.spacesAndJoins', [
				toggle('enableFunctionWords', `${sp}.functionWords.name`, `${sp}.functionWords.desc`),
				toggle('enableShortWordsJoin', `${sp}.shortWords.name`, `${sp}.shortWords.desc`),
				toggle('enableParticles', `${sp}.particles.name`, `${sp}.particles.desc`),
				toggle('enableAddressParts', `${sp}.addressParts.name`, `${sp}.addressParts.desc`),
				toggle('enableReferences', `${sp}.references.name`, `${sp}.references.desc`),
				toggle('enableUnits', `${sp}.units.name`, `${sp}.units.desc`),
				toggle('enableNumberWords', `${sp}.numberWords.name`, `${sp}.numberWords.desc`),
				toggle('enableParentheses', `${sp}.parentheses.name`, `${sp}.parentheses.desc`),
				toggle('enableNumberAnyWord', `${sp}.numberAnyWord.name`, `${sp}.numberAnyWord.desc`),
				toggle('enableExtendedNbsp', `${sp}.extendedNbsp.name`, `${sp}.extendedNbsp.desc`),
				toggle('enableSentenceEndNbsp', `${sp}.sentenceEndNbsp.name`, `${sp}.sentenceEndNbsp.desc`),
				toggle('enableSpaceCleanup', `${sp}.spaceCleanup.name`, `${sp}.spaceCleanup.desc`)
			]),
			// ─── Символы ────────────────────────────────────────────────
			group('settings.groups.symbols', [
				toggle('enableEllipsis', `${sy}.ellipsis.name`, `${sy}.ellipsis.desc`),
				toggle('enablePunctuation', `${sy}.punctuation.name`, `${sy}.punctuation.desc`),
				toggle('enableArrows', `${sy}.arrows.name`, `${sy}.arrows.desc`),
				toggle('enableMathSymbols', `${sy}.mathSymbols.name`, `${sy}.mathSymbols.desc`),
				toggle('enableCopyright', `${sy}.copyright.name`, `${sy}.copyright.desc`),
				toggle('enableFractions', `${sy}.fractions.name`, `${sy}.fractions.desc`),
				toggle('enableApostrophe', `${sy}.apostrophe.name`, `${sy}.apostrophe.desc`),
				toggle('enableSymbolsMisc', `${sy}.symbolsMisc.name`, `${sy}.symbolsMisc.desc`),
				toggle('enableRomanNumerals', `${sy}.romanNumerals.name`, `${sy}.romanNumerals.desc`),
				toggle('enableWordRepeats', `${sy}.wordRepeats.name`, `${sy}.wordRepeats.desc`),
				toggle('enableForceSpaces', `${sy}.forceSpaces.name`, `${sy}.forceSpaces.desc`),
				toggle('enableNormalizeNbsp', `${sy}.normalizeNbsp.name`, `${sy}.normalizeNbsp.desc`)
			]),
			// ─── Числа и валюта ─────────────────────────────────────────
			group('settings.groups.numbers', [
				toggle('enableNumberFormatting', `${nm}.numberFormatting.name`, `${nm}.numberFormatting.desc`),
				toggle('enableCurrency', `${nm}.currency.name`, `${nm}.currency.desc`),
				toggle('enableOrdinals', `${nm}.ordinals.name`, `${nm}.ordinals.desc`),
				toggle('enableIsoDates', `${nm}.isoDates.name`, `${nm}.isoDates.desc`),
				toggle('enableMillionsNbsp', `${nm}.millionsNbsp.name`, `${nm}.millionsNbsp.desc`),
				toggle('enablePhones', `${nm}.phones.name`, `${nm}.phones.desc`)
			]),
			// ─── Кавычки и тире ─────────────────────────────────────────
			group('settings.groups.quotesAndDashes', [
				toggle('enableQuotes', `${qd}.quotes.name`, `${qd}.quotes.desc`),
				toggle('enableDialogueDashes', `${qd}.dialogueDashes.name`, `${qd}.dialogueDashes.desc`),
				toggle('enableExtendedDashes', `${qd}.extendedDashes.name`, `${qd}.extendedDashes.desc`)
			]),
			// ─── Ёфикатор ───────────────────────────────────────────────
			group('settings.groups.yo', [
				{
					name: t('settings.yo.enable.name'),
					desc: t('settings.yo.enable.desc'),
					render: (setting) => {
						setting.addToggle(tog => tog
							.setValue(this.plugin.settings.enableYo)
							.onChange((v) => {
								this.plugin.settings.enableYo = v;
								void this.plugin.saveSettings()
									.then(() => this.plugin.reloadYoDictionary(false))
									.then(() => this.update());
							}));
					}
				},
				{
					name: t('settings.yo.download.name'),
					desc: t('settings.yo.download.desc'),
					render: (setting) => {
						setting.addButton(btn => btn
							.setButtonText(t('settings.yo.download.button'))
							.setCta()
							.onClick(() => {
								btn.setDisabled(true);
								btn.setButtonText(t('settings.yo.download.inProgress'));
								void this.plugin.downloadYoDictionary()
									.then(() => this.update());
							}));
					}
				},
				{
					name: t('settings.yo.url.name'),
					desc: t('settings.yo.url.desc'),
					render: (setting) => {
						setting.addText(tx => tx
							.setPlaceholder(yoDictionaryUrl(this.plugin.manifest.version))
							.setValue(this.plugin.settings.yoDictionaryUrl)
							.onChange((v) => {
								this.plugin.settings.yoDictionaryUrl = v.trim();
								void this.plugin.saveSettings();
							}));
					}
				},
				{
					name: t('settings.yo.path.name'),
					desc: t('settings.yo.path.desc'),
					render: (setting) => {
						setting.addText(tx => tx
							.setPlaceholder('data')
							.setValue(this.plugin.settings.yoDictionaryPath)
							.onChange((v) => {
								this.plugin.settings.yoDictionaryPath = v.trim();
								void this.plugin.saveSettings();
							}));
					}
				},
				{
					name: t('settings.yo.reload.name'),
					desc: t('settings.yo.reload.desc'),
					render: (setting) => {
						setting.addButton(btn => btn
							.setButtonText(t('settings.yo.reload.button'))
							.onClick(() => { void this.plugin.reloadYoDictionary(true).then(() => this.update()); }));
						setting.addButton(btn => btn
							.setButtonText(t('settings.yo.remove.button'))
							.setWarning()
							.onClick(() => { void this.plugin.removeYoDictionary().then(() => this.update()); }));
					}
				},
				{ name: t('settings.yo.status.name'), desc: statusText() }
			]),
			// ─── Live-режим ─────────────────────────────────────────────
			group('settings.groups.live', [
				{
					name: t('settings.live.enable.name'),
					desc: t('settings.live.enable.desc'),
					render: (setting) => {
						setting.addToggle(tog => tog
							.setValue(this.plugin.settings.enableLiveMode)
							.onChange((v) => {
								this.plugin.settings.enableLiveMode = v;
								void this.plugin.saveSettings().then(() => this.plugin.updateStatusBar());
							}));
					}
				},
				{
					name: t('settings.live.triggers.name'),
					desc: t('settings.live.triggers.desc'),
					render: (setting) => {
						setting.addText(tx => tx
							.setPlaceholder(' .,!?;:…—–"»)]}')
							.setValue(this.plugin.settings.liveTriggerChars)
							.onChange((v) => {
								this.plugin.settings.liveTriggerChars = v.length > 0 ? v : ' ';
								void this.plugin.saveSettings();
							}));
					}
				}
			]),
			// ─── Вставка ────────────────────────────────────────────────
			group('settings.groups.paste', [
				toggle('enablePasteTypograph', 'settings.paste.enable.name', 'settings.paste.enable.desc')
			]),
			// ─── Дополнительно ──────────────────────────────────────────
			group('settings.groups.advanced', [
				toggle('enableCustomReplacements', `${ad}.customReplacements.name`, `${ad}.customReplacements.desc`),
				{
					name: t(`${ad}.rules.name`),
					desc: t(`${ad}.rules.desc`),
					control: {
						type: 'textarea',
						key: 'customReplacements',
						rows: 6,
						placeholder: t(`${ad}.rules.placeholder`),
						disabled: () => !this.plugin.settings.enableCustomReplacements
					}
				},
				{
					name: t(`${ad}.format.name`),
					desc: t(this.plugin.settings.useUnicodeEntities
						? `${ad}.format.descUnicode`
						: `${ad}.format.descHtml`),
					render: (setting) => {
						setting.addToggle(tg => tg
							.setValue(this.plugin.settings.useUnicodeEntities)
							.onChange((v) => {
								this.plugin.settings.useUnicodeEntities = v;
								void this.plugin.saveSettings();
								new Notice(v ? t('notices.formatUnicode') : t('notices.formatHtml'));
								this.update();
							}));
					}
				},
				toggle('showPreview', `${ad}.preview.name`, `${ad}.preview.desc`)
			])
		];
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
		const row = containerEl.createDiv({ cls: 'rutypograph-presets' });

		for (const p of PRESETS) {
			const btn = row.createEl('button', { text: t(p.nameKey) });
			btn.setAttribute('title', t(p.tooltipKey));
			btn.addEventListener('click', () => {
				void this.applyPreset(p.id, p.nameKey);
			});
		}
	}

	/** Применяет пресет и перерисовывает вкладку (async запускается через void). */
	private async applyPreset(id: string, nameKey: string): Promise<void> {
		Object.assign(this.plugin.settings, this.getPresetValues(id));
		await this.plugin.saveSettings();
		new Notice(t('notices.presetApplied', { name: t(nameKey) }));
		this.display();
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
			Object.fromEntries(allKeys.map(k => [k, v]));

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
