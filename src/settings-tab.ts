/**
 * Вкладка настроек плагина.
 *
 * Архитектура:
 *   • Настройки описываются декларативно в getSettingDefinitions();
 *     Obsidian 1.13+ рендерит контролы, сохраняет значения и индексирует их в
 *     поиске. На более старых версиях (в т.ч. мобильных) вкладку строит
 *     императивный фолбэк display() из того же списка определений.
 *   • У каждого параметра — значок «?» из `desc`: по клику открывается справка
 *     именно по этому параметру (src/rules/help.ts).
 *   • Группы правил сворачиваются: кнопка-шеврон в заголовке группы и клик по
 *     её названию. Состояние переживает перерисовку (модульный `expandedGroups`).
 *   • Все строки — через t() из i18n.
 *   • Пресеты — 4 кнопки над группами, применение → saveSettings + refresh().
 */
import {
	App, Notice, PluginSettingTab, Setting, requireApiVersion,
	type ButtonComponent, type ExtraButtonComponent,
	type SettingDefinition, type SettingDefinitionGroup, type SettingDefinitionItem, type SettingGroupItem
} from 'obsidian';
import type RuTypographOBPlugin from '../main';
import type { RushyfenSettings } from './types';
import { yoDictionaryUrl } from './constants';
import { t, detectLocale, getLocale, nativeName } from './i18n';
import { SETTINGS_SECTION_ORDER, SECTION_HEADING_KEY, settingItemsForSection, type RuleSettingDefinition } from './rules/ui';
import { HelpModal } from './modals/help';
import { ProfilesModal } from './modals/profiles';
import { getHelpEntry } from './rules/help';
import type { PresetId } from './rules/types';
import { getPresetValues } from './rules/presets';
import { isLanguageSetting } from './utils/validation';


/** Пресеты настроек (id + ключи локализации). Тип `PresetId` ловит опечатки. */
const PRESETS: ReadonlyArray<{ id: PresetId; nameKey: string; tooltipKey: string }> = [
	{ id: 'strict', nameKey: 'settings.presets.strict', tooltipKey: 'settings.presets.strict.tooltip' },
	{ id: 'soft', nameKey: 'settings.presets.soft', tooltipKey: 'settings.presets.soft.tooltip' },
	{ id: 'publishing', nameKey: 'settings.presets.publishing', tooltipKey: 'settings.presets.publishing.tooltip' },
	{ id: 'hyphens-only', nameKey: 'settings.presets.hyphensOnly', tooltipKey: 'settings.presets.hyphensOnly.tooltip' }
];

/**
 * Развёрнутые группы. Живёт на уровне модуля (не экземпляра), чтобы Obsidian
 * переживал перерисовку вкладки (смена языка → update()): раскрытые группы
 * не должны схлопываться. По умолчанию все группы свёрнуты.
 */
const expandedGroups = new Set<string>();

/**
 * Внутренние DOM-классы Obsidian (НЕ публичный API — могут переименоваться).
 * Держим их в одном месте, чтобы правка при смене разметки была точечной.
 * Сворачивание опирается на собственный класс группы `.rutypograph-collapsible`
 * (задаётся через `cls` в collapsibleGroup), а к внутренним классам обращается
 * только для заголовка группы.
 */
const OBSIDIAN_SETTING_HEADING = '.setting-item-heading';
const OBSIDIAN_SETTING_NAME = '.setting-item-name';

/**
 * Подмножество декларативных определений, которое рендерит императивный
 * фолбэк для Obsidian < 1.13. Использует тот же список определений, что
 * и `getSettingDefinitions()` — без дублирования описаний настроек.
 */
interface FallbackControl {
	type: 'toggle' | 'dropdown' | 'slider' | 'text' | 'textArea';
	key: string;
	options?: Record<string, string>;
	min?: number;
	max?: number;
	step?: number;
	placeholder?: string;
}

interface FallbackItem {
	name?: string;
	desc?: string | DocumentFragment;
	heading?: string;
	cls?: string;
	id?: string;
	type?: 'group' | 'list';
	items?: FallbackItem[];
	extraButtons?: Array<(btn: ExtraButtonComponent) => unknown>;
	render?: (setting: Setting) => void;
	control?: FallbackControl;
}

export class RushyfenSettingTab extends PluginSettingTab {
	plugin: RuTypographOBPlugin;
	private helpWired = false;

	constructor(app: App, plugin: RuTypographOBPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	/**
	 * Декларативные настройки (Obsidian 1.13+): Obsidian сам рендерит контролы,
	 * сохраняет значения и индексирует их в поиске.
	 *
	 * Источник истины для обеих веток рендера: на 1.13+ Obsidian вызывает этот
	 * метод, на более старых версиях `display()` строит вкладку из того же
	 * массива. Списки синхронизированы по построению, дублировать описания не нужно.
	 */
	getSettingDefinitions(): SettingDefinitionItem[] {
		this.ensureHelpDelegation();
		const g = 'settings.groups';
		const ad = 'settings.advanced';

		const statusText = (): string => {
			const s = this.plugin.yoStatus;
			if (s.source === 'file') return t('settings.yo.statusFile', { count: s.count, path: s.path });
			if (s.source === 'builtin') return t('settings.yo.statusBuiltin', { count: s.count });
			return t('settings.yo.statusError', { error: s.error ?? '', path: s.path });
		};

		/** Настройка-переключатель с подсказкой. */
		const toggle = (key: string, nameKey: string, descKey: string, helpId?: string): SettingDefinition =>
			this.withHelp({ name: t(nameKey), desc: t(descKey), control: { type: 'toggle', key } }, helpId);

		/** Секция правил из реестра со значками «?» у каждого параметра. */
		const sectionItems = (section: string): SettingGroupItem[] =>
			settingItemsForSection(section).map(
				(item: RuleSettingDefinition) => this.withHelp(item, item.helpId)
			);

		return [
			// ─── Заголовок вкладки с версией ────────────────────────────
			{
				name: t('settings.titleVersion', { version: this.plugin.manifest.version }),
				render: (setting) => { setting.setHeading(); }
			},
			// ─── Язык ───────────────────────────────────────────────────
			this.withHelp({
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
							if (!isLanguageSetting(v)) return;
							this.plugin.settings.language = v;
							void this.plugin.saveSettings()
								.then(() => this.plugin.refreshLocale())
								.then(() => this.refresh());
						}));
				}
			}, 'setting.language'),

			// ─── Пресеты ────────────────────────────────────────────────
			this.withHelp({
				name: t('settings.presets.heading'),
				render: (setting) => {
					const row = setting.controlEl.createDiv({ cls: 'rutypograph-presets' });
					for (const pr of PRESETS) {
						const btn = row.createEl('button', { text: t(pr.nameKey) });
						btn.setAttribute('title', t(pr.tooltipKey));
						btn.addEventListener('click', () => { void this.applyPreset(pr.id, pr.nameKey); });
					}
				}
			}, 'setting.presets'),

			// ─── Секции правил (из реестра, смешивают inline и структурные) ─
			...SETTINGS_SECTION_ORDER.map((section) =>
				this.collapsibleGroup(section, SECTION_HEADING_KEY[section], sectionItems(section))
			),

			// ─── Ёфикатор ───────────────────────────────────────────────
			this.collapsibleGroup('yo', `${g}.yo`, [
				this.withHelp({
					name: t('settings.yo.enable.name'),
					desc: t('settings.yo.enable.desc'),
					render: (setting) => {
						setting.addToggle(tog => tog
							.setValue(this.plugin.settings.enableYo)
							.onChange((v) => {
								this.plugin.settings.enableYo = v;
								void this.plugin.saveSettings()
									.then(() => this.plugin.reloadYoDictionary(false))
									.then(() => this.refresh());
							}));
					}
				}, 'yo'),
				this.withHelp({
					name: t('settings.yo.context.name'),
					desc: t('settings.yo.context.desc'),
					render: (setting) => {
						setting.addToggle(tog => tog
							.setValue(this.plugin.settings.enableYoContext)
							.onChange((v) => {
								this.plugin.settings.enableYoContext = v;
								void this.plugin.saveSettings();
							}));
					}
				}, 'yoContext'),
				this.withHelp({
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
									.then(() => this.refresh());
							}));
					}
				}, 'setting.yo.download'),
				this.withHelp({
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
				}, 'setting.yo.url'),
				this.withHelp({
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
				}, 'setting.yo.path'),
				this.withHelp({
					name: t('settings.yo.reload.name'),
					desc: t('settings.yo.reload.desc'),
					render: (setting) => {
						setting.addButton(btn => btn
							.setButtonText(t('settings.yo.reload.button'))
							.onClick(() => { void this.plugin.reloadYoDictionary(true).then(() => this.refresh()); }));
						setting.addButton(btn => {
							btn.setButtonText(t('settings.yo.remove.button'));
							this.markDestructive(btn);
							btn.onClick(() => { void this.plugin.removeYoDictionary().then(() => this.refresh()); });
						});
					}
				}, 'setting.yo.reload'),
				this.withHelp({ name: t('settings.yo.status.name'), desc: statusText() }, 'setting.yo.status')
			]),

			// ─── Live-режим ─────────────────────────────────────────────
			this.collapsibleGroup('live', `${g}.live`, [
				this.withHelp({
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
				}, 'setting.live.enable'),
				this.withHelp({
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
				}, 'setting.live.triggers'),
				this.withHelp({
					name: t('settings.live.decorations.name'),
					desc: t('settings.live.decorations.desc'),
					render: (setting) => {
						setting.addToggle(tog => tog
							.setValue(this.plugin.settings.enableLiveDecorations)
							.onChange((v) => {
								this.plugin.settings.enableLiveDecorations = v;
								void this.plugin.saveSettings();
								this.plugin.applyLiveDecorations();
							}));
					}
				}, 'setting.live.decorations'),
				this.withHelp({
					name: t('settings.live.hints.name'),
					desc: t('settings.live.hints.desc'),
					render: (setting) => {
						setting.addToggle(tog => tog
							.setValue(this.plugin.settings.enableLiveHints)
							.onChange((v) => {
								this.plugin.settings.enableLiveHints = v;
								void this.plugin.saveSettings();
								this.plugin.applyLiveHints();
							}));
					}
				}, 'setting.live.hints')
			]),

			// ─── Вставка ────────────────────────────────────────────────
			this.collapsibleGroup('paste', `${g}.paste`, [
				toggle('enablePasteTypograph', 'settings.paste.enable.name', 'settings.paste.enable.desc', 'setting.paste.enable'),
				toggle('enablePasteCleanup', 'settings.paste.cleanup.name', 'settings.paste.cleanup.desc', 'setting.paste.cleanup'),
				toggle('pasteRespectOtherPlugins', 'settings.paste.respectOthers.name', 'settings.paste.respectOthers.desc', 'setting.paste.respectOthers')
			]),

			// ─── Дополнительно ──────────────────────────────────────────
			this.collapsibleGroup('advanced', `${g}.advanced`, [
				this.withHelp({
					name: t(`${ad}.frontmatterProfiles.name`),
					desc: t(`${ad}.frontmatterProfiles.desc`),
					render: (setting) => {
						setting.addToggle((tg) => tg
							.setValue(this.plugin.settings.enableFrontmatterProfiles)
							.onChange((v) => {
								this.plugin.settings.enableFrontmatterProfiles = v;
								void this.plugin.saveSettings();
							}));
					}
				}, 'setting.advanced.frontmatterProfiles'),
				this.subTextArea('customProfilesJson', `${ad}.customProfiles.name`, `${ad}.customProfiles.desc`, 5, t(`${ad}.customProfiles.placeholder`), 'setting.advanced.customProfiles'),
				this.withHelp({
					name: t(`${ad}.profilesManager.name`),
					desc: t(`${ad}.profilesManager.desc`),
					render: (setting) => {
						setting.settingEl.addClass('rutypograph-subsetting');
						setting.addButton(btn => btn
							.setButtonText(t('profiles.manage'))
							.onClick(() => {
								new ProfilesModal(
									this.app,
									() => this.plugin.settings.customProfilesJson,
									(json) => { this.plugin.settings.customProfilesJson = json; void this.plugin.saveSettings(); },
									() => this.plugin.settings,
									() => this.refresh()
								).open();
							}));
					}
				}, 'setting.advanced.profilesManager'),
				this.subTextArea('folderProfilesJson', `${ad}.folderProfiles.name`, `${ad}.folderProfiles.desc`, 4, t(`${ad}.folderProfiles.placeholder`), 'setting.advanced.folderProfiles'),
				this.subTextArea('tagProfilesJson', `${ad}.tagProfiles.name`, `${ad}.tagProfiles.desc`, 4, t(`${ad}.tagProfiles.placeholder`), 'setting.advanced.tagProfiles'),
				this.subTextArea('nbHyphenList', `${ad}.nbHyphenList.name`, `${ad}.nbHyphenList.desc`, 4, t(`${ad}.nbHyphenList.placeholder`), 'setting.advanced.nbHyphenList'),
				...sectionItems('advanced'),
				this.subTextArea('customRulesText', `${ad}.rules.name`, `${ad}.rules.desc`, 6, t(`${ad}.rules.placeholder`), 'setting.advanced.rules'),
				this.subTextArea('protectedPhrasesText', `${ad}.protected.name`, `${ad}.protected.desc`, 4, t(`${ad}.protected.placeholder`), 'setting.advanced.protected'),
				this.subTextArea('yoWordsText', `${ad}.yoWords.name`, `${ad}.yoWords.desc`, 4, t(`${ad}.yoWords.placeholder`), 'setting.advanced.yoWords'),
				this.withHelp({
					name: t(`${ad}.format.name`),
					desc: t(this.plugin.settings.useUnicodeEntities
						? `${ad}.format.descUnicode`
						: `${ad}.format.descHtml`),
					render: (setting) => {
						setting.settingEl.addClass('rutypograph-subsetting');
						setting.addToggle(tg => tg
							.setValue(this.plugin.settings.useUnicodeEntities)
							.onChange((v) => {
								this.plugin.settings.useUnicodeEntities = v;
								void this.plugin.saveSettings();
								new Notice(v ? t('notices.formatUnicode') : t('notices.formatHtml'));
								this.refresh();
							}));
					}
				}, 'setting.advanced.format'),
				this.subToggle('showPreview', `${ad}.preview.name`, `${ad}.preview.desc`, 'setting.advanced.preview')
			])
		];
	}

	/**
	 * Императивный рендер для Obsidian < 1.13 (актуально для мобильных сборок,
	 * где декларативные настройки недоступны и вкладка иначе остаётся пустой).
	 * На 1.13+ Obsidian рендерит `getSettingDefinitions()` сам и не вызывает
	 * `display()`. Оба пути строятся из одного и того же списка определений.
	 */
	display(): void {
		this.containerEl.empty();
		this.ensureHelpDelegation();
		this.renderFallbackItems(
			this.containerEl,
			this.getSettingDefinitions() as unknown as FallbackItem[]
		);
	}

	/** Обновляет вкладку на 1.13+ (`update`) или перерисовывает фолбэк на старых. */
	refresh(): void {
		if (requireApiVersion('1.13.0')) this.update();
		else this.display();
	}

	/** `setDestructive` появился в 1.13; на старых версиях кнопка остаётся обычной. */
	private markDestructive(btn: ButtonComponent): void {
		if (typeof btn.setDestructive === 'function') btn.setDestructive();
	}

	private renderFallbackItems(container: HTMLElement, items: FallbackItem[]): void {
		for (const item of items) {
			if (item.type === 'group' || item.type === 'list') this.renderFallbackGroup(container, item);
			else this.renderFallbackSetting(container, item);
		}
	}

	private renderFallbackGroup(container: HTMLElement, group: FallbackItem): void {
		const groupEl = container.createDiv({ cls: group.cls ?? '' });
		const id = group.id ?? group.heading ?? '';
		new Setting(groupEl)
			.setName(group.heading ?? '')
			.setHeading()
			.addExtraButton((btn) => this.wireCollapse(btn, id));
		const body = groupEl.createDiv({ cls: 'rutypograph-collapsible-body' });
		this.renderFallbackItems(body, group.items ?? []);
	}

	private renderFallbackSetting(container: HTMLElement, item: FallbackItem): void {
		const setting = new Setting(container).setName(item.name ?? '');
		if (item.desc) setting.setDesc(item.desc);
		if (item.render) {
			item.render(setting);
			return;
		}
		const control = item.control;
		if (!control) return;

		const settings = this.plugin.settings as unknown as Record<string, unknown>;
		const save = (value: unknown): void => {
			settings[control.key] = value;
			void this.plugin.saveSettings();
		};
		const current = settings[control.key];

		switch (control.type) {
			case 'toggle':
				setting.addToggle((tg) => tg.setValue(Boolean(current)).onChange(save));
				break;
			case 'dropdown':
				setting.addDropdown((dd) => {
					for (const [value, label] of Object.entries(control.options ?? {})) dd.addOption(value, label);
					dd.setValue(String(current ?? '')).onChange(save);
				});
				break;
			case 'slider':
				setting.addSlider((sl) => sl
					.setLimits(control.min ?? 0, control.max ?? 100, control.step ?? 1)
					.setValue(Number(current ?? 0))
					.onChange(save));
				break;
			case 'text':
				setting.addText((tx) => tx
					.setPlaceholder(control.placeholder ?? '')
					.setValue(String(current ?? ''))
					.onChange(save));
				break;
			case 'textArea':
				setting.addTextArea((ta) => ta
					.setPlaceholder(control.placeholder ?? '')
					.setValue(String(current ?? ''))
					.onChange(save));
				break;
		}
	}

	/** Подпункт-переключатель: ручной рендер с визуальным отступом. */
	private subToggle(key: keyof RushyfenSettings, nameKey: string, descKey: string, helpId?: string): SettingDefinition {
		return this.withHelp({
			name: t(nameKey),
			desc: t(descKey),
			render: (setting) => {
				setting.settingEl.addClass('rutypograph-subsetting');
				setting.addToggle((tg) => tg
					.setValue(Boolean(this.plugin.settings[key]))
					.onChange((v) => {
						(this.plugin.settings as unknown as Record<string, unknown>)[key] = v;
						void this.plugin.saveSettings();
					}));
			}
		}, helpId);
	}

	/** Подпункт-текстовое поле: ручной рендер с визуальным отступом. */
	private subTextArea(
		key: keyof RushyfenSettings, nameKey: string, descKey: string,
		rows: number, placeholder: string, helpId?: string
	): SettingDefinition {
		return this.withHelp({
			name: t(nameKey),
			desc: t(descKey),
			render: (setting) => {
				setting.settingEl.addClass('rutypograph-subsetting');
				setting.addTextArea((ta) => {
					ta.inputEl.rows = rows;
					ta.setPlaceholder(placeholder)
						.setValue(String(this.plugin.settings[key] ?? ''))
						.onChange((v) => {
							(this.plugin.settings as unknown as Record<string, unknown>)[key] = v;
							void this.plugin.saveSettings();
						});
				});
			}
		}, helpId);
	}

	/**
	 * Сворачиваемая группа: кнопка-шеврон в заголовке + клик по названию.
	 * Состояние хранится по стабильному `id` (не по переведённому заголовку),
	 * поэтому смена языка не сбрасывает раскрытые группы.
	 *
	 * `id` попадает и в декларативное определение (для Obsidian 1.14+ это
	 * идентификатор настройки среди соседей), и в императивный фолбэк.
	 */
	private collapsibleGroup(id: string, headingKey: string, items: SettingGroupItem[]): SettingDefinitionGroup {
		return {
			type: 'group',
			id,
			heading: t(headingKey),
			cls: 'rutypograph-collapsible',
			items,
			extraButtons: [(btn) => this.wireCollapse(btn, id)]
		};
	}

	private wireCollapse(btn: ExtraButtonComponent, id: string): void {
		// Группа — по своему классу (`cls` из collapsibleGroup), а не по
		// `.setting-group`: так сворачивание не зависит от того, как Obsidian
		// называет контейнеры групп.
		const groupEl = btn.extraSettingsEl.closest('.rutypograph-collapsible');
		// Заголовок — по внутреннему классу Obsidian; если разметку изменят,
		// берём прямой дочерний элемент группы, содержащий кнопку.
		let headerEl: Element | null = groupEl?.querySelector(OBSIDIAN_SETTING_HEADING) ?? null;
		if (!headerEl && groupEl) {
			headerEl = Array.from(groupEl.children).find((c) => c.contains(btn.extraSettingsEl)) ?? null;
		}
		const nameEl = headerEl?.querySelector(OBSIDIAN_SETTING_NAME) ?? null;

		const apply = (): void => {
			const collapsed = !expandedGroups.has(id);
			groupEl?.toggleClass('is-collapsed', collapsed);
			btn.setIcon(collapsed ? 'chevron-right' : 'chevron-down');
			btn.setTooltip(collapsed ? t('settings.group.expand') : t('settings.group.collapse'));
		};
		const toggle = (): void => {
			if (expandedGroups.has(id)) expandedGroups.delete(id);
			else expandedGroups.add(id);
			apply();
		};

		btn.onClick(toggle);
		if (nameEl) {
			nameEl.addClass('rutypograph-group-toggle');
			nameEl.addEventListener('click', toggle);
		}
		apply();
	}

	/**
	 * Добавляет к параметру значок «?»: клик открывает справку по этому
	 * параметру. Текст описания (`desc`) сохраняется.
	 *
	 * Важно: Obsidian клонирует фрагмент описания (`cloneNode`), поэтому
	 * слушатели на самом значке не выживают — используем делегирование
	 * на `containerEl` (см. `ensureHelpDelegation`).
	 */
	private withHelp(def: SettingDefinition, helpId?: string): SettingDefinition {
		if (!helpId) return def;
		const desc = (def as { desc?: string | DocumentFragment }).desc;
		const text = typeof desc === 'string' ? desc : desc?.textContent ?? '';
		return { ...def, desc: this.helpDescription(text, helpId, def.name) };
	}

	private helpDescription(text: string, helpId: string, title: string): DocumentFragment {
		return createFragment((frag) => {
			if (text) frag.appendText(text + ' ');
			frag.createEl('a', {
				cls: 'rutypograph-help-link',
				text: '?',
				attr: {
					role: 'button',
					tabindex: '0',
					'aria-label': t('settings.rules.helpTooltip'),
					'data-help-id': helpId,
					'data-help-title': title
				}
			});
		});
	}

	/** Вешает делегированный обработчик справки один раз на контейнер вкладки. */
	private ensureHelpDelegation(): void {
		if (this.helpWired || !this.containerEl) return;
		this.helpWired = true;
		this.containerEl.addEventListener('click', (evt) => this.onHelpActivate(evt));
		this.containerEl.addEventListener('keydown', (evt) => {
			if (evt.key === 'Enter' || evt.key === ' ') this.onHelpActivate(evt);
		});
	}

	private onHelpActivate(evt: Event): void {
		const link = (evt.target as HTMLElement | null)?.closest('.rutypograph-help-link') as HTMLElement | null;
		if (!link) return;
		const helpId = link.dataset.helpId;
		if (!helpId) return;
		evt.preventDefault();
		evt.stopPropagation();
		const entry = getHelpEntry(helpId, getLocale());
		if (entry) new HelpModal(this.app, link.dataset.helpTitle ?? helpId, entry).open();
	}

	private async applyPreset(id: PresetId, nameKey: string): Promise<void> {
		Object.assign(this.plugin.settings, getPresetValues(id));
		await this.plugin.saveSettings();
		new Notice(t('notices.presetApplied', { name: t(nameKey) }));
		this.refresh();
	}
}
