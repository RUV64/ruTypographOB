import { App, Modal } from 'obsidian';

/**
 * Простая модалка подтверждения для деструктивных действий.
 * Используется командой «Убрать всё».
 */
export class ConfirmModal extends Modal {
	constructor(
		app: App,
		private title: string,
		private message: string,
		private confirmLabel: string,
		private onConfirm: () => void
	) {
		super(app);
	}

	onOpen() {
		const { contentEl } = this;
		contentEl.createEl('h2', { text: this.title });
		contentEl.createEl('p', { text: this.message });

		const btnRow = contentEl.createEl('div');
		btnRow.style.display = 'flex';
		btnRow.style.gap = '8px';
		btnRow.style.justifyContent = 'flex-end';
		btnRow.style.marginTop = '16px';

		const okBtn = btnRow.createEl('button', { text: this.confirmLabel, cls: 'mod-warning' });
		okBtn.addEventListener('click', () => {
			this.onConfirm();
			this.close();
		});

		const cancelBtn = btnRow.createEl('button', { text: 'Отмена' });
		cancelBtn.addEventListener('click', () => this.close());
	}

	onClose() {
		this.contentEl.empty();
	}
}
