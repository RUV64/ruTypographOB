# Корневой Makefile ruTypographOB — удобный запуск задач из корня проекта.
#
# Документация Sphinx делегируется в docs/Makefile, который сам поднимает
# окружение: если установлен uv — `uv run --no-project --with-requirements`,
# иначе создаётся локальное docs/.venv.
#
#   make docs          собрать документацию Sphinx → docs/_build/html/index.html
#   make docs-typedoc  собрать с API через TypeDoc + typedoc-plugin-markdown
#   make docs-live     живая пересборка при изменениях
#   make docs-install  подготовить venv (при наличии uv не требуется)
#   make docs-clean    удалить артефакты сборки документации
#   make help          список целей
#
# Выбор генератора API передаётся в docs/Makefile переменной API
# (tsapidoc по умолчанию): make docs API=typedoc
#
# Запуск без make (напрямую через uv из корня):
#   uv run --no-project --with-requirements docs/requirements.txt \
#       sphinx-build -b html docs docs/_build/html
#
# Проект — Node.js; сборка/тесты/линтинг обычными npm-скриптами:
#   npm ci · npm test · npm run build · npm run lint · npm run docs:typedoc

DOCS = docs

.DEFAULT_GOAL := help

.PHONY: help docs docs-html docs-typedoc docs-live docs-install docs-clean docs-clean-venv

help:
	@echo "ruTypographOB — вспомогательные цели"
	@echo ""
	@echo "  make docs          собрать документацию Sphinx → $(DOCS)/_build/html"
	@echo "  make docs-typedoc  то же, но API через TypeDoc (typedoc-plugin-markdown)"
	@echo "  make docs-live     живая пересборка (нужен uv или sphinx-autobuild)"
	@echo "  make docs-install  подготовить venv для документации (если нет uv)"
	@echo "  make docs-clean    удалить артефакты сборки документации"
	@echo "  make docs-clean-venv  удалить $(DOCS)/.venv"
	@echo ""
	@echo "Генератор API: make docs API=tsapidoc|typedoc   (по умолчанию tsapidoc)"
	@echo "Проект (Node.js): npm ci · npm test · npm run build · npm run lint"

docs docs-html:
	$(MAKE) -C $(DOCS) html

docs-typedoc:
	$(MAKE) -C $(DOCS) html API=typedoc

docs-live:
	$(MAKE) -C $(DOCS) livehtml

docs-install:
	$(MAKE) -C $(DOCS) install

docs-clean:
	$(MAKE) -C $(DOCS) clean

docs-clean-venv:
	$(MAKE) -C $(DOCS) clean-venv
