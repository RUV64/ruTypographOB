# `changelog`

Исходный файл: `src/changelog.ts`

Краткие заметки о выпусках для окна «Что нового» (RFC 0001).

Зачем отдельно от locales/*.json: это данные о релизах, а не строки UI.
Тексты есть в ru и en; для be/uk используется русский, для остальных —
английский. Локализованные заголовок/кнопки окна лежат в locales/*.json.

Важно: при выпуске новой версии добавьте сюда запись с её номером —
это проверяет tests/changelog.test.ts (для текущей версии из manifest.json).

## Экспорт

### константа `CHANGELOG_URL`

```typescript
export const CHANGELOG_URL = 'https://github.com/RUV64/ruTypographOB/releases';
```

Где посмотреть полный список изменений.

### функция `getVersionHighlights`

```typescript
export function getVersionHighlights(version: string, locale: Locale): string[] | undefined
```

Заметки о выпуске: ru для ru/be/uk, иначе — английские.
