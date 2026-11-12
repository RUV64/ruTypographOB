import { describe, it, expect } from 'vitest';
import { extendedNbsp } from '../../src/transforms/extended-nbsp';
import { run, NBSP } from '../_helpers';

describe('extendedNbsp', () => {
	it('инициалы: А.С. Пушкин → NBSP', () => {
		expect(run(extendedNbsp, 'А.С. Пушкин').text).toBe(`А.С.${NBSP}Пушкин`);
	});
	it('§ 5 → § NBSP 5', () => {
		expect(run(extendedNbsp, '§ 5').text).toBe(`§${NBSP}5`);
	});
	it('¶ 3 → ¶ NBSP 3', () => {
		expect(run(extendedNbsp, '¶ 3').text).toBe(`¶${NBSP}3`);
	});
	it('P.S. → P. NBSP S.', () => {
		expect(run(extendedNbsp, 'P.S.').text).toBe(`P.${NBSP}S.`);
	});
	it('P.P.S. → P. NBSP P. NBSP S.', () => {
		expect(run(extendedNbsp, 'P.P.S.').text).toBe(`P.${NBSP}P.${NBSP}S.`);
	});
	it('см. 5 → см. NBSP 5', () => {
		expect(run(extendedNbsp, 'см. 5').text).toBe(`см.${NBSP}5`);
	});
	it('им. Пушкина → им. NBSP Пушкина', () => {
		expect(run(extendedNbsp, 'им. Пушкина').text).toBe(`им.${NBSP}Пушкина`);
	});
	it('м2 → м² (без NBSP)', () => {
		expect(run(extendedNbsp, '10 м2').text).toBe('10 м²');
	});
	it('м3 → м³', () => {
		expect(run(extendedNbsp, '10 м3').text).toBe('10 м³');
	});
	it('100 lpi → NBSP lpi', () => {
		expect(run(extendedNbsp, '100 lpi').text).toBe(`100${NBSP}lpi`);
	});
	it('300 dpi → NBSP dpi', () => {
		expect(run(extendedNbsp, '300 dpi').text).toBe(`300${NBSP}dpi`);
	});
	it('P.S. внутри слова — не трогает', () => {
		expect(run(extendedNbsp, 'AP.S.B').count).toBe(0);
	});
});
