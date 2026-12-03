/**
 * Модалка справки по параметру (RFC 0001, Фазы 2b и 3b).
 *
 * Показывает краткое описание, необязательные пункты и внешние ссылки
 * (например, документацию по регулярным выражениям). Невидимые символы
 * (NBSP/SHY) в примерах отображаются видимыми знаками — как в превью.
 */
import { App, Modal } from 'obsidian';
import { visualizeInvisibles } from '../visible';
import type { HelpEntry } from '../rules/help';

export class HelpModal extends Modal {
	constructor(
		app: App,
		private title: string,
		private entry: HelpEntry
	) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass('rutypograph-help');

		contentEl.createEl('h2', { text: this.title });
		contentEl.createEl('p', { text: visualizeInvisibles(this.entry.summary) });

		for (const block of this.entry.blocks ?? []) {
			contentEl.createEl('p', {
				text: visualizeInvisibles(block),
				cls: 'rutypograph-help-block'
			});
		}

		if (this.entry.links?.length) {
			const list = contentEl.createEl('ul', { cls: 'rutypograph-help-links' });
			for (const link of this.entry.links) {
				const item = list.createEl('li');
				item.createEl('a', { text: link.label, href: link.url, cls: 'external-link' });
			}
		}
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
