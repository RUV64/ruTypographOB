/**
 * Отчёт пакетной обработки (Фаза 7): предпросмотр или результат + откат.
 */
import { App, Modal } from 'obsidian';
import { t } from '../i18n';
import type { BatchReport } from './types';

const MAX_FILES = 50;

export class FolderBatchReportModal extends Modal {
	constructor(
		app: App,
		private report: BatchReport,
		private kind: 'preview' | 'applied',
		private onApply: (() => void) | null,
		private onRollback: (() => void) | null
	) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.createEl('h2', {
			text: this.kind === 'preview'
				? t('batch.report.previewTitle', { changed: this.report.changed, scanned: this.report.scanned })
				: t('batch.report.appliedTitle', { changed: this.report.changed })
		});
		contentEl.createEl('p', { cls: 'setting-item-description', text: t('batch.report.folder', { folder: this.report.folder }) });

		const changedFiles = this.report.files.filter((f) => f.changed);
		if (changedFiles.length > 0) {
			contentEl.createEl('h3', { text: t('batch.report.filesTitle', { n: changedFiles.length }) });
			const ul = contentEl.createEl('ul');
			for (const file of changedFiles.slice(0, MAX_FILES)) {
				ul.createEl('li', { text: `${file.path} — ${file.count}` });
			}
			if (changedFiles.length > MAX_FILES) {
				contentEl.createEl('p', { text: t('batch.report.moreFiles', { n: changedFiles.length - MAX_FILES }) });
			}
		}

		const errors = this.report.files.filter((f) => f.error);
		if (errors.length > 0) {
			contentEl.createEl('h3', { text: t('batch.report.errorsTitle', { n: errors.length }) });
			const ul = contentEl.createEl('ul');
			for (const file of errors.slice(0, MAX_FILES)) ul.createEl('li', { text: `${file.path}: ${file.error}` });
		}

		const row = contentEl.createDiv({ cls: 'rutypograph-btn-row' });
		if (this.kind === 'preview' && this.onApply) {
			const apply = row.createEl('button', { text: t('batch.report.apply'), cls: 'mod-cta' });
			apply.addEventListener('click', () => { this.close(); this.onApply?.(); });
		}
		if (this.kind === 'applied' && this.onRollback) {
			const rollback = row.createEl('button', { text: t('batch.report.rollback') });
			rollback.addEventListener('click', () => { this.close(); this.onRollback?.(); });
		}
		const close = row.createEl('button', { text: t('batch.report.close') });
		close.addEventListener('click', () => this.close());
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
