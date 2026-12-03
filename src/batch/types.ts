/**
 * Пакетная обработка папки (RFC 0001, Фаза 7): типы.
 */
import type { TypographyMode } from '../core/settings';

export interface FolderBatchOptions {
	mode: TypographyMode;
	recursive: boolean;
	onlyChanged: boolean;
	backups: boolean;
	skipFrontmatterOff: boolean;
	/** Маски путей (по строке; `*` — любые символы). Пусто — без исключений. */
	exclude: string;
}

export interface BatchFileResult {
	path: string;
	/** true — файл изменён и записан. */
	changed: boolean;
	/** Число замен (сумма по правилам). */
	count: number;
	/** Причина пропуска (frontmatter, исключение, не изменилось). */
	skipped?: 'frontmatter' | 'excluded' | 'unchanged' | 'empty';
	error?: string;
}

export interface BatchReport {
	folder: string;
	mode: TypographyMode;
	scanned: number;
	changed: number;
	files: BatchFileResult[];
}

export interface ManifestFile {
	path: string;
	beforeSha: string;
	afterSha: string;
}

export interface BatchManifest {
	id: string;
	createdAt: string;
	mode: TypographyMode;
	folder: string;
	recursive: boolean;
	applied: boolean;
	files: ManifestFile[];
}
