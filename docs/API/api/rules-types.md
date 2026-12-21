# `rules/types`

Исходный файл: `src/rules/types.ts`

Типы реестра правил (RFC 0001, Фаза 1).

Реестр — единый источник истины о правилах: порядок пайплайна, флаги,
группы, риск, опции, справка и принадлежность пресетам.

## Экспорт

### тип `RuleGroup`

```typescript
export type RuleGroup
```

Группа правил. Совпадает с группами настроек, чтобы UI строился из реестра.

### тип `Risk`

```typescript
export type Risk = 'safe' | 'moderate' | 'aggressive';
```

Риск ложных срабатываний — для UI и документации.

### тип `PresetId`

```typescript
export type PresetId = 'strict' | 'soft' | 'publishing' | 'hyphens-only';
```

Идентификаторы пресетов (совпадают с id пресетов в настройках).

### интерфейс `RuleOption`

```typescript
export interface RuleOption
```

Параметр правила (например, minWordLength у переносов).
Заполняется в Фазе 2, когда настройки строятся из реестра.

### интерфейс `RuleDefinition`

```typescript
export interface RuleDefinition
```
