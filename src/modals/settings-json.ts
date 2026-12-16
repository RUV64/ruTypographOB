/**
 * Модалка экспорта/импорта настроек (релиз 3.0, §3).
 */
import { App, Modal, Notice } from 'obsidian';
import { t } from '../i18n';
import { parseImportedSettings } from '../settings-transfer';
import type { RushyfenSettings } from '../types';

export type SettingsJsonMode = 'export' | 'import';

export class SettingsJsonModal extends Modal {
	constructor(
		app: App,
		private mode: SettingsJsonMode,
		private json: string,
		private onImport: ((values: Partial<RushyfenSettings>) => void) | null
	) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass('rutypograph-settings-json');

		contentEl.createEl('h2', {
			text: this.mode === 'export' ? t('settingsJson.titleExport') : t('settingsJson.titleImport')
		});
		contentEl.createEl('p', { cls: 'setting-item-description', text: t('settingsJson.desc') });

		const area = contentEl.createEl('textarea', { cls: 'rutypograph-settings-json-area' });
		area.value = this.json;
		area.rows = 16;
		if (this.mode === 'export') area.readOnly = true;

		const errorEl = contentEl.createEl('p', { cls: 'rutypograph-settings-json-error' });
		const row = contentEl.createDiv({ cls: 'rutypograph-btn-row' });

		if (this.mode === 'export') {
			const copy = row.createEl('button', { text: t('settingsJson.copy'), cls: 'mod-cta' });
			copy.addEventListener('click', () => { void this.copy(area.value); });
		} else {
			const apply = row.createEl('button', { text: t('settingsJson.apply'), cls: 'mod-cta' });
			apply.addEventListener('click', () => {
				const result = parseImportedSettings(area.value);
				if (result.error) {
					errorEl.setText(t('settingsJson.invalid'));
					return;
				}
				this.onImport?.(result.values);
				new Notice(t('settingsJson.applied', { count: Object.keys(result.values).length }), 5000);
				this.close();
			});
		}

		const close = row.createEl('button', { text: t('settingsJson.close') });
		close.addEventListener('click', () => this.close());
	}

	private async copy(text: string): Promise<void> {
		try {
			await navigator.clipboard.writeText(text);
			new Notice(t('settingsJson.copied'), 3000);
		} catch {
			new Notice(t('settingsJson.copyFailed'), 4000);
		}
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
