"""tsapidoc — генератор API-справочника Sphinx из TypeScript-исходников.

Проект ruTypographOB написан на TypeScript, поэтому ``autodoc``/``autoapi``
(Python) не подходят. Это расширение делает небольшой, но достаточный разбор
``src/**/*.ts``:

* читает модульный JSDoc-блок (первый ``/** … */`` в начале файла);
* собирает экспортируемые объявления (``export function|const|class|interface|
  type|enum``) вместе с предшествующим JSDoc (описание, ``@param``,
  ``@returns``, ``@example`` …);
* на каждую сборку пишет по странице Markdown на модуль в ``<src>/<tsapidoc_out>``
  (по умолчанию ``docs/api/``) — каталог в ``.gitignore``.

Страницы подключаются в оглавление через committed-файл ``docs/api.md``
(``toctree`` с ``:glob:``). Тяжёлый парсинг TypeScript не выполняется: это
обзорный справочник по публичному API, а не полная типизация.
"""

from __future__ import annotations

import re
from pathlib import Path

from sphinx.application import Sphinx

# ``export function foo`` / ``export const x`` / ``export abstract class A`` …
_DECL_RE = re.compile(
    r"^\s*export\s+(?:default\s+)?(?:(?:async)\s+)?"
    r"(?P<kind>function|const|let|var|class|interface|type|enum|abstract\s+class)\s+"
    r"(?P<name>[A-Za-z_$][\w$]*)"
)
# ``export { a, b as c } from '…'`` и ``export type { T }``.
_REEXPORT_RE = re.compile(r"^\s*export\s+(?:type\s+)?\{(?P<names>[^}]*)\}")

_KIND_RU = {
    "function": "функция",
    "const": "константа",
    "let": "переменная",
    "var": "переменная",
    "class": "класс",
    "abstract class": "абстрактный класс",
    "interface": "интерфейс",
    "type": "тип",
    "enum": "перечисление",
    "reexport": "реэкспорт",
}

_TAG_RE = re.compile(r"^@(?P<tag>\w+)\s*(?P<value>.*)$")
_PARAM_RE = re.compile(r"^\{[^}]*\}\s*(\S+)\s*(.*)$")


# ─────────────────────────────────────────────────────────────────────────
# Разбор JSDoc
# ─────────────────────────────────────────────────────────────────────────
def _clean_block(block: str) -> str:
    """Убирает обрамление ``/** … */`` и ведущие звёздочки, оставляя текст."""
    text = block.strip()
    if text.startswith("/**"):
        text = text[3:]
    elif text.startswith("/*"):
        text = text[2:]
    if text.endswith("*/"):
        text = text[:-2]

    out: list[str] = []
    for raw in text.splitlines():
        line = raw.strip()
        if line.startswith("*"):
            line = line[1:]
            if line.startswith(" "):
                line = line[1:]
        out.append(line.rstrip())

    while out and not out[0]:
        out.pop(0)
    while out and not out[-1]:
        out.pop()
    return "\n".join(out)


def _split_desc_tags(text: str) -> tuple[str, list[tuple[str, str]]]:
    """Делит очищенный JSDoc на описание и список ``(тег, значение)``."""
    desc: list[str] = []
    tags: list[tuple[str, str]] = []
    current: list[str] | None = None

    for line in text.splitlines():
        m = _TAG_RE.match(line.strip())
        if m:
            if current is not None:
                tags.append((current[0], "\n".join(current[1]).strip()))
            current = [m.group("tag"), [m.group("value")]]
        elif current is not None:
            current[1].append(line)
        else:
            desc.append(line)
    if current is not None:
        tags.append((current[0], "\n".join(current[1]).strip()))

    while desc and not desc[-1]:
        desc.pop()
    return "\n".join(desc).strip(), tags


def _escape_md(text: str) -> str:
    """Экранирует ``[`` и ``]`` — иначе MyST/CommonMark видит в них ссылки/сноски."""
    return text.replace("[", r"\[").replace("]", r"\]")


def _render_doc(text: str) -> str:
    """Рендерит JSDoc в Markdown: описание + теги списком."""
    if not text:
        return ""
    desc, tags = _split_desc_tags(text)
    parts: list[str] = []
    if desc:
        parts.append(_escape_md(desc))
    bullets: list[str] = []
    for tag, value in tags:
        if tag in ("param", "arg", "argument"):
            m = _PARAM_RE.match(value)
            if m:
                bullets.append(
                    f"* **`{m.group(1)}`** — {_escape_md(m.group(2))}".rstrip(" —")
                )
            else:
                bullets.append(f"* {_escape_md(value)}")
        elif tag in ("returns", "return"):
            bullets.append(f"* **Возвращает:** {_escape_md(value)}")
        elif tag == "example":
            parts.append("```typescript\n" + value + "\n```")
        elif tag == "deprecated":
            parts.append(f"> **Устарело:** {_escape_md(value)}")
        elif tag == "see":
            bullets.append(f"* См. также: {_escape_md(value)}")
        elif tag == "throws":
            bullets.append(f"* **Исключения:** {_escape_md(value)}")
        else:
            bullets.append(f"* **@{tag}** — {_escape_md(value)}")
    if bullets:
        parts.append("\n".join(bullets))
    return "\n\n".join(p for p in parts if p).strip()


# ─────────────────────────────────────────────────────────────────────────
# Разбор TypeScript
# ─────────────────────────────────────────────────────────────────────────
def _signature(lines: list[str], start: int, kind: str) -> str:
    """Собирает сигнатуру объявления (без тела)."""
    text = lines[start].strip()
    block_kinds = ("function", "class", "abstract class", "interface", "enum")

    if kind in block_kinds:
        i = start
        while i + 1 < len(lines) and i - start < 20:
            if text.count("(") - text.count(")") <= 0:
                break
            nxt = lines[i + 1].strip()
            if nxt.startswith(("//", "/*", "*", "export ", "@")):
                break
            i += 1
            text += " " + nxt
        text = re.sub(r"\s*\{\s*$", "", text)  # убрать открывающую скобку тела
    else:
        if "{" in text:
            text = text[: text.index("{")]
        text = text.rstrip().rstrip("=").rstrip()

    if len(text) > 200:
        text = text[:197] + "…"
    return text


def _leading_jsdoc(text: str) -> tuple[str, str]:
    """Возвращает ``(модульный JSDoc, остаток текста)``."""
    rest = text.lstrip()
    # пропускаем ведущие строчные комментарии // …
    while rest.startswith("//"):
        _, _, tail = rest.partition("\n")
        rest = tail.lstrip()
    if not rest.startswith("/**"):
        return "", text
    end = rest.find("*/")
    if end < 0:
        return "", text
    block = rest[: end + 2]
    return _clean_block(block), rest[end + 2 :]


def _scan_symbols(text: str) -> list[dict]:
    """Находит экспортируемые объявления (и реэкспорты) вместе с их JSDoc."""
    lines = text.splitlines()
    symbols: list[dict] = []
    pending: str | None = None  # накопленный JSDoc перед объявлением
    i, n = 0, len(lines)

    while i < n:
        line = lines[i]
        stripped = line.strip()

        if stripped.startswith("/**"):
            j = i
            buf = [lines[j]]
            while "*/" not in buf[-1] and j + 1 < n:
                j += 1
                buf.append(lines[j])
            pending = _clean_block("\n".join(buf))
            i = j + 1
            continue

        if not stripped:
            i += 1
            continue

        decl = _DECL_RE.match(line)
        reexport = _REEXPORT_RE.match(line) if decl is None else None

        if decl:
            kind = re.sub(r"\s+", " ", decl.group("kind")).strip()
            symbols.append(
                {
                    "kind": kind,
                    "kind_ru": _KIND_RU.get(kind, kind),
                    "name": decl.group("name"),
                    "signature": _signature(lines, i, kind),
                    "doc": _render_doc(pending or ""),
                }
            )
            pending = None
            i += 1
            continue

        if reexport:
            names = [
                part.strip().split(" as ")[-1].strip()
                for part in reexport.group("names").split(",")
                if part.strip()
            ]
            symbols.append(
                {
                    "kind": "reexport",
                    "kind_ru": _KIND_RU["reexport"],
                    "name": ", ".join(names) if names else "—",
                    "signature": stripped,
                    "doc": _render_doc(pending or ""),
                }
            )
            pending = None
            i += 1
            continue

        if stripped.startswith(("//", "/*", "*")):
            i += 1
            continue

        # Прочая строка кода — прерывает привязку JSDoc к объявлению.
        pending = None
        i += 1

    return symbols


def render_module(path: Path, rel: str, source_url_tmpl: str = "") -> str:
    """Возвращает Markdown-страницу для одного TS-модуля."""
    text = path.read_text(encoding="utf-8", errors="replace")
    module_doc, rest = _leading_jsdoc(text)
    symbols = _scan_symbols(rest)

    title = rel[:-3] if rel.endswith(".ts") else rel  # без .ts
    out: list[str] = [f"# `{title}`", ""]

    if source_url_tmpl:
        out.append(f"[Исходный файл]({source_url_tmpl.format(path=rel)})")
    else:
        out.append(f"Исходный файл: `src/{rel}`")
    out.append("")

    if module_doc:
        out.append(_render_doc(module_doc))
        out.append("")

    if symbols:
        out.append("## Экспорт")
        out.append("")
        for s in symbols:
            out.append(f"### {s['kind_ru']} `{s['name']}`")
            out.append("")
            if s["signature"]:
                out.append("```typescript")
                out.append(s["signature"])
                out.append("```")
                out.append("")
            if s["doc"]:
                out.append(s["doc"])
                out.append("")
    else:
        out.append("_Нет экспортируемых объявлений._")
        out.append("")

    return "\n".join(out).rstrip() + "\n"


def _slug(rel: str) -> str:
    """``core/processor.ts`` → ``core-processor``."""
    base = rel[:-3] if rel.endswith(".ts") else rel
    return re.sub(r"[^0-9A-Za-z._-]+", "-", base.replace("/", "-")).strip("-")


# ─────────────────────────────────────────────────────────────────────────
# Хук Sphinx
# ─────────────────────────────────────────────────────────────────────────
def _generate(app: Sphinx) -> None:
    """Пишет страницы API в ``<srcdir>/<tsapidoc_out>`` перед чтением исходников."""
    conf_dir = Path(app.confdir).resolve()
    out_dir = (Path(app.srcdir) / app.config.tsapidoc_out).resolve()
    src_dir = (conf_dir / app.config.tsapidoc_src).resolve()

    if not src_dir.is_dir():
        return

    exclude = set(app.config.tsapidoc_exclude_dirs or [])
    out_dir.mkdir(parents=True, exist_ok=True)
    for stale in out_dir.glob("*.md"):
        stale.unlink()

    tmpl = app.config.tsapidoc_source_url or ""
    for ts in sorted(src_dir.rglob("*.ts")):
        rel_path = ts.relative_to(src_dir)
        if any(part in exclude for part in rel_path.parts):
            continue
        rel = rel_path.as_posix()
        page = render_module(ts, rel, tmpl)
        (out_dir / f"{_slug(rel)}.md").write_text(page, encoding="utf-8")


def setup(app: Sphinx) -> dict:
    app.add_config_value("tsapidoc_src", "../src", "env")
    app.add_config_value("tsapidoc_out", "api", "env")
    app.add_config_value("tsapidoc_exclude_dirs", [], "env")
    app.add_config_value("tsapidoc_source_url", "", "env")
    app.connect("builder-inited", _generate)
    return {
        "version": "1.0",
        "parallel_read_safe": True,
        "parallel_write_safe": True,
    }
