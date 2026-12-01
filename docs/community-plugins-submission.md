# Заявка в Obsidian Community Plugins

Статус: **готово к отправке PR**.

## Блокеры

Блокеров нет: репозиторий публичный (`github.com/RUV64/ruTypographOB`), `origin` указывает только на GitHub, релиз `v2.3.3` опубликован с `main.js` и `manifest.json` (manifest внутри релиза — версия `2.3.3`).

## Чек-лист перед отправкой

- [x] Публичный GitHub-репозиторий с исходниками.
- [x] В корне репозитория: `README.md`, `README.en.md`, `LICENSE`, `manifest.json`, `versions.json`.
- [x] `id` в `manifest.json` не содержит `obsidian` (сейчас `rutypograph-ob` — ок).
- [x] `description` не длиннее 250 символов, заканчивается точкой, без эмодзи (сейчас 211 символов — ок).
- [x] Тег GitHub Release совпадает с `version` в `manifest.json` (сейчас `2.3.3`, тег `v2.3.3`).
- [x] В Release приложены `main.js` и `manifest.json`; `styles.css` опционален.
- [x] `npm run lint`, `npm test`, `npm run build` проходят локально.
- [ ] CI (GitHub Actions) на Node 24 зелёный после push.
- [ ] `minAppVersion` соответствует реально требуемой версии Obsidian.

> Примечание: тег `v2.3.3` и релиз созданы из прежней зеркальной истории репозитория, но их ассеты валидны (`manifest.json` — версия `2.3.3`). Перед следующей версией тег нужно ставить на коммит из `main`.

## Запись для `community-plugins.json`

Добавлять в конец массива. Поля должны совпадать с `manifest.json`.

```json
{
  "id": "rutypograph-ob",
  "name": "ruTypographOB",
  "author": "Yuri Rodionov",
  "description": "Типографика для русского текста в Obsidian: 40+ правил, live-режим, ёфикатор, paste-обработка, вложенные кавычки, пресеты, пользовательские замены. Локализация ru/en/be/uk/de/zh-CN/fr. Zero runtime dependencies.",
  "repo": "RUV64/ruTypographOB"
}
```

## Порядок действий

1. ✅ Создать публичный GitHub-репозиторий и запушить ветки/теги.
2. ✅ Убедиться, что `origin` указывает только на GitHub.
3. ✅ Опубликовать релиз `v2.3.3` с `main.js` и `manifest.json`.
4. ✅ Проверить ассеты релиза: `main.js`, `manifest.json` (при наличии — `styles.css`).
5. ✅ Проверить, что GitHub Actions собирает проект на Node 24.
6. Форкнуть `obsidianmd/obsidian-releases`.
7. Добавить запись выше в `community-plugins.json`, сохранив валидный JSON.
8. Создать PR с заголовком `Add plugin: ruTypographOB`.
9. Заполнить чек-боксы шаблона PR и дождаться метки `Ready for review`.
10. Исправлять замечания в том же PR, не открывая новый.

## Локальная проверка

```bash
npm run lint
npm test
npm run build

node -e "
const m = require('./manifest.json');
const errors = [];
if (m.id.includes('obsidian')) errors.push('id содержит obsidian');
if (m.description.length > 250) errors.push('description > 250 символов');
if (!m.description.endsWith('.')) errors.push('description без точки');
if (!/^\d+\.\d+\.\d+$/.test(m.version)) errors.push('version не x.y.z');
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('manifest OK:', m.id, m.version);
"
```

После публикации новые версии распространяются через GitHub Releases, повторная заявка в каталог не нужна.
