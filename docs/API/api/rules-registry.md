# `rules/registry`

Исходный файл: `src/rules/registry.ts`

Реестр правил типографики (RFC 0001, Фаза 1).

Единственный источник истины: порядок массива = порядок PIPELINE.
Из реестра выводятся PIPELINE, ключи-переключатели, (Фаза 2) настройки,
(Фаза 4) пресеты, (Фаза 5) документация.

Фаза 1 — «зеркало»: состав, порядок и имена 1:1 соответствуют прежнему
PIPELINE (проверяется снапшотами tests/rules-freeze.test.ts).

ВАЖНО: менять порядок можно только осознанно, обновив снапшоты и
добавив регрессионный тест.

## Экспорт

### константа `RULES`

```typescript
export const RULES: readonly RuleDefinition[] = [
```

### константа `STRUCTURAL_RULES`

```typescript
export const STRUCTURAL_RULES: readonly RuleDefinition[] = [
```

Структурные правила (релиз 3.0): отдельный проход после типографики.
В PIPELINE не входят — их запускает процессор (см. src/core/processor.ts).
Каждое правило включается своим тумблером; в UI распределены по секциям
(`uiSection`) и подгруппам (`subgroup`).

### константа `RULE_IDS`

```typescript
export const RULE_IDS: readonly string[] = [...RULES, ...STRUCTURAL_RULES].map((rule) => rule.id);
```

Публичные стабильные идентификаторы правил (инлайн + структурные).

Это часть публичного контракта (как `rule_id` в polytypo): по ним
отключают правила (`disabledRuleIds`), группируют статистику и строят
фикстуры. Переименование id — ломающее изменение; список зафиксирован
снапшотом в tests/rule-ids.test.ts.
