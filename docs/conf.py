"""Sphinx-конфигурация документации проекта ruTypographOB.

Проект — плагин типографики для Obsidian (TypeScript/Node.js). Документация
собирается из:

* Markdown-источников самого проекта (``docs/*.md``, ``README.md``,
  ``CHANGELOG.md``, ``spec/README.md``, ``keyboard-layout/README.md``);
* API-справочника по TypeScript, который генерируется расширением
  ``docs/_ext/tsapidoc.py`` из исходников ``src/**/*.ts``.

Сборка::

    cd docs
    make html            # результат: docs/_build/html/index.html
    make livehtml        # авто-пересборка (требует sphinx-autobuild)

Требования ставятся из ``docs/requirements.txt`` (цель ``make install``).
"""

from __future__ import annotations

import datetime
import json
import os
import sys
from pathlib import Path

# ─── Пути ────────────────────────────────────────────────────────────────
CONF_DIR = Path(__file__).resolve().parent  # docs/
ROOT_DIR = CONF_DIR.parent  # корень репозитория

# Локальные расширения (tsapidoc).
sys.path.insert(0, str(CONF_DIR / "_ext"))


def _load_json(path: Path) -> dict:
    """Читает JSON-файл, возвращая {} при любой ошибке (чтобы сборка не падала)."""
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


_pkg = _load_json(ROOT_DIR / "package.json")
_manifest = _load_json(ROOT_DIR / "manifest.json")

# ─── Метаданные проекта ──────────────────────────────────────────────────
project = "ruTypographOB"
author = _pkg.get("author", "Yuri Rodionov")
copyright = f"{datetime.date.today().year}, {author}"  # noqa: A001 (требование Sphinx)

release = str(_manifest.get("version") or _pkg.get("version") or "0.0.0")
version = ".".join(release.split(".")[:2])

# ─── Общие настройки ─────────────────────────────────────────────────────
language = "ru"
root_doc = "index"
source_suffix = {
    ".rst": "restructuredtext",
    ".md": "markdown",
}

# Файлы/каталоги, которые Sphinx не должен обрабатывать как документы.
exclude_patterns = [
    "_build",
    "_ext",
    "_static",
    "_templates",
    "_locales",
    "_config.yml",  # Jekyll-конфиг сайта docs/
    "requirements.txt",
    "Makefile",
    "conf.py",
    "Thumbs.db",
    ".DS_Store",
    "index.md",  # главная Jekyll-сайта; включается в index.rst
    # Виртуальные окружения и служебные каталоги (если лежат внутри docs/).
    ".venv",
    ".venv*",
    "venv",
    "env",
    ".tox",
    "node_modules",
    "_ignore",
    "keyboard-layout",
    "release",
    "spec",
    ".git",
    ".github",
]

# ─── Расширения ──────────────────────────────────────────────────────────
extensions = [
    "myst_parser",
    "sphinx.ext.autodoc",
    "sphinx.ext.napoleon",
    "sphinx.ext.viewcode",
    "sphinx.ext.autosectionlabel",
    "sphinx.ext.todo",
    "sphinxcontrib.mermaid",
]

# ─── Генератор API ───────────────────────────────────────────────────────
# Какой способ формирует каталог docs/api/ (страницы подключаются через api.md):
#   • tsapidoc  — встроенное расширение docs/_ext/tsapidoc.py (по умолчанию);
#   • typedoc   — Markdown, сгенерированный TypeDoc + typedoc-plugin-markdown
#                 (перед сборкой; см. targets api-typedoc в Makefile).
# Переключается переменной окружения RT_DOCS_API (её выставляет Makefile).
API_MODE = os.environ.get("RT_DOCS_API", "tsapidoc")
if API_MODE == "tsapidoc":
    extensions.append("tsapidoc")

# ─── MyST (Markdown) ─────────────────────────────────────────────────────
myst_enable_extensions = [
    "colon_fence",  # ::: и ``` для директив
    "deflist",  # списки определений
    "fieldlist",
    "tasklist",  # - [ ] / - [x]
    "attrs_inline",  # {.class} / {#id} на инлайн-элементах
    "strikethrough",
    "substitution",  # {{ var }}
    "dollarmath",  # $…$ и $$…$$
    "amsmath",
    "html_image",  # <img> в Markdown
]
myst_heading_anchors = 3  # авто-анкоры для заголовков до H3
myst_url_schemes = ("http", "https", "mailto", "ftp", "obsidian")

# ─── Label-links ─────────────────────────────────────────────────────────
autosectionlabel_prefix_document = True  # избегаем дублей анкоров между файлами

# ─── TODO ────────────────────────────────────────────────────────────────
todo_include_todos = False

# ─── Настройки генератора API (tsapidoc) ─────────────────────────────────
# Путь к исходникам — относительно этого каталога (docs/).
tsapidoc_src = "../src"
# Куда складывать сгенерированные страницы (относительно docs/, каталог в .gitignore).
tsapidoc_out = "api"
# Каталоги внутри src/, которые не документируются.
tsapidoc_exclude_dirs = ["vendor", "generated"]
# Заголовок-ссылка «Исходник» (шаблон; {path} — путь к .ts относительно корня).
tsapidoc_source_url = ""

# ─── Предупреждения ──────────────────────────────────────────────────────
suppress_warnings = [
    "myst.header",
    "myst.xref_missing",
    "myst.strikethrough",  # ~~…~~ поддерживается только для HTML (наш вывод)
    "myst.topmatter",  # front matter некоторых заметок — не строго валидный YAML
    "toc.not_included",
    "misc.highlighting_failure",
    "autosectionlabel",  # дубли заголовков в CHANGELOG/планах — ожидаемы
    # Квадратные скобки в JSDoc (напр. «[1]», «[а-яё]») MyST принимает за
    # сноски/ссылки; это ожидаемо для сгенерированного API (tsapidoc их
    # экранирует, TypeDoc — нет).
    "docutils",
]

# ─── HTML ────────────────────────────────────────────────────────────────
html_theme = "sphinx_rtd_theme"
html_title = f"{project} {release}"
html_last_updated_fmt = "%Y-%m-%d"
html_show_sourcelink = False
html_search_language = "ru"
html_theme_options = {
    "collapse_navigation": False,
    "sticky_navigation": True,
    "navigation_depth": 3,
    "titles_only": False,
    "prev_next_buttons_location": "both",
}

# ─── Прочее ──────────────────────────────────────────────────────────────
pygments_style = "friendly"
nitpicky = False
numfig = False
