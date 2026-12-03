/**
 * Модалка со справкой по правилам группы (RFC 0001, Фаза 2b).
 *
 * Текст берётся из src/rules/help.ts (ru/en, с fallback на en).
 */
import { App, Modal } from 'obsidian';
import { getLocale } from '../i18n';
import { getRuleHelp } from '../rules/help';
import type { RuleDefinition } from '../rules/types';

export class RuleHelpModal extends Modal {
	constructor(
		app: App,
		private title: string,
		private rules: readonly RuleDefinition[]
	) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.createEl('h2', { text: this.title });

		const list = contentEl.createEl('ul');
		for (const rule of this.rules) {
			const help = getRuleHelp(rule.id, getLocale());
			if (!help) continue;
			const item = list.createEl('li');
			item.createEl('strong', { text: rule.name });
			item.createEl('div', { text: help, cls: 'setting-item-description' });
		}
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
