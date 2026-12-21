# `transforms/custom-legacy`

Исходный файл: `src/transforms/custom-legacy.ts`

Разбор и миграция «пользовательских замен» (RFC 0001, Фаза 2c).

Новый формат (три отдельные секции, каждая — свой простой синтаксис):
  • Замены (customRulesText):
      # комментарий
      текст -> замена               — литеральная замена
      ~регулярка/флаги -> замена    — регулярка (флаги после последнего «/»)
  • Защита (protectedPhrasesText):
      фраза                          — не типографировать
      фраза -> замена                — принудительная замена
  • Свои ё-слова (yoWordsText):
      елка -> ёлка

Здесь же — разбор СТАРОГО формата (`customReplacements`) и миграция
старой строки в три новые секции (без потерь).

## Экспорт

### интерфейс `ParsedRule`

```typescript
export interface ParsedRule
```

### функция `parseRulesText`

```typescript
export function parseRulesText(text: string): ParsedRule[]
```

Разбор нового формата секции «Замены».

### функция `parseYoWords`

```typescript
export function parseYoWords(text: string): Array<{ wrong: string; right: string }>
```

Разбор секции «Свои ё-слова»: `елка -> ёлка`.

### функция `parseLegacyYoWords`

```typescript
export function parseLegacyYoWords(text: string): Array<{ wrong: string; right: string }>
```

Извлекает ё-слова из УСТАРЕВШЕГО поля `customReplacements`:
строки с «ё» без «|» (например, «ёлка»). Строки-замены и защиты
(`!`), а также комментарии — пропускаются.

### функция `parseProtectedPhrases`

```typescript
export function parseProtectedPhrases(text: string): Array<{ phrase: string; replacement: string | null }>
```

Разбор секции «Защита»: `фраза` или `фраза -> замена`.

### функция `parseProtectedLines`

```typescript
export function parseProtectedLines(text: string): Array<{ phrase: string; replacement: string | null }>
```

Разбирает строки защит, начинающиеся с «!»: `!фраза` или `!фраза -> замена`.
Возвращает фразы в порядке следования; используется в protect().

### функция `parseLegacyReplacements`

```typescript
export function parseLegacyReplacements(text: string): ParsedRule[]
```

Разбор СТАРОГО формата в структурированные правила (для fallback и миграции).

### функция `migrateLegacy`

```typescript
export function migrateLegacy(text: string): { rulesText: string; protectedText: string; yoText: string }
```

Миграция старой строки в три новые секции (без потерь).
Идемпотентна: повторный вызов на результате вернёт то же.

### функция `combineProtectedLines`

```typescript
export function combineProtectedLines(customReplacements: string, protectedPhrasesText: string): string
```

Собирает защитные строки для protect() из двух источников:
устаревшего `customReplacements` (строки с `!`) и новой секции
`protectedPhrasesText`. Возвращает строку в старом формате (`!фраза`).
