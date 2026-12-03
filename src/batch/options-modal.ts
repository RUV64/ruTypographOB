/**
 * Модалка параметров пакетной обработки папки (Фаза 7).
 * Папка не выбирается — приходит снаружи (текущая папка).
 */
import { App, Modal, Setting } from 'obsidian';
import { t } from '../i18n';
import type { FolderBatchOptions } from './types';
import { isTypographyMode } from '../utils/validation';

export class FolderBatchOptionsModal extends Modal {
	private options: FolderBatchOptions;

	constructor(
		app: App,
		private folder: string,
		initial: FolderBatchOptions,
		private onConfirm: (options: FolderBatchOptions) => void
	) {
		super(app);
		this.options = { ...initial };
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.createEl('h2', { text: t('batch.options.title') });
		contentEl.createEl('p', {
			cls: 'setting-item-description',
			text: t('batch.options.folder', { folder: this.folder })
		});

		new Setting(contentEl)
			.setName(t('batch.options.mode.name'))
			.addDropdown((dd) => dd
				.addOption('full', t('batch.options.mode.full'))
				.addOption('typography-only', t('batch.options.mode.typographyOnly'))
				.addOption('hyphens-only', t('batch.options.mode.hyphensOnly'))
				.setValue(this.options.mode)
				.onChange((value) => { if (isTypographyMode(value)) this.options.mode = value; }));

		const toggle = (nameKey: string, key: 'recursive' | 'onlyChanged' | 'backups' | 'skipFrontmatterOff'): void => {
			new Setting(contentEl)
				.setName(t(nameKey))
				.addToggle((tg) => tg
					.setValue(this.options[key])
					.onChange((value) => { this.options[key] = value; }));
		};
		toggle('batch.options.recursive', 'recursive');
		toggle('batch.options.onlyChanged', 'onlyChanged');
		toggle('batch.options.backups', 'backups');
		toggle('batch.options.skipFrontmatter', 'skipFrontmatterOff');

		new Setting(contentEl)
			.setName(t('batch.options.exclude.name'))
			.setDesc(t('batch.options.exclude.desc'))
			.addTextArea((ta) => ta
				.setValue(this.options.exclude)
				.onChange((value) => { this.options.exclude = value; }));

		const row = contentEl.createDiv({ cls: 'rutypograph-btn-row' });
		const ok = row.createEl('button', { text: t('batch.options.continue'), cls: 'mod-cta' });
		ok.addEventListener('click', () => { this.close(); this.onConfirm(this.options); });
		const cancel = row.createEl('button', { text: t('batch.options.cancel') });
		cancel.addEventListener('click', () => this.close());
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
