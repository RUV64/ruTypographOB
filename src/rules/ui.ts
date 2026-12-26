/**
 * Генерация настроек из реестра правил (RFC 0001).
 *
 * Секции настроек смешивают инлайновые (`RULES`) и структурные (`STRUCTURAL_RULES`)
 * правила: секция каждого правила — `uiSection` (или `group` для инлайновых).
 * Подзаголовки (`subgroup`) применяются внутри секции (например, «Структура»).
 */
import type { Setting, SettingDefinition } from 'obsidian';
import { t } from '../i18n';
import { RULES, STRUCTURAL_RULES } from './registry';
import type { RuleDefinition, RuleGroup } from './types';

/**
 * Настройка правила с идентификатором справки.
 * `helpId` позволяет settings-tab прикрепить значок «?» к каждому параметру.
 */
export type RuleSettingDefinition = SettingDefinition & { helpId?: string };

/** Порядок секций настроек (совпадает с целевым UI). */
export const SETTINGS_SECTION_ORDER: readonly string[] = [
	'hyphens', 'spacesAndJoins', 'symbols', 'typos', 'numbers', 'quotesAndDashes',
	'spacesAndLines', 'structure'
];

/** Ключ заголовка секции в локалях. */
export const SECTION_HEADING_KEY: Record<string, string> = {
	hyphens: 'settings.groups.hyphens',
	spacesAndJoins: 'settings.groups.spacesAndJoins',
	symbols: 'settings.groups.symbols',
	typos: 'settings.groups.typos',
	numbers: 'settings.groups.numbers',
	quotesAndDashes: 'settings.groups.quotesAndDashes',
	spacesAndLines: 'settings.groups.spacesAndLines',
	structure: 'settings.groups.structure'
};

/** Секция правила: явная (`uiSection`) или его группа (для инлайновых). */
function sectionOf(rule: RuleDefinition): string {
	return rule.uiSection ?? rule.group;
}

/** Правила секции (инлайновые + структурные) в порядке отображения. */
export function rulesForSection(section: string): RuleDefinition[] {
	return [...RULES, ...STRUCTURAL_RULES]
		.map((rule, index) => ({ rule, index }))
		.filter(({ rule }) => sectionOf(rule) === section)
		.sort((a, b) => (a.rule.uiOrder ?? a.index) - (b.rule.uiOrder ?? b.index))
		.map(({ rule }) => rule);
}

/** Параметры правила (слайдер/дропдаун) в виде декларативных настроек. */
function optionItems(rule: RuleDefinition): RuleSettingDefinition[] {
	const items: RuleSettingDefinition[] = [];
	for (const option of rule.options ?? []) {
		if (option.control.type === 'slider') {
			items.push({
				name: t(option.nameKey),
				desc: t(option.descriptionKey),
				control: {
					type: 'slider',
					key: option.key,
					min: option.control.min,
					max: option.control.max,
					step: option.control.step
				},
				helpId: rule.id
			});
		} else if (option.control.type === 'dropdown') {
			const labels = Object.fromEntries(
				Object.entries(option.control.options).map(([value, labelKey]) => [value, t(labelKey)])
			);
			items.push({
				name: t(option.nameKey),
				desc: t(option.descriptionKey),
				control: { type: 'dropdown', key: option.key, options: labels },
				helpId: rule.id
			});
		} else if (option.control.type === 'text') {
			items.push({
				name: t(option.nameKey),
				desc: t(option.descriptionKey),
				control: { type: 'text', key: option.key, placeholder: option.control.placeholder },
				helpId: rule.id
			});
		}
	}
	return items;
}

/** Элементы секции: подзаголовки подгрупп, тумблеры, затем параметры правил. */
export function settingItemsForSection(section: string): RuleSettingDefinition[] {
	const rules = rulesForSection(section);

	// Группируем подряд идущие правила одной подгруппы (порядок сохраняем).
	const groups: Array<{ subgroup?: string; rules: RuleDefinition[] }> = [];
	for (const rule of rules) {
		const last = groups[groups.length - 1];
		if (last && last.subgroup === rule.subgroup) last.rules.push(rule);
		else groups.push({ subgroup: rule.subgroup, rules: [rule] });
	}

	const out: RuleSettingDefinition[] = [];
	for (const group of groups) {
		if (group.subgroup) {
			out.push({
				name: t(group.subgroup),
				render: (setting: Setting) => { setting.setHeading(); }
			});
		}
		for (const rule of group.rules) {
			const key = rule.toggleKey ?? rule.enabledKey;
			if (!key) continue;
			out.push({
				name: t(rule.titleKey ?? rule.name),
				desc: rule.descriptionKey ? t(rule.descriptionKey) : undefined,
				control: { type: 'toggle', key: String(key) },
				helpId: rule.id
			});
		}
		for (const rule of group.rules) out.push(...optionItems(rule));
	}
	return out;
}

/** Группа правила (для документации/совместимости). */
export function rulesForGroup(group: RuleGroup): RuleDefinition[] {
	return rulesForSection(group);
}
