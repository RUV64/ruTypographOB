# `typography`

Исходный файл: `src/typography.ts`

Оркестратор применения типографики.

Три режима:
  • hyphens-only    — только мягкие переносы (без превью, без остальных правил);
  • full            — полный пайплайн (все включённые в настройках правила);
  • typography-only — всё, кроме мягких переносов.

Общая схема для всех режимов:
  выделение или весь файл
     → processTypographText (protect → normalize → pipeline → restore)
     → превью-модалка (опционально)
     → replaceEditorContent / replaceSelection

Хост передаёт зависимости (settings, hypher, yoDictionary) —
типограф не создаёт их сам. Это позволяет тестировать
applyTypography с фейковым hypher без Obsidian App.

## Экспорт

### реэкспорт `TypographyMode`

```typescript
export type { TypographyMode } from './core/settings';
```

### интерфейс `TypographerHost`

```typescript
export interface TypographerHost
```

Что функциям нужно от плагина. Структурная типизация —
RuTypographOBPlugin автоматически подходит (у него есть app/settings/
hypher/yoDictionary/yoStatus/saveSettings).

Явный интерфейс, а не `RushyfenPlugin` напрямую, позволяет:
  • тестировать без полного плагина;
  • переиспользовать код в других контекстах (например, batch-обработка).

### функция `applyTypography`

```typescript
export function applyTypography(host: TypographerHost, editor: Editor, mode: TypographyMode): void
```

Применяет типографику в выбранном режиме.

Порядок:
  1. Прочитать выделение или весь файл + позицию курсора.
  2. Если ёфикатор включён, но словарь пуст и в customReplacements
     нет ё-слов — предупредить (иначе пользователь удивляется,
     почему «елка» не стала «ёлкой»).
  3. Прогнать пайплайн.
  4. Если не изменилось — Notice «Изменений не найдено».
  5. Если превью включено и не hyphens-only — показать модалку.
  6. Иначе — применить сразу.

### функция `removeAllTypography`

```typescript
export function removeAllTypography(host: TypographerHost, editor: Editor): void
```

Удаление всех типографских символов из файла.

ВАЖНО: деструктивно — удаляет ВСЕ &nbsp;/&shy;/\u00A0/\u00AD,
даже вставленные вручную. Сначала confirmation-модалка.

Не использует protect() — команда позиционируется как «убрать всё»,
пользователь может случайно применить типографику к коду и хочет
почистить именно там.

### реэкспорт `addSoftHyphens`

```typescript
export { addSoftHyphens };
```

Реэкспорт для main.ts (чтобы не было глубоких импортов transforms/hyphens).
