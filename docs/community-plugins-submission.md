# Заявка в Obsidian Community Plugins

Статус: **подготовлено, отправка заблокирована**.

## Блокеры

- Публичный GitHub-репозиторий `RUV64/ruTypographOB` сейчас недоступен: GitHub API возвращает `404`, у пользователя `RUV64` нет публичных репозиториев.
- `origin` указывает на GitLab (`gitlab.sovtehsnab.ru`), а для каталога Obsidian нужен публичный GitHub-репозиторий.
- Нет GitHub Release с `main.js` и `manifest.json` для версии из `manifest.json`.

Пока блокеры не устранены, PR в `obsidianmd/obsidian-releases` отправлять нельзя: бот отклонит заявку.

## Чек-лист перед отправкой

- [ ] Публичный GitHub-репозиторий с исходниками.
- [ ] В корне репозитория: `README.md`, `LICENSE`, `manifest.json`, `versions.json`.
- [ ] `id` в `manifest.json` не содержит `obsidian` (сейчас `rutypograph-ob` — ок).
- [ ] `description` не длиннее 250 символов, заканчивается точкой, без эмодзи (сейчас 211 символов — ок).
- [ ] Тег GitHub Release совпадает с `version` в `manifest.json` (сейчас `2.3.3`, тег `v2.3.3`).
- [ ] В Release приложены `main.js` и `manifest.json`; `styles.css` опционален.
- [ ] `minAppVersion` соответствует реально требуемой версии Obsidian.
- [ ] `npm run lint`, `npm test`, `npm run build` проходят на Node 24.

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

1. Создать публичный GitHub-репозиторий и запушить актуальную ветку.
2. Проверить, что GitHub Actions собирает проект на Node 24.
3. Поставить тег `v2.3.3` и запушить его: workflow `release.yml` создаст GitHub Release.
4. Проверить ассеты релиза: `main.js`, `manifest.json` (при наличии — `styles.css`).
5. Форкнуть `obsidianmd/obsidian-releases`.
6. Добавить запись выше в `community-plugins.json`, сохранив валидный JSON.
7. Создать PR с заголовком `Add plugin: ruTypographOB`.
8. Заполнить чек-боксы шаблона PR и дождаться метки `Ready for review`.
9. Исправлять замечания в том же PR, не открывая новый.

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
