# `rules/ui`

Исходный файл: `src/rules/ui.ts`

Генерация настроек из реестра правил (RFC 0001).

Секции настроек смешивают инлайновые (`RULES`) и структурные (`STRUCTURAL_RULES`)
правила: секция каждого правила — `uiSection` (или `group` для инлайновых).
Подзаголовки (`subgroup`) применяются внутри секции (например, «Структура»).

## Экспорт

### тип `RuleSettingDefinition`

```typescript
export type RuleSettingDefinition = SettingDefinition &
```

Настройка правила с идентификатором справки.
`helpId` позволяет settings-tab прикрепить значок «?» к каждому параметру.

### константа `SETTINGS_SECTION_ORDER`

```typescript
export const SETTINGS_SECTION_ORDER: readonly string[] = [
```

Порядок секций настроек (совпадает с целевым UI).

### константа `SECTION_HEADING_KEY`

```typescript
export const SECTION_HEADING_KEY: Record<string, string>
```

Ключ заголовка секции в локалях.

### функция `rulesForSection`

```typescript
export function rulesForSection(section: string): RuleDefinition[]
```

Правила секции (инлайновые + структурные) в порядке отображения.

### функция `settingItemsForSection`

```typescript
export function settingItemsForSection(section: string): RuleSettingDefinition[]
```

Элементы секции: подзаголовки подгрупп, тумблеры, затем параметры правил.

### функция `rulesForGroup`

```typescript
export function rulesForGroup(group: RuleGroup): RuleDefinition[]
```

Группа правила (для документации/совместимости).
