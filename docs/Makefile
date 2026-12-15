# Makefile для сборки документации ruTypographOB через Sphinx.
#
# Зависимости ставятся автоматически, без ручного venv:
#   • если установлен uv  → `uv run --no-project --with-requirements requirements.txt`;
#   • иначе               → создаётся локальное .venv и ставится requirements.txt.
#
#   make html        собрать HTML в _build/html
#   make livehtml    авто-пересборка (uv: добавится sphinx-autobuild)
#   make install     подготовить venv (при наличии uv не требуется)
#   make clean       удалить _build/ и api/ (окружение не трогает)
#   make clean-venv  удалить локальное .venv
#   make linkcheck / gettext / latexpdf / epub / dirhtml / singlehtml
#
# Переопределения:
#   make html PYTHON=python3     # свой интерпретатор (uv и venv не используются)
#   make html USE_UV=0           # принудительно venv + requirements.txt
#   make html SPHINXOPTS="-W --keep-going" BUILDDIR=/tmp/rt-docs

PROJECT = ruTypographOB

# Каталог с conf.py/index (текущий docs/) и каталог сборки.
SOURCEDIR    = .
BUILDDIR     = _build
REQUIREMENTS = requirements.txt

# Локальное окружение (нужно только если uv недоступен или USE_UV=0).
VENV       ?= .venv
VENV_STAMP  = $(VENV)/.installed
PYTHON     ?= $(VENV)/bin/python

# Использовать uv: auto (по умолчанию) | 1 | 0.
USE_UV ?= auto
UV     ?= uv
UV_BIN  = $(shell command -v $(UV) 2>/dev/null)

# Генератор API: tsapidoc (встроенный) | typedoc (TypeDoc + typedoc-plugin-markdown).
API ?= tsapidoc
# TypeDoc CLI — из devDependencies проекта (корень репозитория).
TYPEDOC = ../node_modules/.bin/typedoc

SPHINXOPTS    ?=
AUTOBUILDOPTS ?= --port 8000 --open-browser --watch ../src --watch ../README.md

# ─── Выбор способа запуска ───────────────────────────────────────────────
ifeq ($(origin PYTHON),command line)
  # Явно задан интерпретатор: ни uv, ни venv не используются.
  SPHINX       = $(PYTHON) -m sphinx
  AUTOBUILD    = $(PYTHON) -m sphinx_autobuild
  SPHINX_READY =
  RUN_MODE     = свой Python ($(PYTHON))
else ifeq ($(USE_UV),0)
  SPHINX       = $(VENV)/bin/python -m sphinx
  AUTOBUILD    = $(VENV)/bin/python -m sphinx_autobuild
  SPHINX_READY = $(VENV_STAMP)
  RUN_MODE     = venv ($(VENV), принудительно)
else ifneq ($(UV_BIN),)
  SPHINX       = $(UV_BIN) run --no-project --with-requirements $(REQUIREMENTS) sphinx-build
  AUTOBUILD    = $(UV_BIN) run --no-project --with-requirements $(REQUIREMENTS) --with sphinx-autobuild sphinx-autobuild
  SPHINX_READY =
  RUN_MODE     = uv ($(UV_BIN))
else
  SPHINX       = $(VENV)/bin/python -m sphinx
  AUTOBUILD    = $(VENV)/bin/python -m sphinx_autobuild
  SPHINX_READY = $(VENV_STAMP)
  RUN_MODE     = venv ($(VENV))
endif

# При выборе TypeDoc API генерируется до сборки Sphinx (в docs/api/).
ifeq ($(API),typedoc)
  API_PREP = api-typedoc
else
  API_PREP =
endif

# Sphinx с передачей выбранного генератора API (читается в conf.py).
SPHINX_RUN = RT_DOCS_API=$(API) $(SPHINX)

.PHONY: help install html dirhtml singlehtml livehtml clean clean-venv api api-typedoc \
        linkcheck gettext spelling doctest latex pdf latexpdf epub dummy

help:
	@echo "$(PROJECT) — сборка документации Sphinx"
	@echo "Режим запуска: $(RUN_MODE)   |   Генератор API: $(API)"
	@echo ""
	@echo "  make html        собрать HTML в $(BUILDDIR)/html"
	@echo "  make livehtml    авто-пересборка (нужен sphinx-autobuild)"
	@echo "  make install     подготовить venv (при наличии uv не требуется)"
	@echo "  make dirhtml     HTML с 'чистыми' URL"
	@echo "  make singlehtml  один HTML-файл"
	@echo "  make linkcheck   проверить внешние ссылки"
	@echo "  make gettext     извлечь строки для перевода (i18n)"
	@echo "  make latexpdf    собрать PDF через LaTeX (нужен TeX)"
	@echo "  make api-typedoc перегенерировать API через TypeDoc (в docs/api/)"
	@echo "  make clean       удалить $(BUILDDIR)/ и api/"
	@echo "  make clean-venv  удалить $(VENV)/"
	@echo ""
	@echo "Переменные: API=$(API) (tsapidoc|typedoc)  USE_UV=$(USE_UV)  BUILDDIR=$(BUILDDIR)"

# --- Окружение (только для venv-режима) ------------------------------------
$(VENV)/bin/python:
	python3 -m venv "$(VENV)"

$(VENV_STAMP): $(REQUIREMENTS)
	@test -x "$(VENV)/bin/python" || python3 -m venv "$(VENV)"
	"$(VENV)/bin/python" -m pip install --upgrade pip
	"$(VENV)/bin/python" -m pip install -r "$(REQUIREMENTS)"
	@touch "$(VENV_STAMP)"

install: $(VENV_STAMP)
	@echo "Окружение $(VENV) готово. Сборка: make html"
	@echo "(При наличии uv venv не нужен: make html сам поднимет uv-окружение.)"

# --- Основные сборки -------------------------------------------------------
html: $(SPHINX_READY) $(API_PREP)
	$(SPHINX_RUN) -b html $(SPHINXOPTS) "$(SOURCEDIR)" "$(BUILDDIR)/html"
	@echo "Готово: $(BUILDDIR)/html/index.html  (API: $(API))"

dirhtml: $(SPHINX_READY) $(API_PREP)
	$(SPHINX_RUN) -b dirhtml $(SPHINXOPTS) "$(SOURCEDIR)" "$(BUILDDIR)/dirhtml"
	@echo "Готово: $(BUILDDIR)/dirhtml/index.html  (API: $(API))"

singlehtml: $(SPHINX_READY) $(API_PREP)
	$(SPHINX_RUN) -b singlehtml $(SPHINXOPTS) "$(SOURCEDIR)" "$(BUILDDIR)/singlehtml"

livehtml: $(SPHINX_READY) $(API_PREP)
	RT_DOCS_API=$(API) $(AUTOBUILD) -b html $(SPHINXOPTS) $(AUTOBUILDOPTS) \
		"$(SOURCEDIR)" "$(BUILDDIR)/html"

# API через встроенное расширение tsapidoc (генерируется во время сборки).
api: $(SPHINX_READY)
	RT_DOCS_API=tsapidoc $(SPHINX) -b dummy $(SPHINXOPTS) "$(SOURCEDIR)" "$(BUILDDIR)/dummy"
	@echo "API-страницы (tsapidoc) обновлены в: api/"

# API через TypeDoc + typedoc-plugin-markdown → docs/api/.
api-typedoc:
	@test -x "$(TYPEDOC)" || (cd .. && npm ci --no-audit --no-fund)
	cd .. && ./node_modules/.bin/typedoc
	@echo "API-страницы (typedoc) обновлены в: api/"

# --- Проверки и утилиты ----------------------------------------------------
linkcheck: $(SPHINX_READY)
	$(SPHINX) -b linkcheck $(SPHINXOPTS) "$(SOURCEDIR)" "$(BUILDDIR)/linkcheck"

gettext: $(SPHINX_READY)
	$(SPHINX) -b gettext $(SPHINXOPTS) "$(SOURCEDIR)" "$(BUILDDIR)/gettext"

spelling: $(SPHINX_READY)
	$(SPHINX) -b spelling $(SPHINXOPTS) "$(SOURCEDIR)" "$(BUILDDIR)/spelling"

doctest: $(SPHINX_READY)
	$(SPHINX) -b doctest $(SPHINXOPTS) "$(SOURCEDIR)" "$(BUILDDIR)/doctest"

# --- Прочие форматы --------------------------------------------------------
latex: $(SPHINX_READY)
	$(SPHINX) -b latex $(SPHINXOPTS) "$(SOURCEDIR)" "$(BUILDDIR)/latex"

pdf: latex
	$(MAKE) -C "$(BUILDDIR)/latex" all-pdf

latexpdf: pdf

epub: $(SPHINX_READY)
	$(SPHINX) -b epub $(SPHINXOPTS) "$(SOURCEDIR)" "$(BUILDDIR)/epub"

dummy: $(SPHINX_READY)
	$(SPHINX) -b dummy $(SPHINXOPTS) "$(SOURCEDIR)" "$(BUILDDIR)/dummy"

# --- Очистка ---------------------------------------------------------------
clean:
	rm -rf "$(BUILDDIR)" api
	@echo "Удалено: $(BUILDDIR)/, api/"

clean-venv:
	rm -rf "$(VENV)"
	@echo "Удалено: $(VENV)/"
