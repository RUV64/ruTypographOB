import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Notice } from './_mocks/obsidian';
import { setLocale, t } from '../src/i18n';
import { DiagnosticsModal } from '../src/modals/diagnostics';
import { HelpModal } from '../src/modals/help';
import { SettingsJsonModal } from '../src/modals/settings-json';
import { YoWordsModal } from '../src/modals/yo-words';
import { ProfilesModal } from '../src/modals/profiles';
import { WhatsNewModal } from '../src/whats-new-modal';
import { YoReportModal } from '../src/yo-report-modal';
import { FolderBatchReportModal } from '../src/batch/report-modal';
import { FolderBatchOptionsModal } from '../src/batch/options-modal';
import { FolderBatchProgressModal } from '../src/batch/progress-modal';
import { DEFAULT_SETTINGS } from '../src/defaults';
import type { BatchFileResult, BatchReport, FolderBatchOptions } from '../src/batch/types';

const app = {} as any;

function collectText(el: any): string {
	let text = el.textContent ?? '';
	for (const child of el.children ?? []) text += ' ' + collectText(child);
	return text;
}

function findByTag(el: any, tag: string): any[] {
	const out: any[] = [];
	const walk = (node: any) => {
		if (node.tagName === tag) out.push(node);
		for (const child of node.children ?? []) walk(child);
	};
	walk(el);
	return out;
}

function buttons(modal: any): any[] {
	return findByTag(modal.contentEl, 'button');
}

beforeEach(() => {
	Notice.clear();
	setLocale('ru');
});

describe('DiagnosticsModal', () => {
	it('пустая статистика — сообщение', () => {
		const modal = new DiagnosticsModal(app, []);
		modal.onOpen();
		expect(collectText(modal.contentEl)).toContain(t('diagnostics.empty'));
	});

	it('статистика — список и итог', () => {
		const modal = new DiagnosticsModal(app, [{ name: 'Кавычки', count: 3 }, { name: 'Тире', count: 2 }]);
		modal.onOpen();
		const text = collectText(modal.contentEl);
		expect(text).toContain('Кавычки: 3');
		expect(text).toContain('5');
		buttons(modal)[0].click();
	});

	it('onClose очищает контент', () => {
		const modal = new DiagnosticsModal(app, []);
		modal.onOpen();
		modal.onClose();
		expect(modal.contentEl.children.length).toBe(0);
	});
});

describe('HelpModal', () => {
	it('рендерит summary, блоки и ссылки', () => {
		const modal = new HelpModal(app, 'Справка', {
			summary: 'Текст\u00A0с NBSP',
			blocks: ['блок'],
			links: [{ label: 'MDN', url: 'https://example.com' }]
		});
		modal.onOpen();
		const text = collectText(modal.contentEl);
		expect(text).toContain('Справка');
		expect(text).toContain('блок');
		expect(text).toContain('MDN');
	});
});

describe('SettingsJsonModal', () => {
	it('экспорт: копирование успешно', async () => {
		const writeText = vi.fn(async () => {});
		vi.stubGlobal('navigator', { clipboard: { writeText } });
		const modal = new SettingsJsonModal(app, 'export', '{"a":1}', null);
		modal.onOpen();
		buttons(modal)[0].click();
		await Promise.resolve();
		expect(writeText).toHaveBeenCalledWith('{"a":1}');
		expect(Notice.instances.some((n) => n.message === t('settingsJson.copied'))).toBe(true);
		vi.unstubAllGlobals();
	});

	it('экспорт: ошибка копирования', async () => {
		vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn(async () => { throw new Error('no'); }) } });
		const modal = new SettingsJsonModal(app, 'export', 'x', null);
		modal.onOpen();
		buttons(modal)[0].click();
		await Promise.resolve();
		expect(Notice.instances.some((n) => n.message === t('settingsJson.copyFailed'))).toBe(true);
		vi.unstubAllGlobals();
	});

	it('импорт: корректный JSON применяется', () => {
		const onImport = vi.fn();
		const modal = new SettingsJsonModal(app, 'import', '{"enableYo": true}', onImport);
		modal.onOpen();
		buttons(modal)[0].click();
		expect(onImport).toHaveBeenCalledWith({ enableYo: true });
	});

	it('импорт: некорректный JSON — ошибка', () => {
		const onImport = vi.fn();
		const modal = new SettingsJsonModal(app, 'import', '{oops', onImport);
		modal.onOpen();
		buttons(modal)[0].click();
		expect(onImport).not.toHaveBeenCalled();
		expect(collectText(modal.contentEl)).toContain(t('settingsJson.invalid'));
	});
});

describe('YoWordsModal', () => {
	it('пустой список — сообщение', () => {
		const modal = new YoWordsModal(app, () => '', vi.fn());
		modal.onOpen();
		expect(collectText(modal.contentEl)).toContain(t('yoWords.empty'));
	});

	it('список и удаление слова', () => {
		let text = 'елка -> ёлка';
		const setText = vi.fn((v: string) => { text = v; });
		const modal = new YoWordsModal(app, () => text, setText);
		modal.onOpen();
		buttons(modal)[0].click();
		expect(setText).toHaveBeenCalledWith('');
	});

	it('добавление слова и Enter', () => {
		let text = '';
		const modal = new YoWordsModal(app, () => text, (v) => { text = v; });
		modal.onOpen();
		const input = findByTag(modal.contentEl, 'input')[0];
		input.value = 'ёлка';
		buttons(modal).find((b: any) => b.textContent === t('yoWords.add')).click();
		expect(text).toContain('елка -> ёлка');

		const input2 = findByTag(modal.contentEl, 'input')[0];
		input2.value = 'мёд';
		input2.dispatch('keydown', { key: 'Enter', preventDefault: vi.fn() });
		expect(text).toContain('мед -> мёд');
	});

	it('слово без «ё» и дубликат — Notice', () => {
		let text = '';
		const modal = new YoWordsModal(app, () => text, (v) => { text = v; });
		modal.onOpen();
		const input = findByTag(modal.contentEl, 'input')[0];
		input.value = 'слово';
		buttons(modal).find((b: any) => b.textContent === t('yoWords.add')).click();
		expect(Notice.instances.some((n) => n.message === t('notices.yoWordNoYo'))).toBe(true);

		input.value = 'ёлка';
		buttons(modal).find((b: any) => b.textContent === t('yoWords.add')).click();
		const input2 = findByTag(modal.contentEl, 'input')[0];
		input2.value = 'ёлка';
		buttons(modal).find((b: any) => b.textContent === t('yoWords.add')).click();
		expect(Notice.instances.some((n) => n.message === t('notices.yoWordExists'))).toBe(true);
	});

	it('пустой ввод игнорируется', () => {
		const modal = new YoWordsModal(app, () => '', vi.fn());
		modal.onOpen();
		const input = findByTag(modal.contentEl, 'input')[0];
		input.value = '   ';
		buttons(modal).find((b: any) => b.textContent === t('yoWords.add')).click();
		expect(Notice.instances.length).toBe(0);
	});
});

describe('ProfilesModal', () => {
	it('пустой список — сообщение', () => {
		const modal = new ProfilesModal(app, () => '{}', vi.fn(), () => DEFAULT_SETTINGS);
		modal.onOpen();
		expect(collectText(modal.contentEl)).toContain(t('profiles.empty'));
	});

	it('список и удаление профиля', () => {
		const setText = vi.fn();
		const modal = new ProfilesModal(app, () => '{"мой":{}}', setText, () => DEFAULT_SETTINGS);
		modal.onOpen();
		buttons(modal)[0].click();
		expect(setText).toHaveBeenCalled();
	});

	it('добавление профиля и дубликат', () => {
		let json = '{}';
		const modal = new ProfilesModal(app, () => json, (v) => { json = v; }, () => DEFAULT_SETTINGS);
		modal.onOpen();
		const input = findByTag(modal.contentEl, 'input')[0];
		input.value = 'научный';
		buttons(modal).find((b: any) => b.textContent === t('profiles.add')).click();
		expect(json).toContain('научный');
		expect(Notice.instances.some((n) => n.message === t('profiles.added'))).toBe(true);

		const input2 = findByTag(modal.contentEl, 'input')[0];
		input2.value = 'научный';
		buttons(modal).find((b: any) => b.textContent === t('profiles.add')).click();
		expect(Notice.instances.some((n) => n.message === t('profiles.duplicate'))).toBe(true);
	});
});

describe('WhatsNewModal', () => {
	it('рендерит заметки о версии', () => {
		const modal = new WhatsNewModal(app, '3.5.0', vi.fn());
		modal.onOpen();
		expect(collectText(modal.contentEl)).toContain('раскладк');
	});

	it('неизвестная версия — без списка', () => {
		const modal = new WhatsNewModal(app, '0.0.0-unknown', vi.fn());
		modal.onOpen();
		expect(modal.contentEl.children.length).toBeGreaterThan(0);
	});

	it('onClose вызывает onDismiss', () => {
		const onDismiss = vi.fn();
		const modal = new WhatsNewModal(app, '3.5.0', onDismiss);
		modal.onOpen();
		modal.onClose();
		expect(onDismiss).toHaveBeenCalled();
	});
});

describe('YoReportModal', () => {
	it('пустой список — сообщение', () => {
		const modal = new YoReportModal(app, []);
		modal.onOpen();
		expect(collectText(modal.contentEl)).toContain(t('yoReport.empty'));
	});

	it('список изменений', () => {
		const modal = new YoReportModal(app, [{ from: 'елка', to: 'ёлка' }]);
		modal.onOpen();
		expect(collectText(modal.contentEl)).toContain('елка → ёлка');
		buttons(modal)[0].click();
	});

	it('обрезает длинный список', () => {
		const changes = Array.from({ length: 305 }, (_, i) => ({ from: `a${i}`, to: `b${i}` }));
		const modal = new YoReportModal(app, changes);
		modal.onOpen();
		expect(collectText(modal.contentEl)).toContain(t('yoReport.more', { n: 5 }));
	});
});

function report(overrides: Partial<BatchReport> = {}): BatchReport {
	return {
		folder: 'Notes',
		mode: 'full',
		scanned: 1,
		changed: 1,
		files: [{ path: 'Notes/a.md', changed: true, count: 2 }],
		...overrides
	};
}

describe('FolderBatchReportModal', () => {
	it('предпросмотр: apply вызывается', () => {
		const onApply = vi.fn();
		const modal = new FolderBatchReportModal(app, report(), 'preview', onApply, null);
		modal.onOpen();
		buttons(modal)[0].click();
		expect(onApply).toHaveBeenCalled();
	});

	it('применено: rollback вызывается', () => {
		const onRollback = vi.fn();
		const modal = new FolderBatchReportModal(app, report(), 'applied', null, onRollback);
		modal.onOpen();
		buttons(modal)[0].click();
		expect(onRollback).toHaveBeenCalled();
	});

	it('ошибки и усечение длинного списка', () => {
		const files: BatchFileResult[] = Array.from({ length: 55 }, (_, i) => ({ path: `Notes/${i}.md`, changed: true, count: 1 }));
		files.push({ path: 'Notes/bad.md', changed: false, count: 0, error: 'ошибка' });
		const modal = new FolderBatchReportModal(app, report({ files, changed: 55 }), 'applied', null, null);
		modal.onOpen();
		const text = collectText(modal.contentEl);
		expect(text).toContain('bad.md: ошибка');
		expect(text).toContain(t('batch.report.moreFiles', { n: 5 }));
	});
});

describe('FolderBatchOptionsModal', () => {
	it('подтверждение возвращает настройки', () => {
		const onConfirm = vi.fn();
		const options: FolderBatchOptions = {
			mode: 'full', recursive: true, onlyChanged: true,
			backups: true, skipFrontmatterOff: true, exclude: ''
		};
		const modal = new FolderBatchOptionsModal(app, 'Notes', options, onConfirm);
		modal.onOpen();
		buttons(modal)[0].click();
		expect(onConfirm).toHaveBeenCalledWith(options);
	});

	it('отмена закрывает без confirm', () => {
		const onConfirm = vi.fn();
		const modal = new FolderBatchOptionsModal(app, 'Notes', {
			mode: 'full', recursive: true, onlyChanged: true,
			backups: true, skipFrontmatterOff: true, exclude: ''
		}, onConfirm);
		modal.onOpen();
		buttons(modal)[1].click();
		expect(onConfirm).not.toHaveBeenCalled();
	});
});

describe('FolderBatchProgressModal', () => {
	it('update меняет подпись и ширину', () => {
		const modal = new FolderBatchProgressModal(app);
		modal.onOpen();
		modal.update(1, 4, 'Notes/a.md');
		expect(collectText(modal.contentEl)).toContain('Notes/a.md');
	});

	it('update с нулём — 0%', () => {
		const modal = new FolderBatchProgressModal(app);
		modal.onOpen();
		expect(() => modal.update(0, 0, '')).not.toThrow();
	});

	it('отмена выставляет isCancelled', () => {
		const modal = new FolderBatchProgressModal(app);
		modal.onOpen();
		buttons(modal)[0].click();
		expect(modal.isCancelled).toBe(true);
	});
});
