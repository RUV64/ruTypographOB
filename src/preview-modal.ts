import { App, Modal } from 'obsidian';
import type { StatEntry } from './types';

export class PreviewModal extends Modal {
	constructor(
		app: App,
		private original: string,
		private result: string,
		private stats: StatEntry[],
		private isSelection: boolean,
		private onApply: () => void,
		private onDisablePreview: () => void
	) {
		super(app);
	}

	onOpen() {
		const { contentEl } = this;
		contentEl.empty();

		const total = this.stats.reduce((sum, s) => sum + s.count, 0);
		const context = this.isSelection ? 'выделение' : 'вся заметка';
		contentEl.createEl('h2', {
			text: `Предпросмотр типографики (${context}) — ${total} замен`
		});

		if (this.stats.length > 0) {
			contentEl.createEl('h3', { text: 'Изменения по правилам' });
			const ul = contentEl.createEl('ul');
			for (const { name, count } of this.stats) {
				ul.createEl('li', { text: `${name}: ${count}` });
			}
		}

		const origLines = this.original.split('\n');
		const newLines = this.result.split('\n');
		const maxLines = Math.max(origLines.length, newLines.length);
		const changes: { no: number; before: string; after: string }[] = [];
		for (let i = 0; i < maxLines; i++) {
			const b = origLines[i] ?? '';
			const a = newLines[i] ?? '';
			if (b !== a) changes.push({ no: i + 1, before: b, after: a });
		}

		if (changes.length > 0) {
			contentEl.createEl('h3', { text: 'Изменённые строки' });

			// Заголовки колонок
			const header = contentEl.createEl('div');
			header.style.display = 'grid';
			header.style.gridTemplateColumns = '1fr 1fr';
			header.style.gap = '8px';
			header.style.marginBottom = '4px';
			header.style.fontWeight = 'bold';
			header.style.opacity = '0.7';
			header.createEl('div', { text: 'Было' });
			header.createEl('div', { text: 'Стало' });

			const MAX_SHOW = 20;
			for (const change of changes.slice(0, MAX_SHOW)) {
				const row = contentEl.createEl('div');
				row.style.display = 'grid';
				row.style.gridTemplateColumns = '1fr 1fr';
				row.style.gap = '8px';
				row.style.marginBottom = '6px';
				row.style.fontSize = '0.9em';

				const left = row.createEl('div');
				left.style.padding = '4px';
				left.style.background = 'rgba(255, 80, 80, 0.08)';
				left.style.borderLeft = '2px solid var(--text-error)';
				left.style.whiteSpace = 'pre-wrap';
				left.style.wordBreak = 'break-word';
				left.style.color = 'var(--text-error)';
				left.textContent = `− ${this.escapeVisible(change.before)}`;

				const right = row.createEl('div');
				right.style.padding = '4px';
				right.style.background = 'rgba(80, 200, 80, 0.08)';
				right.style.borderLeft = '2px solid var(--text-success)';
				right.style.whiteSpace = 'pre-wrap';
				right.style.wordBreak = 'break-word';
				right.style.color = 'var(--text-success)';
				right.textContent = `+ ${this.escapeVisible(change.after)}`;
			}

			if (changes.length > MAX_SHOW) {
				contentEl.createEl('div', {
					text: `…и ещё ${changes.length - MAX_SHOW} изменённых строк`,
					cls: 'rushyfen-diff-more'
				});
			}
			contentEl.createEl('p', {
				text: '␣ = неразрывный пробел (NBSP), ¬ = мягкий перенос (SHY)',
				cls: 'rushyfen-diff-legend'
			});
		}

		const btnRow = contentEl.createEl('div');
		btnRow.style.display = 'flex';
		btnRow.style.gap = '8px';
		btnRow.style.justifyContent = 'flex-end';
		btnRow.style.marginTop = '16px';

		const applyBtn = btnRow.createEl('button', { text: 'Применить', cls: 'mod-cta' });
		applyBtn.addEventListener('click', () => {
			this.onApply();
			this.close();
		});

		const cancelBtn = btnRow.createEl('button', { text: 'Отмена' });
		cancelBtn.addEventListener('click', () => this.close());

		const disableRow = contentEl.createEl('div');
		disableRow.style.marginTop = '12px';
		const checkboxId = `rutypograph-disable-preview-${Date.now()}`;
		const checkbox = disableRow.createEl('input', { type: 'checkbox' });
		checkbox.id = checkboxId;
		checkbox.addEventListener('change', () => {
			if (checkbox.checked) this.onDisablePreview();
		});
		disableRow.createEl('label', { text: ' Больше не показывать', attr: { for: checkboxId } });
	}

	onClose() {
		this.contentEl.empty();
	}

	private escapeVisible(text: string): string {
		return text.replace(/\u00A0/g, '␣').replace(/\u00AD/g, '¬');
	}
}
