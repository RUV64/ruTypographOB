import { describe, it, expect, vi, beforeEach } from 'vitest';
import { setLocale } from '../src/i18n';
import { WelcomeModal } from '../src/welcome-modal';

/**
 * Мок App — модалка его не использует напрямую (только передаёт в super),
 * но конструктор требует.
 */
const app = {} as any;

function collectText(el: any): string {
	let text = el.textContent ?? '';
	for (const child of el.children ?? []) {
		text += ' ' + collectText(child);
	}
	return text;
}

function collectButtons(el: any): any[] {
	const buttons: any[] = [];
	const walk = (node: any) => {
		if (node.tagName === 'button') buttons.push(node);
		for (const child of node.children ?? []) walk(child);
	};
	walk(el);
	return buttons;
}

beforeEach(() => {
	setLocale('ru');
});

describe('WelcomeModal', () => {
	it('onOpen создаёт заголовок и списки', () => {
		const onClose = vi.fn();
		const modal = new WelcomeModal(app, onClose);
		modal.onOpen();

		const content = (modal as any).contentEl;
		const text = collectText(content);

		expect(text).toContain('ruTypographOB'); // из welcome.title
		expect(text).toContain('Быстрый старт');
		expect(text).toContain('Пресеты');
		expect(content.children.length).toBeGreaterThan(5);
	});

	it('кнопка «Понятно» вызывает onCloseAction({})', () => {
		const onClose = vi.fn();
		const modal = new WelcomeModal(app, onClose);
		modal.onOpen();

		const buttons = collectButtons((modal as any).contentEl);
		expect(buttons.length).toBeGreaterThanOrEqual(2);

		// Первая кнопка — «Понятно» (по порядку createEl в onOpen).
		buttons[0].click();
		expect(onClose).toHaveBeenCalledWith({});
	});

	it('кнопка «Открыть настройки» вызывает onCloseAction({ openSettings: true })', () => {
		const onClose = vi.fn();
		const modal = new WelcomeModal(app, onClose);
		modal.onOpen();

		const buttons = collectButtons((modal as any).contentEl);
		buttons[1].click();
		expect(onClose).toHaveBeenCalledWith({ openSettings: true });
	});

	it('onOpen не падает на en-локали', () => {
		setLocale('en');
		const modal = new WelcomeModal(app, vi.fn());
		expect(() => modal.onOpen()).not.toThrow();
	});

	it('onClose очищает contentEl', () => {
		const modal = new WelcomeModal(app, vi.fn());
		modal.onOpen();
		expect((modal as any).contentEl.children.length).toBeGreaterThan(0);
		modal.onClose();
		expect((modal as any).contentEl.children.length).toBe(0);
	});
});
