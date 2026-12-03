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
import { yoDictionaryUrl } from './constants';
import { t, detectLocale, nativeName, type LanguageSetting } from './i18n';
import { ruleItemsForGroup, rulesForGroup, RULE_GROUP_ORDER, RULE_GROUP_HEADING_KEY } from './rules/ui';
import { RuleHelpModal } from './modals/rules-help';
import type { RuleGroup } from './rules/types';
import { getPresetValues } from './rules/presets';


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

		// Группа правил со кнопкой «?» — открывает справку по правилам группы.
		const groupWithHelp = (
			headingKey: string,
			ruleGroup: RuleGroup,
			items: SettingGroupItem[]
		): SettingDefinitionGroup => ({
			type: 'group',
			heading: t(headingKey),
			items,
			extraButtons: [
				(btn) => {
					btn.setIcon('help-circle');
					btn.setTooltip(t('settings.rules.helpTooltip'));
					btn.onClick(() => {
						new RuleHelpModal(this.app, t(headingKey), rulesForGroup(ruleGroup)).open();
					});
				}
			]
		});

		const statusText = (): string => {
			const s = this.plugin.yoStatus;
			if (s.source === 'file') return t('settings.yo.statusFile', { count: s.count, path: s.path });
			if (s.source === 'builtin') return t('settings.yo.statusBuiltin', { count: s.count });
			return t('settings.yo.statusError', { error: s.error ?? '', path: s.path });
		};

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
			// ─── Группы правил (генерируются из реестра) ────────────────
			...RULE_GROUP_ORDER.map((g) =>
				groupWithHelp(RULE_GROUP_HEADING_KEY[g], g, ruleItemsForGroup(g, this.plugin.settings))
			),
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
				...ruleItemsForGroup('advanced', this.plugin.settings),
				{
					name: t(`${ad}.rules.name`),
					desc: t(`${ad}.rules.desc`),
					control: {
						type: 'textarea',
						key: 'customRulesText',
						rows: 6,
						placeholder: t(`${ad}.rules.placeholder`)
					}
				},
				{
					name: t(`${ad}.protected.name`),
					desc: t(`${ad}.protected.desc`),
					control: {
						type: 'textarea',
						key: 'protectedPhrasesText',
						rows: 4,
						placeholder: t(`${ad}.protected.placeholder`)
					}
				},
				{
					name: t(`${ad}.yoWords.name`),
					desc: t(`${ad}.yoWords.desc`),
					control: {
						type: 'textarea',
						key: 'yoWordsText',
						rows: 4,
						placeholder: t(`${ad}.yoWords.placeholder`)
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
		Object.assign(this.plugin.settings, getPresetValues(id));
		await this.plugin.saveSettings();
		new Notice(t('notices.presetApplied', { name: t(nameKey) }));
		this.update();
	}

}
