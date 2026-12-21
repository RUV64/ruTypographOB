# `rules/help`

Исходный файл: `src/rules/help.ts`

Справка по параметрам (RFC 0001, Фазы 2b и 3b).

Храним отдельно от `locales/*.json`, чтобы не нарушать инвариант
«наборы ключей во всех локалях совпадают»: справка есть в `ru` и `en`,
для остальных языков используется английский fallback (кроме be/uk —
они читают русский).

Виды текстов:
  • справка по правилам (короткая, 1–2 предложения + пример «до → после»);
  • справка по прочим настройкам;
  • развёрнутая справка по пользовательским заменам (пункты + ссылка).

Невидимые символы (NBSP/SHY) в примерах показываются видимыми знаками:
это делает модалка справки через `visualizeInvisibles()`.

## Экспорт

### интерфейс `HelpLink`

```typescript
export interface HelpLink
```

Ссылка на внешнюю документацию.

### интерфейс `HelpEntry`

```typescript
export interface HelpEntry
```

Запись справки: краткое описание + необязательные пункты и ссылки.

### константа `RULE_HELP_RU`

```typescript
export const RULE_HELP_RU: HelpMap
```

Короткая справка по правилам. Ключ — `RuleDefinition.id`.
Примеры намеренно содержат настоящие NBSP/SHY: модалка покажет их как ␣/¬.

### константа `RULE_HELP_EN`

```typescript
export const RULE_HELP_EN: HelpMap
```

### функция `getRuleHelp`

```typescript
export function getRuleHelp(ruleId: string, locale: Locale): string | undefined
```

Короткая справка по правилу: ru для русской локали, иначе — английская версия.

### функция `getHelpEntry`

```typescript
export function getHelpEntry(id: string, locale: Locale): HelpEntry | undefined
```

Универсальная справка по параметру (правилу или настройке).

Порядок поиска: развёрнутая справка (замены) → справка по правилу →
справка по настройке. Возвращает undefined, если текста нет.
