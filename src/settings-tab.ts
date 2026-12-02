/**
 * Вкладка настроек плагина.
 *
 * Архитектура:
 *   • Настройки описываются декларативно в getSettingDefinitions();
 *     Obsidian рендерит контролы, сохраняет значения и индексирует их в поиске.
 *   • Настройки декларативные (getSettingDefinitions) — Obsidian сам
 *     рендерит контролы, сохраняет значения и индексирует их в поиске.
 *   • Все строки — через t() из i18n.
 *   • Пресеты — 4 кнопки над группами, применение → saveSettings + display().
 */
import {
	App, Notice, PluginSettingTab,
	type SettingDefinition, type SettingDefinitionGroup, type SettingDefinitionItem, type SettingGroupItem
} from 'obsidian';
import type RuTypographOBPlugin from '../main';
import type { RushyfenSettings } from './types';
import { DEFAULT_SETTINGS } from './defaults';
import { yoDictionaryUrl } from './constants';
import { t, detectLocale, nativeName, type LanguageSetting } from './i18n';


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
							.setDestructive()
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

	private async applyPreset(id: string, nameKey: string): Promise<void> {
		Object.assign(this.plugin.settings, this.getPresetValues(id));
		await this.plugin.saveSettings();
		new Notice(t('notices.presetApplied', { name: t(nameKey) }));
		this.update();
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
