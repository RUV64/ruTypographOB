/**
 * Фабрика Hypher (vendor).
 *
 * Раньше: import Hypher from 'hypher';
 * Сейчас: свой модуль src/vendor/hypher (MIT, скопирован из заброшенного
 * пакета hypher@0.2.5 и переписан на TypeScript).
 *
 * Что изменилось:
 *   • hypher убран из package.json — supply-chain риск нулевой;
 *   • паттерны русского языка — в src/patterns/ru.json (вшиты в бандл);
 *   • API 1:1: hyphenate(word) → string[].
 */
import { Hypher } from './vendor/hypher';
import { RUSSIAN_PATTERNS } from './patterns';

export function createHypher(): Hypher {
	return new Hypher(RUSSIAN_PATTERNS);
}
