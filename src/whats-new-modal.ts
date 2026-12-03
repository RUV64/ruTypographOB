/**
 * Окно «Что нового» (RFC 0001).
 *
 * Показывается один раз после установки новой версии: сравниваем
 * `settings.lastSeenVersion` с `manifest.version`. На первом запуске
 * вместо него показывается WelcomeModal.
 *
 * Заметки о выпуске — в src/changelog.ts (ru/en с fallback). Полный список
 * изменений открывается по ссылке на релизы репозитория.
 */
import { App, Modal } from 'obsidian';
import { getLocale, t } from './i18n';
import { CHANGELOG_URL, getVersionHighlights } from './changelog';

export class WhatsNewModal extends Modal {
	constructor(
		app: App,
		private version: string,
		private onDismiss: () => void
	) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass('rutypograph-whatsnew');

		contentEl.createEl('h2', { text: t('whatsNew.title', { version: this.version }) });
		contentEl.createEl('p', { text: t('whatsNew.intro') });

		const highlights = getVersionHighlights(this.version, getLocale()) ?? [];
		if (highlights.length > 0) {
			const list = contentEl.createEl('ul');
			for (const item of highlights) list.createEl('li', { text: item });
		}

		contentEl.createEl('a', {
			text: t('whatsNew.changelog'),
			href: CHANGELOG_URL,
			cls: 'external-link'
		});

		const row = contentEl.createDiv({ cls: 'rutypograph-btn-row' });
		const ok = row.createEl('button', { text: t('whatsNew.ok'), cls: 'mod-cta' });
		ok.addEventListener('click', () => this.close());
	}

	onClose(): void {
		this.contentEl.empty();
		this.onDismiss();
	}
}
