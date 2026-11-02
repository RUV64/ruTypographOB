import Hypher from 'hypher';
import russianPatterns from 'hyphenation.ru';

/**
 * Фабрика Hypher. Создаётся один раз в onload() — паттерны русского
 * языка большие, пересоздание на каждую команду неоправданно.
 */
export function createHypher(): Hypher {
	return new Hypher(russianPatterns);
}
