/**
 * Модалка прогресса пакетной обработки (Фаза 7) с кнопкой отмены.
 */
import { App, Modal } from 'obsidian';
import { t } from '../i18n';

export class FolderBatchProgressModal extends Modal {
	private labelEl: HTMLElement | null = null;
	private barEl: HTMLElement | null = null;
	private cancelled = false;

	constructor(app: App) {
		super(app);
	}

	get isCancelled(): boolean {
		return this.cancelled;
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.createEl('h2', { text: t('batch.progress.title') });
		this.labelEl = contentEl.createEl('p', { cls: 'setting-item-description', text: '' });
		const bar = contentEl.createDiv({ cls: 'rutypograph-progress' });
		this.barEl = bar.createDiv({ cls: 'rutypograph-progress-fill' });

		const row = contentEl.createDiv({ cls: 'rutypograph-btn-row' });
		const cancel = row.createEl('button', { text: t('batch.progress.cancel') });
		cancel.addEventListener('click', () => { this.cancelled = true; });
	}

	update(done: number, total: number, path: string): void {
		if (this.labelEl) this.labelEl.setText(t('batch.progress.label', { done, total, path }));
		if (this.barEl) this.barEl.style.width = total > 0 ? `${Math.round((done / total) * 100)}%` : '0%';
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
