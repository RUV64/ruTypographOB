# API-справочник (TypeScript)

Страницы в этом разделе генерируются из исходников `src/**/*.ts` (каталог
`docs/api/`, в `.gitignore`). Есть два взаимозаменяемых генератора:

- **tsapidoc** (по умолчанию) — встроенное расширение `docs/_ext/tsapidoc.py`:
  компактный обзор по модулям;
- **TypeDoc** + **typedoc-plugin-markdown** — стандартный инструмент TypeScript,
  генерирует Markdown перед сборкой Sphinx.

```bash
make html                 # API через tsapidoc (по умолчанию)
make html API=typedoc     # API через TypeDoc + typedoc-plugin-markdown
```

Каталоги `src/vendor` и `src/generated` исключены. Состав разделов зависит от
выбранного генератора.

```{toctree}
:maxdepth: 1
:glob:

api/*
```
