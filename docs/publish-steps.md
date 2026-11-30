Ниже — пошаговая инструкция, подготовленная под **фактическое состояние** репозитория на сейчас. Я файлы не менял и ничего не пушил.

## Что важно знать перед стартом

| Факт | Значение |
|---|---|
| Текущая ветка | `dev-lint`, коммит `08e3938 lint-fixes-hyph-rule`, рабочее дерево чистое |
| Ветка `main` | `ca167ce ver2.3.1-yo-fixes` — **позади**, но является предком `dev-lint`, поэтому fast-forward возможен |
| Версия в `manifest.json` / `package.json` / `versions.json` | `2.3.3` |
| Локальные теги | только `v1.6.1`; тег `v2.3.3` создаётся в шаге 6 |
| `origin` | GitLab `git@gitlab.sovtehsnab.ru:rodionov/rutypographob.git` |
| GitHub remote | отсутствует |
| `gh` CLI | не установлен; можно работать через веб or поставить |
| Git-личность | `CI Sync Bot <ci@bot>` — **обязательно переопределить** перед новыми коммитами |
| Node в оболочке | `v18.19.1`, но репозиторию нужен ≥22.12; через nvm доступен `v24.0.2` |

---

## Шаг 1. Подготовить локальную `main`

```bash
cd /home/yuri/Документы/rutypographob
source ~/.nvm/nvm.sh && nvm use 24      # или: export PATH="$HOME/.nvm/versions/node/v24.0.2/bin:$PATH"
node -v                                 # должно быть v24.x

git status --short                      # должно быть пусто

# Важно: замените на свой реальный адрес, иначе коммиты будут от bot'а
git config user.name  "Yuri Rodionov"
git config user.email "ваш@email.example"

git checkout main
git merge --ff-only dev-lint
git log -1 --oneline                    # ожидается 08e3938 lint-fixes-hyph-rule
```

`merge --ff-only` безопасен: `main` — предок `dev-lint`, конфликтов не будет.

### Прогнать проверки ещё раз уже на `main`

```bash
npm ci
npx tsc --noEmit
npm test
npm run test:coverage
npx oxlint@latest .
npm run fuzz
npm run build
unzip -l release/rutypograph-ob-v.2.3.3.zip
```

Ожидаемые цифры: **45 файлов / 694 теста**, покрытие **99,5 / 98,17 / 99,46 / 99,88 %**, линтер без ошибок, в архиве — `main.js`, `manifest.json`, `LICENSE`, `data/`, `locales/`.

> `release/*.zip` в `.gitignore` — это нормально, архи создаётся workflow и не коммитится.

---

## Шаг 2. Проверить скриншоты и README до публикации

Сейчас в README **нет ни одного скриншота**, а Obsidian на странице плагина берёт README именно из GitHub-репозитория. Поэтому лучше сделать это **до PR**.

Сделайте 3–5 PNG, например:

| Файл | Что показать |
|---|---|
| `docs/screenshots/01-settings.png` | вкладка настроек, группа «Переносы», новая опция «Не переносить слова в заголовках» |
| `docs/screenshots/02-live.png` | live-режим: текст до/после |
| `docs/screenshots/03-preview.png` | модалка превью с diff и статистикой |
| `docs/screenshots/04-commands.png` | палитра команд |
| `docs/screenshots/05-headings.png` | абзац с переносами + заголовок без переносов |

Добавьте в README относительными ссылками:

```markdown
![Настройки](docs/screenshots/01-settings.png)
```

Затем:

```bash
git add docs/screenshots README.md
git commit -m "docs: add screenshots for Community Plugins listing"
```

Если хотите зафиксировать Node в репозитории, добавьте `.nvmrc` со строкой `24` и тоже закоммитьте — это убережёт от ошибки `npm ci` под системным Node 18.

---

## Шаг 3. Создать публичный GitHub-репозиторий

### Через веб (без `gh`)

1. Войдите на GitHub как **RUV64**.
2. **New repository**.
3. Owner: `RUV64`, Repository name: `ruTypographOB`.
4. Description: `Russian typography plugin for Obsidian`.
5. Выберите **Public**.
6. **Не** ставьте галочки `Add a README`, `Add .gitignore`, `Choose a license` — репозиторий должен быть пустым.
7. Create repository.
8. Зайдите в **Settings → Actions → General → Actions permissions** и включите `Allow all actions and reusable workflows`.

### Если поставить `gh`

```bash
# например, через snap или apt — на выбор
gh auth login
gh repo create RUV64/ruTypographOB --public --description "Russian typography plugin for Obsidian"
```

---

## Шаг 4. Запушить `main` на GitHub

```bash
cd /home/yuri/Документы/rutypographob

# SSH-вариант (ключи уже есть); если ключ не привязан к GitHub — используйте HTTPS + PAT
git remote add github git@github.com:RUV64/ruTypographOB.git
# либо: git remote add github https://github.com/RUV64/ruTypographOB.git

git remote -v                          # origin = GitLab, github = новый remote
git push -u github main
```

Важно:

- `origin` оставлен GitLab — это нормально, вы **не** переписываете историю и не трогаете внутренний репозиторий.
- Не пушьте `dev-lint` и `develop` в GitHub — достаточно `main`.
- Старый тег `v1.6.1` пока **не пушьте**: он указывает на старый код и может сбить с толку. Ограничьтесь тегом `v2.3.3`.

После пуша зайдите в **Actions**: workflow `CI` должен пройти зелёным на Node 24.

---

## Шаг 5. Защитить `main`

GitHub → репозиторий → **Settings → Branches → Add branch ruleset / Add rule**:

- Branch name pattern: `main`
- `Require a pull request before merging` (для одного автора можно оставить выключенным, но дляmunity-плагина лучше включить)
- `Require status checks to pass before merging` → выбрать проверку `build` (из `.github/workflows/ci.yml`) — она появится в списке **после** первого зелёного прогона
- `Require branches to be up to date before merging`
- `Do not allow bypassing the above settings` / `Include administrators`
- `Block force pushes`, `Allow deletions` — выключить

---

## Шаг 6. Тег и GitHub Release

```bash
cd /home/yuri/Документы/rutypographob
git checkout main

git tag -a v2.3.3 -m "ruTypographOB 2.3.3"
git push github v2.3.3
```

Пуш тега запускает `.github/workflows/release.yml`:

1. `npm ci` на Node 24.
2. `npm run build`.
3. `softprops/action-gh-release` прикрепляет к Release:
   - `rutypograph-ob-v.2.3.3.zip`
   - `main.js`
   - `manifest.json`
   - `styles.css` — файла нет, но `fail_on_unmatched_files: false`, поэтому это не ошибка.

Проверьте результат:

```bash
curl -s https://api.github.com/repos/RUV64/ruTypographOB/releases/tags/v2.3.3 \
  | grep -o '"browser_download_url": *"[^"]*"'
```

В ответе должны быть ссылки на `main.js`, `manifest.json` и `rutypograph-ob-v.2.3.3.zip`.

Контрольное правило Obsidian: **тег Release должен точно совпадать с `version` в `manifest.json`** — здесь это `2.3.3`, совпадает.

---

## Шаг 7. BRAT-проверка в чистом vault

Это главный «живой» тег перед подачей в каталог.

1. Создайте **новый пустой vault** в Obsidian (не используйте рабочий).
2. Установите community-плагин **BRAT** (`obsidian42-brat`).
3. BRAT → **Add Beta plugin** → `https://github.com/RUV64/ruTypographOB.git` → выбрать `v2.3.3`.
4. Включите плагин в списке плагинов.

### Что проверить

- [ ] Вкладка настроек открывается, есть группа «Переносы» и опция «Не переносить слова в заголовках», **по умолчанию выключена**.
- [ ] Переключатель языка `auto / ru / en / be` работает; названия опций есть во всех трёх локалях.
- [ ] В палитре команд есть `apply-hyphens`, `full`, `typography-only`, `remove-all`.
- [ ] Словарь `data/yo.json` загрузился: «елка» → «ёлка».
- [ ] **ATX-заголовок** `# Программирование и документирование`: при включённой опции переносов в нём нет, а в абзаце ниже — есть.
- [ ] **Setext-заголовок**:
      ```markdown
      Программирование и документирование
      ===
      ```
      и вариант с `---` — оба обрабатываются так же.
- [ ] Уже существующие мягкие переносы (`\u00AD`) в заголовке удаляются.
- [ ] Инлайн-код внутри заголовка не трогается: `` # Код `xyz` в заголовке ``.
- [ ] Fenced code, таблицы, frontmatter, `#тег`, строки из 4 пробелов не принимаются за заголовки.
- [ ] `hyphens-only` не сбрасывает опцию «не переносить в заголовках» и не добавляет SHY в заголовки.
- [ ] Настройки сохраняются после перезапуска Obsidian.
- [ ] В консоли разработчика нет ошибок.

Если что-то не так — исправляете в `dev-lint`, повторяете Шаг 1 и Шаг 4, делаете **новый тег** (например `v2.3.4`) и уже его submitting-тегом. Перезаписывать `v2.3.3` нельзя.

---

## Шаг 8. PR в `obsidianmd/obsidian-releases`

### 8.1 Форк и ветка

1. На GitHub нажмите **Fork** на `obsidianmd/obsidian-releases` → владелец `RUV64`.
2. Клонируйте форк:
   ```bash
   cd /tmp/opencode
   git clone https://github.com/RUV64/obsidian-releases.git
   cd obsidian-releases
   git checkout -b add-rutypograph-ob
   ```

### 8.2 Правка `community-plugins.json`

Формат записи (проверен по текущему файлу репозитория) — **пять полей**:

```json
{
  "id": "rutypograph-ob",
  "name": "ruTypographOB",
  "author": "Yuri Rodionov",
  "description": "Russian typography for Obsidian: smart quotes, dashes, hyphens, non-breaking spaces and more, with live mode and ru/en/be locales.",
  "repo": "RUV64/ruTypographOB"
}
```

Добавьте блок **в конец массива**, перед последней `]`: у предыдущего объекта поставьте запятую.

Правила:

- `id` — точно как в `manifest.json`: `rutypograph-ob`.
- `repo` — только `owner/repo`, **без** `.git` и без `https://`.
- `description` — на английском, без рекламных лозунгов и эмодзи.
- **Не добавляйте** фразу `This plugin has not been manually reviewed by Obsidian staff.` — её проставляет модератор.

Проверки перед коммитом:

```bash
grep -i '"id": "rutypograph-ob"' community-plugins.json   # должно быть 1 совпадение
python3 -m json.tool community-plugins.json >/dev/null     # JSON валиден

git add community-plugins.json
git commit -m "Add ruTypographOB community plugin"
git push -u origin add-rutypograph-ob
```

### 8.3 Открыть PR

Откройте PR из `RUV64/obsidian-releases:add-rutypograph-ob` → `obsidianmd/obsidian-releases:master`.

Шаблон описания:

```markdown
### Plugin submission: ruTypographOB

- **Repo:** https://github.com/RUV64/ruTypographOB
- **Release:** https://github.com/RUV64/ruTypographOB/releases/tag/v2.3.3
- **License:** MIT (LICENSE in repo root and in release archive)
- **Version:** 2.3.3 (matches manifest.json and release tag)

Russian typography plugin: smart quotes, dashes, hyphens, non-breaking spaces, ёification, presets, custom replacements and live mode. Locales: ru/en/be. Zero runtime dependencies.

**Screenshots**
1. Settings — https://github.com/RUV64/ruTypographOB/blob/main/docs/screenshots/01-settings.png
2. Live mode — https://github.com/RUV64/ruTypographOB/blob/main/docs/screenshots/02-live.png
3. Preview modal — https://github.com/RUV64/ruTypographOB/blob/main/docs/screenshots/03-preview.png

**Checklist**
- [x] Public repo with source code and MIT license
- [x] Release with main.js and manifest.json
- [x] manifest id/version/minAppVersion valid
- [x] README and screenshots in repo
- [x] No runtime dependencies
- [x] Verified via BRAT in a clean vault
```

Если бот попросит — подпишите **CLA** (`cla.md` в корне `obsidian-releases`).

На замечания отвечайте **в том же PR**, новым PR не открывайте.

---

## Шаг 9. После принятия

1. Дождитесь_merge в `obsidian-releases`.
2. В Obsidian: Community Plugins → Browse → перезагрузите список → найдите `ruTypographOB` → установите.
3. Повторите короткий чек из Шага 7 уже на версии из каталога.
4. Необязательно: анонс на [форуме](https://forum.obsidian.md/c/share-showcase/9) и в Discord `#updates`.

---

## Частые ошибки, которых стоит избежать

- **Пушить из `dev-lint` напрямую как `main` без обновления локальной `main`** — лучше сделать `git checkout main && git merge --ff-only dev-lint`, как в Шаге 1.
- **Коммитить от `CI Sync Bot`** — переопределите `user.name` / `user.email`.
- **Запускать `npm ci` под системным Node 18** — `engines.node` требует `^22.12 || ^24 || >=26`, используйте `nvm use 24`.
- **Пушить старый тег `v1.6.1`** — он не имеет отношения к релизу 2.3.3.
- **Питать `repo` как URL** — формат только `RUV64/ruTypographOB`.
- **Менять `manifest.json` после тега** — Obsidian возьмёт версию из манифеста, а файлы из Release; рассинхрон приведёт к «не найдено обновление». README можно менять без нового тега, манифест — нельзя.
