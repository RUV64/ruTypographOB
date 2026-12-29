/**
 * Отчёт «что изменит ёфикатор» (релиз 3.0, §4/§7).
 *
 * Диагностика без изменения текста: показывает список слов, которые ёфикатор
 * заменил бы в текущей заметке (или выделении).
 */
import { App, Modal } from 'obsidian';
import { t } from './i18n';

export interface YoChange {
	from: string;
	to: string;
}

const MAX_ROWS = 300;

export class YoReportModal extends Modal {
	constructor(app: App, private changes: readonly YoChange[]) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass('rutypograph-yo-report');

		contentEl.createEl('h2', { text: t('yoReport.title', { count: this.changes.length }) });

		if (this.changes.length === 0) {
			contentEl.createEl('p', { text: t('yoReport.empty') });
		} else {
			const list = contentEl.createEl('ul', { cls: 'rutypograph-long-list' });
			for (const change of this.changes.slice(0, MAX_ROWS)) {
				list.createEl('li', { text: `${change.from} → ${change.to}` });
			}
			if (this.changes.length > MAX_ROWS) {
				contentEl.createEl('p', { text: t('yoReport.more', { n: this.changes.length - MAX_ROWS }) });
			}
		}

		const row = contentEl.createDiv({ cls: 'rutypograph-btn-row' });
		const ok = row.createEl('button', { text: t('yoReport.close'), cls: 'mod-cta' });
		ok.addEventListener('click', () => this.close());
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
