# `transforms/structural`

Исходный файл: `src/transforms/structural.ts`

Структурные правила (релиз 3.0).

В отличие от «инлайн»-правил пайплайна, эти правила работают построчно
и меняют структуру Markdown: хвостовые пробелы, пустые строки, финальный
перевод строки, пунктуация в заголовках.

Защита: строки внутри ```, ~~~, $$…$$ и frontmatter НЕ трогаются
(см. computeProtectedLines). Это критично — иначе правило испортит код.

Сигнатура совпадает с Transform, поэтому правила можно описывать в реестре
так же, как инлайн-правила, но запускать отдельным проходом.

## Экспорт

### константа `structuralTrailingSpaces`

```typescript
export const structuralTrailingSpaces: Transform = (text) =>
```

Хвостовые пробелы и табы в конце строк.

### константа `structuralBlankLines`

```typescript
export const structuralBlankLines: Transform = (text) =>
```

Схлопывает идущие подряд пустые строки до одной.
Пустые строки внутри защищённых блоков сохраняются.

### константа `structuralFinalNewline`

```typescript
export const structuralFinalNewline: Transform = (text) =>
```

Ровно один перевод строки в конце файла (не в пустом файле).

### константа `structuralHeadingPunctuation`

```typescript
export const structuralHeadingPunctuation: Transform = (text) =>
```

Убирает точку (и подобную пунктуацию) в конце заголовков ATX.
HTML-сущности (`&amp;`) и закрывающие «#» не задеваются.

### константа `structuralBulletMarkers`

```typescript
export const structuralBulletMarkers: Transform = (text) =>
```

Заменяет типографские маркеры списка (`•`, `·`, `‣`, `◦`, `▪`, `●`, `○`, `∙`)
на markdown-дефис. Частый результат вставки из Word/веба.

### константа `structuralEmptyListMarkers`

```typescript
export const structuralEmptyListMarkers: Transform = (text) =>
```

Удаляет пустые маркеры списка (строки, состоящие только из `-`/`*`/`+`/`1.`).

### константа `structuralFootnotePunctuation`

```typescript
export const structuralFootnotePunctuation: Transform = (text) =>
```

Ставит знак сноски `\[^n\]` ПОСЛЕ знака препинания (русская норма):
«слово\[^1\].» → «слово.\[^1\]».

### константа `structuralLinkSpacing`

```typescript
export const structuralLinkSpacing: Transform = (text) =>
```

Убирает пробелы внутри markdown-ссылок: `\[ текст \]( url )` → `\[текст\](url)`.

### константа `structuralUnorderedStyle`

```typescript
export const structuralUnorderedStyle: Transform = (text) =>
```

Единый маркер неупорядоченного списка: `*`/`+` (следом пробел) → `-`.

### константа `structuralBlockquoteStyle`

```typescript
export const structuralBlockquoteStyle: Transform = (text) =>
```

Пробел после `>` в цитате: `>текст` → `> текст`.

### константа `structuralHyphenatedLineBreaks`

```typescript
export const structuralHyphenatedLineBreaks: Transform = (text) =>
```

Склеивает строки, разорванные переносом с дефисом: «слово-\nпродолжение» →
«словопродолжение» (дефис убирается). Не трогает защищённые блоки и строки,
где следующая начинается не с буквы.
