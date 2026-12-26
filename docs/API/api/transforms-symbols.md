# `transforms/symbols`

Исходный файл: `src/transforms/symbols.ts`

Замены символов: многоточие, пунктуация, стрелки, math, копирайт,
апостроф, двойной «№», римские цифры, повторы, пробелы после знаков.

ВАЖНО: convertFractions вынесен в отдельный ./fractions (полный
набор из 17 дробей вместо 3).

## Экспорт

### константа `convertEllipsis`

```typescript
export const convertEllipsis: Transform = (text) =>
```

... → … (три и более точки).

### константа `fixPunctuation`

```typescript
export const fixPunctuation: Transform = (text) =>
```

Схлопывание повторяющейся пунктуации + #103 (?… → ?.., …,)

### константа `convertArrows`

```typescript
export const convertArrows: Transform = (text) =>
```

Стрелки. Порядок: длинные раньше коротких.

### константа `convertMathSymbols`

```typescript
export const convertMathSymbols: Transform = (text) =>
```

Математические символы. Порядок: `!=` до `!` и т.д.
Между цифрами `x`/`х` заменяется на знак умножения: «10 x 5» → «10×5».

### константа `convertCopyright`

```typescript
export const convertCopyright: Transform = (text) =>
```

(c) → ©, (tm) → ™, (r) → ®. Регистронезависимо.

### константа `convertApostrophe`

```typescript
export const convertApostrophe: Transform = (text) =>
```

Апостроф `'` → `’` (U+2019) между буквами.

### константа `convertSymbolsMisc`

```typescript
export const convertSymbolsMisc: Transform = (text) =>
```

Двойной знак номера: «№ №» → «№».

### константа `removeBOM`

```typescript
export const removeBOM: Transform = (text) =>
```

Удаление BOM в начале текста. alwaysOn — тумблера нет.

### константа `convertRomanNumerals`

```typescript
export const convertRomanNumerals: Transform = (text) =>
```

Римские числительные (кириллица → латиница).
Х (U+0425) → X, х → x, І (U+0406) → I, і → i.
Только для последовательностей ≥2 символов из набора.
Не трогает С (кириллическая) — слишком частая в тексте.

### константа `removeWordRepeats`

```typescript
export const removeWordRepeats: Transform = (text) =>
```

Удаление повторов слова: «и и» → «и».

### константа `forceSpacesAfterPunct`

```typescript
export const forceSpacesAfterPunct: Transform = (text) =>
```

Принудительный пробел после знаков `: , ; ! ? …`,
если за ними сразу буква (без пробела).
Не трогает цифры (`1,5`), точки (`.`) — там сокращения и десятичные.

### константа `normalizeNbsp`

```typescript
export const normalizeNbsp: Transform = (text) =>
```

Нормализация NBSP → пробел перед обработкой.
Полезно для строгой идемпотентности (все NBSP расставит заново).
По умолчанию ВЫКЛЮЧЕНО — теряет пользовательские NBSP.
