/**
 * Отчёт-диагностика типографики (релиз 3.0, §7).
 *
 * Показывает, сколько замен сделало бы каждое правило, не изменяя текст.
 */
import { App, Modal } from 'obsidian';
import { t } from '../i18n';
import type { StatEntry } from '../types';

export class DiagnosticsModal extends Modal {
	constructor(app: App, private stats: readonly StatEntry[]) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass('rutypograph-diagnostics');

		contentEl.createEl('h2', { text: t('diagnostics.title') });

		const total = this.stats.reduce((sum, entry) => sum + entry.count, 0);
		if (this.stats.length === 0) {
			contentEl.createEl('p', { text: t('diagnostics.empty') });
		} else {
			contentEl.createEl('p', { text: t('diagnostics.total', { total }) });
			const list = contentEl.createEl('ul', { cls: 'rutypograph-long-list' });
			for (const entry of this.stats) {
				list.createEl('li', { text: `${entry.name}: ${entry.count}` });
			}
		}

		contentEl.createEl('p', { cls: 'setting-item-description', text: t('diagnostics.hint') });

		const row = contentEl.createDiv({ cls: 'rutypograph-btn-row' });
		const close = row.createEl('button', { text: t('diagnostics.close'), cls: 'mod-cta' });
		close.addEventListener('click', () => this.close());
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
