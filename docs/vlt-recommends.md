# Интеграция `rutypograph-ob` с `vl-tools` — реализовано (3.6.0)

> План из этого документа **реализован в релизе 3.6.0**. Контракт —
> `vl-tools/docs/vl-contract.md` (`src/vl-api.ts`). Код интеграции —
> `src/vl-tools.ts`.

## Что сделано

- **Провайдер уровня 1 публикуется** из `onload()` и повторно по
  `app.workspace.onLayoutReady(...)` (на случай, если `vl-tools` загрузился
  позже). При выгрузке — `unregisterHandlers('rutypograph-ob')`.
  Публикация идемпотентна: `vl-tools` хранит провайдеров по `pluginId`.
- **Локализованные `title`** — из `t()` (провайдер не знает чужих i18n-ключей,
  поэтому `titleKey` не задаётся).
- **Иконки Lucide** проставлены и у групп, и у обработчиков.

## Группы и обработчики

| Группа | id | Обработчики (`rutypograph-ob:<id>`) |
|---|---|---|
| Типографика | `typography` | `apply-typography`, `apply-hyphens`, `apply-hyphens-and-typography`, `remove-all-typography`, `typograph-check` |
| Ёфикатор | `yo` | `yoficator-report`, `add-yo-word` |
| Вид | `view` | `toggle-live-mode`, `toggle-invisible-chars`, `toggle-hints` |
| Пакетная обработка | `batch` | `typograph-folder`, `rollback-last-batch` |

Заголовок группы «Ёфикатор» переиспользует ключ `settings.groups.yo`; остальные
группы — `vl.groups.typography`, `vl.groups.view`, `vl.groups.batch`.

## Служебные команды — намеренно вне панели и палитры

Из палитры команд Obsidian **и** из провайдера убраны сервисные команды:
«Показать, что нового» (`show-whats-new`), импорт/экспорт настроек
(`import-settings`/`export-settings`), импорт/экспорт/управление ё-словами
(`import-yo-words`/`export-yo-words`/`manage-yo-words`). Палитра и панель —
про работу с текстом; код модалок сохранён как задел на будущие точки входа.

## Почему «основные команды» не отображались

До 3.6.0 провайдер не публиковался, а уровень 0 (реестр команд Obsidian)
требует **ручного** добавления пресета «Типографика» во «Внешние команды»
`vl-tools` (`constants/presets.json` → кнопка «Добавить» в настройках). Поскольку
пресет не добавлялся, в панели не было ни одной команды `rutypograph-ob`.
Теперь уровень 1 работает автоматически.

## Пример (актуальный вид)

```ts
// src/vl-tools.ts — публикация
publishProvider(app, buildVlProvider(host));

// провайдер:
{
    pluginId: 'rutypograph-ob',
    pluginName: t('vl.pluginName'),
    version: '1.0.0', // версия контракта
    groups: [
        { id: 'typography', title: t('vl.groups.typography'), icon: 'sparkles', order: 1 },
        // …
    ],
    handlers: [
        { id: 'apply-typography', title: t('commands.applyTypography'),
          group: 'typography', icon: 'sparkles',
          command: 'rutypograph-ob:apply-typography',
          available: (ctx) => ctx.editor !== null,
          run: (ctx) => host.applyTypography(ctx.editor, 'typography-only') },
        // …остальные
    ],
}
```

## Замечания

- `command` указывается у каждого обработчика — для подсказки и отката на
  уровень 0.
- Регистрация дублируется в `onload()` и `onLayoutReady()`, чтобы не зависеть
  от порядка загрузки плагинов.
