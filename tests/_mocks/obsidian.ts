/**
 * Минимальный мок Obsidian API для unit-тестов.
 * Не тестируем UI (модалки, вкладки) — только чистую логику.
 */
import { vi } from 'vitest';

export class Notice {
	static instances: Notice[] = [];
	constructor(public message: string, public timeout?: number) {
		Notice.instances.push(this);
	}
	static clear() { Notice.instances = []; }
}

export class Component {
	registerEvent = vi.fn();
}

export class Plugin extends Component {
	app: App;
	manifest = { id: 'test-plugin', dir: 'test-plugin' };
	constructor(app: App) { super(); this.app = app; }
	async loadData() { return null; }
	async saveData() {}
	addCommand = vi.fn();
	addSettingTab = vi.fn();
}

export class PluginSettingTab {
	app: App;
	plugin: Plugin;
	containerEl: HTMLElement = document.createElement('div') as any;
	constructor(app: App, plugin: Plugin) { this.app = app; this.plugin = plugin; }
}

export class Setting {
	constructor(public el: HTMLElement) {}
	setName = vi.fn().mockReturnThis();
	setDesc = vi.fn().mockReturnThis();
	addToggle = vi.fn().mockReturnThis();
	addSlider = vi.fn().mockReturnThis();
	addText = vi.fn().mockReturnThis();
	addTextArea = vi.fn().mockReturnThis();
	addButton = vi.fn().mockReturnThis();
}

export class Modal {
	app: App;
	contentEl: MockElement = new MockElement();
	constructor(app: App) { this.app = app; }
	open() {}
	close() {}
}

export interface App {
	vault: any;
}

export function normalizePath(p: string): string { return p; }

/** Мок Obsidian getLanguage(): тесты задают возвращаемое значение. */
export const getLanguage = vi.fn(() => 'en');

/** Мок сетевого запроса Obsidian: тесты подменяют реализацию. */
export const requestUrl = vi.fn();

/** Мок Platform: пакетная обработка тестируется в десктоп-режиме. */
export const Platform = {
	isDesktop: true,
	isDesktopApp: true,
	isMobile: false,
	isMobileApp: false
};

export class TAbstractFile { path = ''; }
export class TFile extends TAbstractFile { extension = ''; }
export class TFolder extends TAbstractFile {
	name = '';
	children: TAbstractFile[] = [];
}

/**
 * Мок HTMLElement с достаточной эмуляцией для модалок.
 * Реальный Obsidian использует HTMLElement, но в Node.js его нет.
 */
class MockElement {
	tagName: string;
	textContent = '';
	children: MockElement[] = [];
	style: Record<string, string> = {};
	classList: { add: (...c: string[]) => void; remove: (...c: string[]) => void };
	private attrs: Record<string, string> = {};
	private listeners: Record<string, Array<() => void>> = {};

	constructor(tag = 'div') {
		this.tagName = tag.toLowerCase();
		this.classList = {
			add: (...c: string[]) => { this.attrs['_class'] = c.join(' '); },
			remove: () => { /* noop */ }
		};
	}

	createEl(tag: string, opts?: { text?: string; cls?: string }): MockElement {
		const el = new MockElement(tag);
		if (opts?.text) el.textContent = opts.text;
		if (opts?.cls) el.attrs['_class'] = opts.cls;
		this.children.push(el);
		return el;
	}

	createSpan(opts?: { text?: string }): MockElement {
		return this.createEl('span', opts);
	}

	createDiv(opts?: { text?: string; cls?: string }): MockElement {
		return this.createEl('div', opts);
	}

	empty(): void { this.children = []; this.textContent = ''; }

	setAttribute(k: string, v: string): void { this.attrs[k] = v; }
	addClass(c: string): void { this.attrs['_class'] = (this.attrs['_class'] ?? '') + ' ' + c; }

	addEventListener(evt: string, cb: () => void): void {
		(this.listeners[evt] ??= []).push(cb);
	}

	click(): void {
		for (const cb of this.listeners['click'] ?? []) cb();
	}

	appendChild(child: MockElement): void { this.children.push(child); }
}


