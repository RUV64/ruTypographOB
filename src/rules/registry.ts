/**
 * Реестр правил типографики (RFC 0001, Фаза 1).
 *
 * Единственный источник истины: порядок массива = порядок PIPELINE.
 * Из реестра выводятся PIPELINE, ключи-переключатели, (Фаза 2) настройки,
 * (Фаза 4) пресеты, (Фаза 5) документация.
 *
 * Фаза 1 — «зеркало»: состав, порядок и имена 1:1 соответствуют прежнему
 * PIPELINE (проверяется снапшотами tests/rules-freeze.test.ts).
 *
 * ВАЖНО: менять порядок можно только осознанно, обновив снапшоты и
 * добавив регрессионный тест.
 */
import type { RuleDefinition } from './types';

import {
	removeBOM, normalizeNbsp,
	convertEllipsis, fixPunctuation, convertArrows, convertMathSymbols,
	convertCopyright, convertApostrophe, convertSymbolsMisc,
	convertRomanNumerals, removeWordRepeats, forceSpacesAfterPunct
} from '../transforms/symbols';
import { convertFractions } from '../transforms/fractions';
import { switchKeyboardLayout } from '../transforms/layout';
import {
	formatNumbers, convertCurrency, fixOrdinals, convertIsoDates,
	convertPhones, joinMillionsNbsp, joinNumberAnyWord, sentenceEndNbsp
} from '../transforms/numbers';
import { addSoftHyphens } from '../transforms/hyphens';
import { stripHeadingSoftHyphens } from '../transforms/headings';
import {
	joinFunctionWords, joinParticles, joinAddressParts, joinReferences,
	joinUnits, joinNumberWords, joinParentheses, joinShortWords
} from '../transforms/joins';
import { convertDialogueDashes, extendDashes } from '../transforms/dashes';
import { convertQuotes } from '../transforms/quotes';
import { cleanupSpaces, applyNbspStyle } from '../transforms/spaces';
import { extendedNbsp } from '../transforms/extended-nbsp';
import { applyYo } from '../transforms/yo';
import { applyYoContext } from '../transforms/yo-context';
import { applyCustomReplacements } from '../transforms/custom';
import { convertMinus } from '../transforms/minus';
import { convertNonBreakingHyphen } from '../transforms/nb-hyphen';
import { convertHyphenU2010 } from '../transforms/hyphen-u2010';
import { convertFigureDash } from '../transforms/figure-dash';
import {
	structuralTrailingSpaces, structuralBlankLines,
	structuralFinalNewline, structuralHeadingPunctuation,
	structuralBulletMarkers, structuralEmptyListMarkers,
	structuralFootnotePunctuation, structuralLinkSpacing,
	structuralUnorderedStyle, structuralBlockquoteStyle,
	structuralHyphenatedLineBreaks,
	structuralListMarkerSpace, structuralConsecutiveListMarkers, structuralListBlankLines,
	structuralSpaceAroundChars
} from '../transforms/structural';

// Префиксы ключей локализации (совпадают с display-группами настроек).
const SY = 'settings.symbols';
const NM = 'settings.numbers';
const SP = 'settings.spacesAndJoins';
const QD = 'settings.quotesAndDashes';

export const RULES: readonly RuleDefinition[] = [
	// ─── Служебные alwaysOn ─────────────────────────────────────────
	{
		id: 'bom',
		name: 'BOM',
		transform: removeBOM,
		group: 'service',
		risk: 'safe',
		alwaysOn: true,
		defaultEnabled: true
	},

	// ─── Пробелы и склейки (часть 1: нормализация) ──────────────────
	{
		id: 'normalizeNbsp',
		name: 'Нормализация NBSP',
		transform: normalizeNbsp,
		group: 'symbols',
		risk: 'aggressive',
		uiOrder: 100,
		enabledKey: 'enableNormalizeNbsp',
		defaultEnabled: false,
		titleKey: `${SY}.normalizeNbsp.name`,
		descriptionKey: `${SY}.normalizeNbsp.desc`
	},

	// ─── Опечатки ──────────────────────────────────────────────────
	{
		id: 'keyboardLayout', name: 'Раскладка клавиатуры', transform: switchKeyboardLayout,
		group: 'typos', risk: 'moderate', enabledKey: 'enableKeyboardLayout', defaultEnabled: false,
		titleKey: 'settings.typos.keyboardLayout.name',
		descriptionKey: 'settings.typos.keyboardLayout.desc'
	},

	// ─── Символы ────────────────────────────────────────────────────
	{
		id: 'ellipsis', name: 'Многоточие', transform: convertEllipsis,
		group: 'symbols', risk: 'safe', enabledKey: 'enableEllipsis', defaultEnabled: true,
		titleKey: `${SY}.ellipsis.name`, descriptionKey: `${SY}.ellipsis.desc`
	},
	{
		id: 'punctuation', name: 'Пунктуация', transform: fixPunctuation,
		group: 'symbols', risk: 'safe', enabledKey: 'enablePunctuation', defaultEnabled: true,
		titleKey: `${SY}.punctuation.name`, descriptionKey: `${SY}.punctuation.desc`
	},
	{
		id: 'arrows', name: 'Стрелки', transform: convertArrows,
		group: 'symbols', risk: 'moderate', enabledKey: 'enableArrows', defaultEnabled: false,
		titleKey: `${SY}.arrows.name`, descriptionKey: `${SY}.arrows.desc`,
		options: [{
			key: 'arrowsEnabled',
			nameKey: `${SY}.arrows.set.name`,
			descriptionKey: `${SY}.arrows.set.desc`,
			control: { type: 'text', placeholder: '->, =>, <-' }
		}]
	},
	{
		id: 'mathSymbols', name: 'Матем. символы', transform: convertMathSymbols,
		group: 'symbols', risk: 'moderate', enabledKey: 'enableMathSymbols', defaultEnabled: false,
		titleKey: `${SY}.mathSymbols.name`, descriptionKey: `${SY}.mathSymbols.desc`,
		options: [{
			key: 'mathEnabled',
			nameKey: `${SY}.mathSymbols.set.name`,
			descriptionKey: `${SY}.mathSymbols.set.desc`,
			control: { type: 'text', placeholder: '!=, <=, >=, +-, x' }
		}]
	},
	{
		id: 'minusSign', name: 'Знак минус', transform: convertMinus,
		group: 'symbols', risk: 'moderate', enabledKey: 'enableMinusSign', defaultEnabled: false,
		titleKey: `${SY}.minusSign.name`, descriptionKey: `${SY}.minusSign.desc`,
		options: [{
			key: 'minusMode',
			nameKey: `${SY}.minusSign.mode.name`,
			descriptionKey: `${SY}.minusSign.mode.desc`,
			control: {
				type: 'dropdown',
				options: {
					negative: `${SY}.minusSign.mode.negative`,
					subtraction: `${SY}.minusSign.mode.subtraction`,
					both: `${SY}.minusSign.mode.both`
				}
			}
		}]
	},
	{
		id: 'copyright', name: 'Копирайт', transform: convertCopyright,
		group: 'symbols', risk: 'safe', enabledKey: 'enableCopyright', defaultEnabled: true,
		titleKey: `${SY}.copyright.name`, descriptionKey: `${SY}.copyright.desc`
	},
	{
		id: 'fractions', name: 'Дроби', transform: convertFractions,
		group: 'symbols', risk: 'safe', enabledKey: 'enableFractions', defaultEnabled: true,
		titleKey: `${SY}.fractions.name`, descriptionKey: `${SY}.fractions.desc`
	},
	{
		id: 'apostrophe', name: 'Апостроф', transform: convertApostrophe,
		group: 'symbols', risk: 'safe', enabledKey: 'enableApostrophe', defaultEnabled: true,
		titleKey: `${SY}.apostrophe.name`, descriptionKey: `${SY}.apostrophe.desc`
	},
	{
		id: 'symbolsMisc', name: 'Двойной №', transform: convertSymbolsMisc,
		group: 'symbols', risk: 'moderate', enabledKey: 'enableSymbolsMisc', defaultEnabled: true,
		titleKey: `${SY}.symbolsMisc.name`, descriptionKey: `${SY}.symbolsMisc.desc`
	},
	{
		id: 'romanNumerals', name: 'Римские цифры', transform: convertRomanNumerals,
		group: 'symbols', risk: 'safe', enabledKey: 'enableRomanNumerals', defaultEnabled: true,
		titleKey: `${SY}.romanNumerals.name`, descriptionKey: `${SY}.romanNumerals.desc`
	},
	{
		id: 'wordRepeats', name: 'Повторы слов', transform: removeWordRepeats,
		group: 'symbols', risk: 'aggressive', enabledKey: 'enableWordRepeats', defaultEnabled: false,
		titleKey: `${SY}.wordRepeats.name`, descriptionKey: `${SY}.wordRepeats.desc`
	},
	{
		id: 'forceSpaces', name: 'Пробелы после знаков', transform: forceSpacesAfterPunct,
		group: 'symbols', risk: 'moderate', enabledKey: 'enableForceSpaces', defaultEnabled: true,
		titleKey: `${SY}.forceSpaces.name`, descriptionKey: `${SY}.forceSpaces.desc`
	},

	// ─── Числа и валюта ────────────────────────────────────────────
	{
		id: 'numberFormatting',
		uiOrder: 1, name: 'Формат чисел', transform: formatNumbers,
		group: 'numbers', risk: 'safe', enabledKey: 'enableNumberFormatting', defaultEnabled: true,
		titleKey: `${NM}.numberFormatting.name`, descriptionKey: `${NM}.numberFormatting.desc`,
		options: [{
			key: 'numberSeparator',
			nameKey: `${NM}.numberSeparator.name`,
			descriptionKey: `${NM}.numberSeparator.desc`,
			control: {
				type: 'dropdown',
				options: {
					nbsp: `${NM}.numberSeparator.nbsp`,
					narrow: `${NM}.numberSeparator.narrow`,
					space: `${NM}.numberSeparator.space`
				}
			}
		}, {
			key: 'decimalMark',
			nameKey: `${NM}.decimalMark.name`,
			descriptionKey: `${NM}.decimalMark.desc`,
			control: {
				type: 'dropdown',
				options: {
					comma: `${NM}.decimalMark.comma`,
					point: `${NM}.decimalMark.point`
				}
			}
		}]
	},
	{
		id: 'currency',
		uiOrder: 2, name: 'Валюта', transform: convertCurrency,
		group: 'numbers', risk: 'safe', enabledKey: 'enableCurrency', defaultEnabled: true,
		titleKey: `${NM}.currency.name`, descriptionKey: `${NM}.currency.desc`
	},
	{
		id: 'ordinals',
		uiOrder: 3, name: 'Порядковые', transform: fixOrdinals,
		group: 'numbers', risk: 'safe', enabledKey: 'enableOrdinals', defaultEnabled: true,
		titleKey: `${NM}.ordinals.name`, descriptionKey: `${NM}.ordinals.desc`
	},
	{
		id: 'isoDates',
		uiOrder: 4, name: 'ISO-даты', transform: convertIsoDates,
		group: 'numbers', risk: 'safe', enabledKey: 'enableIsoDates', defaultEnabled: true,
		titleKey: `${NM}.isoDates.name`, descriptionKey: `${NM}.isoDates.desc`,
		options: [{
			key: 'dateFormat',
			nameKey: `${NM}.isoDates.format.name`,
			descriptionKey: `${NM}.isoDates.format.desc`,
			control: { type: 'dropdown', options: {
				local: `${NM}.isoDates.format.local`,
				iso: `${NM}.isoDates.format.iso`
			} }
		}]
	},
	{
		id: 'phones',
		uiOrder: 6, name: 'Телефоны', transform: convertPhones,
		group: 'numbers', risk: 'moderate', enabledKey: 'enablePhones', defaultEnabled: true,
		titleKey: `${NM}.phones.name`, descriptionKey: `${NM}.phones.desc`,
		options: [{
			key: 'phoneFormat',
			nameKey: `${NM}.phones.format.name`,
			descriptionKey: `${NM}.phones.format.desc`,
			control: { type: 'dropdown', options: {
				plus7: `${NM}.phones.format.plus7`,
				eight: `${NM}.phones.format.eight`
			} }
		}]
	},
	{
		id: 'millionsNbsp',
		uiOrder: 5, name: 'Млн/млрд', transform: joinMillionsNbsp,
		group: 'numbers', risk: 'safe', enabledKey: 'enableMillionsNbsp', defaultEnabled: true,
		titleKey: `${NM}.millionsNbsp.name`, descriptionKey: `${NM}.millionsNbsp.desc`
	},

	// ─── Тире (расширенные) ────────────────────────────────────────
	{
		id: 'extendedDashes', uiOrder: 3, name: 'Расширенные тире', transform: extendDashes,
		group: 'quotesAndDashes', risk: 'safe', enabledKey: 'enableExtendedDashes', defaultEnabled: true,
		titleKey: `${QD}.extendedDashes.name`, descriptionKey: `${QD}.extendedDashes.desc`,
		options: [{
			key: 'dashStyle',
			nameKey: `${QD}.dashStyle.name`,
			descriptionKey: `${QD}.dashStyle.desc`,
			control: {
				type: 'dropdown',
				options: {
					em: `${QD}.dashStyle.em`,
					en: `${QD}.dashStyle.en`
				}
			}
		}]
	},

	// ─── Неразрывный дефис ─────────────────────────────────────────
	{
		id: 'nonBreakingHyphen', uiOrder: 4, name: 'Неразрывный дефис', transform: convertNonBreakingHyphen,
		group: 'quotesAndDashes', risk: 'moderate', enabledKey: 'enableNonBreakingHyphen', defaultEnabled: false,
		titleKey: `${QD}.nonBreakingHyphen.name`, descriptionKey: `${QD}.nonBreakingHyphen.desc`
	},
	{
		id: 'hyphenU2010', uiOrder: 5, name: 'Дефис U+2010', transform: convertHyphenU2010,
		group: 'quotesAndDashes', risk: 'moderate', enabledKey: 'enableHyphenU2010', defaultEnabled: false,
		titleKey: `${QD}.hyphenU2010.name`, descriptionKey: `${QD}.hyphenU2010.desc`
	},
	{
		id: 'figureDash', uiOrder: 6, name: 'Цифровое тире', transform: convertFigureDash,
		group: 'quotesAndDashes', risk: 'moderate', enabledKey: 'enableFigureDash', defaultEnabled: false,
		titleKey: `${QD}.figureDash.name`, descriptionKey: `${QD}.figureDash.desc`
	},

	// ─── Переносы ──────────────────────────────────────────────────
	{
		id: 'softHyphens', name: 'Мягкие переносы', transform: addSoftHyphens,
		group: 'hyphens', risk: 'safe', enabledKey: 'enableSoftHyphens', defaultEnabled: true,
		titleKey: 'settings.hyphens.softHyphens.name', descriptionKey: 'settings.hyphens.softHyphens.desc',
		options: [{
			key: 'minWordLength',
			nameKey: 'settings.hyphens.minWordLength.name',
			descriptionKey: 'settings.hyphens.minWordLength.desc',
			control: { type: 'slider', min: 3, max: 8, step: 1 }
		}, {
			key: 'hyphenExceptions',
			nameKey: 'settings.hyphens.exceptions.name',
			descriptionKey: 'settings.hyphens.exceptions.desc',
			control: { type: 'text', placeholder: 'слово, ещё' }
		}]
	},

	// ─── Склейки ───────────────────────────────────────────────────
	{
		id: 'functionWords', name: 'Служебные слова', transform: joinFunctionWords,
		group: 'spacesAndJoins', risk: 'safe', enabledKey: 'enableFunctionWords', defaultEnabled: true,
		titleKey: `${SP}.functionWords.name`, descriptionKey: `${SP}.functionWords.desc`
	},
	{
		id: 'shortWordsJoin', name: 'Короткие слова', transform: joinShortWords,
		group: 'spacesAndJoins', risk: 'moderate', enabledKey: 'enableShortWordsJoin', defaultEnabled: false,
		titleKey: `${SP}.shortWords.name`, descriptionKey: `${SP}.shortWords.desc`
	},
	{
		id: 'particles', name: 'Частицы', transform: joinParticles,
		group: 'spacesAndJoins', risk: 'safe', enabledKey: 'enableParticles', defaultEnabled: true,
		titleKey: `${SP}.particles.name`, descriptionKey: `${SP}.particles.desc`
	},
	{
		id: 'addressParts', name: 'Адресные части', transform: joinAddressParts,
		group: 'spacesAndJoins', risk: 'safe', enabledKey: 'enableAddressParts', defaultEnabled: true,
		titleKey: `${SP}.addressParts.name`, descriptionKey: `${SP}.addressParts.desc`
	},
	{
		id: 'references', name: 'Ссылки', transform: joinReferences,
		group: 'spacesAndJoins', risk: 'safe', enabledKey: 'enableReferences', defaultEnabled: true,
		titleKey: `${SP}.references.name`, descriptionKey: `${SP}.references.desc`
	},
	{
		id: 'units', name: 'Единицы', transform: joinUnits,
		group: 'spacesAndJoins', risk: 'safe', enabledKey: 'enableUnits', defaultEnabled: true,
		titleKey: `${SP}.units.name`, descriptionKey: `${SP}.units.desc`
	},
	{
		id: 'numberWords', name: 'Числа и слова', transform: joinNumberWords,
		group: 'spacesAndJoins', risk: 'safe', enabledKey: 'enableNumberWords', defaultEnabled: true,
		titleKey: `${SP}.numberWords.name`, descriptionKey: `${SP}.numberWords.desc`
	},
	{
		id: 'parentheses', name: 'Скобки', transform: joinParentheses,
		group: 'spacesAndJoins', risk: 'safe', enabledKey: 'enableParentheses', defaultEnabled: true,
		titleKey: `${SP}.parentheses.name`, descriptionKey: `${SP}.parentheses.desc`
	},
	{
		id: 'numberAnyWord', name: 'NBSP после числа', transform: joinNumberAnyWord,
		group: 'spacesAndJoins', risk: 'safe', enabledKey: 'enableNumberAnyWord', defaultEnabled: true,
		titleKey: `${SP}.numberAnyWord.name`, descriptionKey: `${SP}.numberAnyWord.desc`
	},

	// ─── Расширенные NBSP ──────────────────────────────────────────
	{
		id: 'extendedNbsp', name: 'Инициалы, §, P.S.', transform: extendedNbsp,
		group: 'spacesAndJoins', risk: 'safe', enabledKey: 'enableExtendedNbsp', defaultEnabled: true,
		titleKey: `${SP}.extendedNbsp.name`, descriptionKey: `${SP}.extendedNbsp.desc`
	},
	{
		id: 'sentenceEndNbsp', name: 'NBSP в конце фразы', transform: sentenceEndNbsp,
		group: 'spacesAndJoins', risk: 'moderate', enabledKey: 'enableSentenceEndNbsp', defaultEnabled: true,
		titleKey: `${SP}.sentenceEndNbsp.name`, descriptionKey: `${SP}.sentenceEndNbsp.desc`
	},

	// ─── Тире и кавычки ────────────────────────────────────────────
	{
		id: 'dialogueDashes', uiOrder: 2, name: 'Диалоговые тире', transform: convertDialogueDashes,
		group: 'quotesAndDashes', risk: 'aggressive', enabledKey: 'enableDialogueDashes', defaultEnabled: false,
		titleKey: `${QD}.dialogueDashes.name`, descriptionKey: `${QD}.dialogueDashes.desc`
	},
	{
		id: 'quotes', uiOrder: 1, name: 'Кавычки', transform: convertQuotes,
		group: 'quotesAndDashes', risk: 'safe', enabledKey: 'enableQuotes', defaultEnabled: true,
		titleKey: `${QD}.quotes.name`, descriptionKey: `${QD}.quotes.desc`,
		options: [{
			key: 'quoteStyle',
			nameKey: `${QD}.quoteStyle.name`,
			descriptionKey: `${QD}.quoteStyle.desc`,
			control: {
				type: 'dropdown',
				options: {
					guillemets: `${QD}.quoteStyle.guillemets`,
					german: `${QD}.quoteStyle.german`,
					english: `${QD}.quoteStyle.english`
				}
			}
		}]
	},

	// ─── Ёфикатор ──────────────────────────────────────────────────
	{
		id: 'yo', name: 'Ёфикатор', transform: applyYo,
		group: 'yo', risk: 'aggressive', enabledKey: 'enableYo', defaultEnabled: false,
		titleKey: 'settings.yo.enable.name', descriptionKey: 'settings.yo.enable.desc'
	},
	{
		id: 'yoContext', name: 'Ёфикатор: контекст', transform: applyYoContext,
		group: 'yo', risk: 'aggressive', enabledKey: 'enableYoContext', defaultEnabled: false,
		titleKey: 'settings.yo.context.name', descriptionKey: 'settings.yo.context.desc'
	},

	// ─── Пробелы ───────────────────────────────────────────────────
	{
		id: 'spaceCleanup', name: 'Лишние пробелы', transform: cleanupSpaces,
		group: 'spacesAndJoins', uiSection: 'spacesAndLines', uiOrder: 400,
		risk: 'safe', enabledKey: 'enableSpaceCleanup', defaultEnabled: true,
		titleKey: `${SP}.spaceCleanup.name`, descriptionKey: `${SP}.spaceCleanup.desc`
	},

	// ─── Пользовательские замены ───────────────────────────────────
	{
		id: 'customReplacements', name: 'Пользовательские замены', transform: applyCustomReplacements,
		group: 'advanced', risk: 'moderate', enabledKey: 'enableCustomReplacements', defaultEnabled: false,
		titleKey: 'settings.advanced.customReplacements.name',
		descriptionKey: 'settings.advanced.customReplacements.desc'
	},

	// ─── Заголовки без переносов (alwaysOn + собственный флаг) ─────
	{
		id: 'noHyphensInHeadings',
		name: 'Заголовки без переносов',
		transform: stripHeadingSoftHyphens,
		group: 'hyphens',
		risk: 'moderate',
		alwaysOn: true,
		toggleKey: 'enableNoHyphensInHeadings',
		defaultEnabled: false,
		titleKey: 'settings.hyphens.noHeadings.name',
		descriptionKey: 'settings.hyphens.noHeadings.desc'
	},

	// ─── Форма неразрывных пробелов (политика, alwaysOn) ───────────
	{
		id: 'nbspStyle',
		name: 'Форма неразрывных пробелов',
		transform: applyNbspStyle,
		group: 'spacesAndJoins',
		risk: 'aggressive',
		alwaysOn: true,
		defaultEnabled: true,
		uiOrder: 200,
		titleKey: `${SP}.nbspStyle.name`,
		descriptionKey: `${SP}.nbspStyle.desc`,
		options: [{
			key: 'nbspSymbol',
			nameKey: `${SP}.nbspStyle.symbol.name`,
			descriptionKey: `${SP}.nbspStyle.symbol.desc`,
			control: {
				type: 'dropdown',
				options: {
					nbsp: `${SP}.nbspStyle.symbol.nbsp`,
					narrow: `${SP}.nbspStyle.symbol.narrow`,
					space: `${SP}.nbspStyle.symbol.space`
				}
			}
		}]
	}
];

/** Ключи локализации группы «Структура». */
const ST = 'settings.structure';

/**
 * Структурные правила (релиз 3.0): отдельный проход после типографики.
 * В PIPELINE не входят — их запускает процессор (см. src/core/processor.ts).
 * Каждое правило включается своим тумблером; в UI распределены по секциям
 * (`uiSection`) и подгруппам (`subgroup`).
 */
export const STRUCTURAL_RULES: readonly RuleDefinition[] = [
	// ─── Секция «Склейки» ───────────────────────────────────────────
	{
		id: 'structHyphenatedLineBreaks', name: 'Склейка переносов', kind: 'structural',
		transform: structuralHyphenatedLineBreaks,
		group: 'structure', uiSection: 'spacesAndJoins', uiOrder: 500,
		risk: 'moderate', enabledKey: 'enableStructHyphenatedLineBreaks', defaultEnabled: false,
		titleKey: `${ST}.hyphenatedLineBreaks.name`, descriptionKey: `${ST}.hyphenatedLineBreaks.desc`
	},

	// ─── Секция «Пробелы и строки» ──────────────────────────────────
	{
		id: 'structTrailingSpaces', name: 'Хвостовые пробелы', kind: 'structural',
		transform: structuralTrailingSpaces,
		group: 'structure', uiSection: 'spacesAndLines', uiOrder: 500,
		risk: 'safe', enabledKey: 'enableStructTrailingSpaces', defaultEnabled: false,
		titleKey: `${ST}.trailingSpaces.name`, descriptionKey: `${ST}.trailingSpaces.desc`
	},
	{
		id: 'structBlankLines', name: 'Пустые строки', kind: 'structural',
		transform: structuralBlankLines,
		group: 'structure', uiSection: 'spacesAndLines', uiOrder: 510,
		risk: 'moderate', enabledKey: 'enableStructBlankLines', defaultEnabled: false,
		titleKey: `${ST}.blankLines.name`, descriptionKey: `${ST}.blankLines.desc`
	},
	{
		id: 'structFinalNewline', name: 'Перевод строки в конце', kind: 'structural',
		transform: structuralFinalNewline,
		group: 'structure', uiSection: 'spacesAndLines', uiOrder: 520,
		risk: 'safe', enabledKey: 'enableStructFinalNewline', defaultEnabled: false,
		titleKey: `${ST}.finalNewline.name`, descriptionKey: `${ST}.finalNewline.desc`
	},
	{
		id: 'structBlockquoteStyle', name: 'Пробел в цитате', kind: 'structural',
		transform: structuralBlockquoteStyle,
		group: 'structure', uiSection: 'spacesAndLines', uiOrder: 530,
		risk: 'safe', enabledKey: 'enableStructBlockquoteStyle', defaultEnabled: false,
		titleKey: `${ST}.blockquoteStyle.name`, descriptionKey: `${ST}.blockquoteStyle.desc`
	},
	{
		id: 'structLinkSpacing', name: 'Пробелы в ссылках', kind: 'structural',
		transform: structuralLinkSpacing,
		group: 'structure', uiSection: 'spacesAndLines', uiOrder: 540,
		risk: 'safe', enabledKey: 'enableStructLinkSpacing', defaultEnabled: false,
		titleKey: `${ST}.linkSpacing.name`, descriptionKey: `${ST}.linkSpacing.desc`
	},

	// ─── Секция «Структура»: Заголовки / Списки / Сноски ────────────
	{
		id: 'structHeadingPunctuation', name: 'Пунктуация в заголовке', kind: 'structural',
		transform: structuralHeadingPunctuation, subgroup: `${ST}.group.headings`,
		group: 'structure', uiSection: 'structure', uiOrder: 500,
		risk: 'safe', enabledKey: 'enableStructHeadingPunctuation', defaultEnabled: false,
		titleKey: `${ST}.headingPunctuation.name`, descriptionKey: `${ST}.headingPunctuation.desc`
	},
	{
		id: 'structBulletMarkers', name: 'Маркеры списка', kind: 'structural',
		transform: structuralBulletMarkers, subgroup: `${ST}.group.lists`,
		group: 'structure', uiSection: 'structure', uiOrder: 510,
		risk: 'safe', enabledKey: 'enableStructBulletMarkers', defaultEnabled: false,
		titleKey: `${ST}.bulletMarkers.name`, descriptionKey: `${ST}.bulletMarkers.desc`
	},
	{
		id: 'structEmptyListMarkers', name: 'Пустые маркеры списка', kind: 'structural',
		transform: structuralEmptyListMarkers, subgroup: `${ST}.group.lists`,
		group: 'structure', uiSection: 'structure', uiOrder: 511,
		risk: 'moderate', enabledKey: 'enableStructEmptyListMarkers', defaultEnabled: false,
		titleKey: `${ST}.emptyListMarkers.name`, descriptionKey: `${ST}.emptyListMarkers.desc`
	},
	{
		id: 'structUnorderedStyle', name: 'Единый маркер списка', kind: 'structural',
		transform: structuralUnorderedStyle, subgroup: `${ST}.group.lists`,
		group: 'structure', uiSection: 'structure', uiOrder: 512,
		risk: 'moderate', enabledKey: 'enableStructUnorderedStyle', defaultEnabled: false,
		titleKey: `${ST}.unorderedStyle.name`, descriptionKey: `${ST}.unorderedStyle.desc`
	},
	{
		id: 'structListMarkerSpace', name: 'Пробел после маркера', kind: 'structural',
		transform: structuralListMarkerSpace, subgroup: `${ST}.group.lists`,
		group: 'structure', uiSection: 'structure', uiOrder: 513,
		risk: 'safe', enabledKey: 'enableStructListMarkerSpace', defaultEnabled: false,
		titleKey: `${ST}.listMarkerSpace.name`, descriptionKey: `${ST}.listMarkerSpace.desc`
	},
	{
		id: 'structConsecutiveListMarkers', name: 'Повторяющиеся маркеры', kind: 'structural',
		transform: structuralConsecutiveListMarkers, subgroup: `${ST}.group.lists`,
		group: 'structure', uiSection: 'structure', uiOrder: 514,
		risk: 'moderate', enabledKey: 'enableStructConsecutiveListMarkers', defaultEnabled: false,
		titleKey: `${ST}.consecutiveListMarkers.name`, descriptionKey: `${ST}.consecutiveListMarkers.desc`
	},
	{
		id: 'structListBlankLines', name: 'Пустые строки в списке', kind: 'structural',
		transform: structuralListBlankLines, subgroup: `${ST}.group.lists`,
		group: 'structure', uiSection: 'structure', uiOrder: 515,
		risk: 'moderate', enabledKey: 'enableStructListBlankLines', defaultEnabled: false,
		titleKey: `${ST}.listBlankLines.name`, descriptionKey: `${ST}.listBlankLines.desc`
	},
	{
		id: 'structSpaceAroundChars', name: 'Пробелы вокруг символов', kind: 'structural',
		transform: structuralSpaceAroundChars,
		group: 'structure', uiSection: 'spacesAndLines', uiOrder: 545,
		risk: 'moderate', enabledKey: 'enableStructSpaceAroundChars', defaultEnabled: false,
		titleKey: `${ST}.spaceAroundChars.name`, descriptionKey: `${ST}.spaceAroundChars.desc`,
		options: [{
			key: 'spaceAroundChars',
			nameKey: `${ST}.spaceAroundChars.set.name`,
			descriptionKey: `${ST}.spaceAroundChars.set.desc`,
			control: { type: 'text', placeholder: '/ | :' }
		}]
	},
	{
		id: 'structFootnotePunctuation', name: 'Сноска после пунктуации', kind: 'structural',
		transform: structuralFootnotePunctuation, subgroup: `${ST}.group.footnotes`,
		group: 'structure', uiSection: 'structure', uiOrder: 520,
		risk: 'safe', enabledKey: 'enableStructFootnotePunctuation', defaultEnabled: false,
		titleKey: `${ST}.footnotePunctuation.name`, descriptionKey: `${ST}.footnotePunctuation.desc`
	}
];

/**
 * Публичные стабильные идентификаторы правил (инлайн + структурные).
 *
 * Это часть публичного контракта (как `rule_id` в polytypo): по ним
 * отключают правила (`disabledRuleIds`), группируют статистику и строят
 * фикстуры. Переименование id — ломающее изменение; список зафиксирован
 * снапшотом в tests/rule-ids.test.ts.
 */
export const RULE_IDS: readonly string[] = [...RULES, ...STRUCTURAL_RULES].map((rule) => rule.id);

