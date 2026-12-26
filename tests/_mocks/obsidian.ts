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

/**
 * Цепочка контрола (dropdown/toggle/textArea). Возвращает сам себя,
 * чтобы `dd.addOption(...).setValue(...).onChange(...)` работал в моках.
 */
function controlChain(onChange?: (value: any) => void) {
	const control: Record<string, any> = {};
	control.addOption = () => control;
	control.addOptions = () => control;
	control.setValue = () => control;
	control.setLimits = () => control;
	control.setDynamicTooltip = () => control;
	control.onChange = (cb: (value: any) => void) => {
		if (onChange) onChange(cb);
		return control;
	};
	return control;
}

export class Setting {
	constructor(public el: HTMLElement) {}
	setName = vi.fn().mockReturnThis();
	setDesc = vi.fn().mockReturnThis();
	setHeading = vi.fn().mockReturnThis();
	setClass = vi.fn().mockReturnThis();
	setTooltip = vi.fn().mockReturnThis();
	setDisabled = vi.fn().mockReturnThis();
	addToggle(cb: (control: any) => void): this { cb(controlChain((onChange) => onChange(true))); return this; }
	addDropdown(cb: (control: any) => void): this { cb(controlChain((onChange) => onChange('full'))); return this; }
	addSlider(cb: (control: any) => void): this { cb(controlChain((onChange) => onChange(5))); return this; }
	addText(cb: (control: any) => void): this { cb(controlChain((onChange) => onChange('text'))); return this; }
	addTextArea(cb: (control: any) => void): this { cb(controlChain((onChange) => onChange(''))); return this; }
	addButton(cb: (control: any) => void): this { cb(controlChain()); return this; }
	addExtraButton(cb: (control: any) => void): this { cb(controlChain()); return this; }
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
	private listeners: Record<string, Array<(...args: any[]) => void>> = {};

	constructor(tag = 'div') {
		this.tagName = tag.toLowerCase();
		this.classList = {
			add: (...c: string[]) => { this.attrs['_class'] = c.join(' '); },
			remove: () => { /* noop */ }
		};
	}

	createEl(tag: string, opts?: { text?: string; cls?: string; href?: string; type?: string; placeholder?: string }): MockElement {
		const el = new MockElement(tag);
		if (opts?.text) el.textContent = opts.text;
		if (opts?.cls) el.attrs['_class'] = opts.cls;
		if (opts?.href) el.attrs['href'] = opts.href;
		if (opts?.type) el.attrs['type'] = opts.type;
		if (opts?.placeholder) el.attrs['placeholder'] = opts.placeholder;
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

	setText(value: string): void { this.textContent = value; }

	setAttribute(k: string, v: string): void { this.attrs[k] = v; }
	getAttribute(k: string): string | null { return this.attrs[k] ?? null; }
	addClass(c: string): void { this.attrs['_class'] = (this.attrs['_class'] ?? '') + ' ' + c; }
	remove(): void { /* noop */ }

	addEventListener(evt: string, cb: (...args: any[]) => void): void {
		(this.listeners[evt] ??= []).push(cb);
	}

	click(): void {
		for (const cb of this.listeners['click'] ?? []) cb();
	}

	/** Вызвать зарегистрированные обработчики события (для keydown и т.п.). */
	dispatch(evt: string, ...args: any[]): void {
		for (const cb of this.listeners[evt] ?? []) cb(...args);
	}

	appendChild(child: MockElement): void { this.children.push(child); }
}


