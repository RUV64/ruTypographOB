/**
 * Фабрика Hypher.
 *
 * Создаётся ОДИН раз в onload() — паттерны русского языка большие
 * (~500 КБ после парсинга в память), пересоздание на каждую команду
 * неоправданно.
 *
 * Конструктор Hypher принимает russianPatterns — объект-обёртку
 * { patterns, leftmin, rightmin } из hyphenation.ru. Hypher сам читает
 * эти поля и настраивает алгоритм Ляна.
 *
 * Если пакет hyphenation.ru обновится и поменяет формат — правится
 * только этот файл. Все остальные модули работают с типом Hypher,
 * не с конкретными паттернами.
 */
import Hypher from 'hypher';
import russianPatterns from 'hyphenation.ru';

export function createHypher(): Hypher {
	return new Hypher(russianPatterns);
}
