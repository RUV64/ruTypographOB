/**
 * Модалка подтверждения для деструктивных действий.
 *
 * Используется командой «Убрать все типографские символы»:
 * удаление &nbsp;/\u00A0 из файла необратимо (кроме Ctrl+Z),
 * и затрагивает даже символы, вставленные пользователем вручную.
 *
 * Параметры:
 *   app           — Obsidian App
 *   title         — заголовок («Убрать все типографские символы?»)
 *   message       — описание последствий (что именно будет удалено)
 *   confirmLabel  — текст подтверждающей кнопки
 *   cancelLabel   — текст кнопки отмены
 *   onConfirm     — callback при подтверждении
 *
 * Параметры title/message/confirmLabel/cancelLabel передаются
 * из typography.ts через t() — модалка сама не знает про локализацию.
 */
import { App, Modal } from 'obsidian';

export class ConfirmModal extends Modal {
	constructor(
		app: App,
		private title: string,
		private message: string,
		private confirmLabel: string,
		private cancelLabel: string,
		private onConfirm: () => void
	) {
		super(app);
	}

	onOpen() {
		const { contentEl } = this;
		contentEl.createEl('h2', { text: this.title });
		contentEl.createEl('p', { text: this.message });

		const btnRow = contentEl.createEl('div');
		btnRow.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;margin-top:16px';

		// mod-warning — оранжевая/красная кнопка, визуально
		// указывает на деструктивное действие.
		const okBtn = btnRow.createEl('button', { text: this.confirmLabel, cls: 'mod-warning' });
		okBtn.addEventListener('click', () => {
			this.onConfirm();
			this.close();
		});

		const cancelBtn = btnRow.createEl('button', { text: this.cancelLabel });
		cancelBtn.addEventListener('click', () => this.close());
	}

	onClose() {
		this.contentEl.empty();
	}
}
