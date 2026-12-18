#!/usr/bin/env python3
"""Print sections of docs/kavach-plan-v2.pdf (the baseline since D5) as text, with page breaks marked.

  python3 .claude/skills/plan-check/section.py list      # section titles with pages
  python3 .claude/skills/plan-check/section.py 13        # one section
  python3 .claude/skills/plan-check/section.py 6 12 13   # several
  python3 .claude/skills/plan-check/section.py all       # the whole plan

Needs pdftotext (brew install poppler).
"""
import re
import shutil
import subprocess
import sys
from pathlib import Path

PDF = Path(__file__).resolve().parents[3] / "docs" / "kavach-plan-v2.pdf"
FOOTER = re.compile(r"^Kavach \(working name\) \|.*Page (\d+)\s*$")
HEADING = re.compile(r"^ (\d{1,2})\. +\S")  # one leading space; list items inside sections have two
WRAPPED = re.compile(r"^ [a-z]+$")  # the last word of a heading that ran onto a second line


def load() -> tuple[str, list[tuple[int, str, int, list[str]]]]:
    if not shutil.which("pdftotext"):
        sys.exit("pdftotext not found: brew install poppler")
    text = subprocess.run(["pdftotext", "-layout", str(PDF), "-"], capture_output=True, text=True, check=True).stdout
    lines, page, out = [], 1, []
    for raw in text.splitlines():
        m = FOOTER.match(raw)
        if m:
            out.append(f"[end of page {m.group(1)}]")
            page = int(m.group(1)) + 1
        else:
            out.append(raw)
        lines.append(page)
    sections, current, intro = [], None, []
    for line, pg in zip(out, lines):
        m = HEADING.match(line)
        if m and int(m.group(1)) == (current[0] + 1 if current else 1):
            current = (int(m.group(1)), line.strip(), pg, [line])
            sections.append(current)
        elif current:
            current[3].append(line)
        else:
            intro.append(line)
    # A heading that wraps leaves its last word alone on the next line ("... from a shaky" / "phone").
    sections = [
        (n, f"{title} {body[1].strip()}" if len(body) > 1 and WRAPPED.match(body[1]) else title, pg, body)
        for n, title, pg, body in sections
    ]
    return "\n".join(intro), sections


def main(args: list[str]) -> None:
    intro, sections = load()
    if not args or args == ["list"]:
        print("0. Cover: pitch and why this wins (page 1)")
        for n, title, pg, _ in sections:
            print(f"{title} (starts page {pg})")
        return
    if args == ["all"]:
        print(intro)
        for s in sections:
            print("\n".join(s[3]))
        return
    by_num = {s[0]: s for s in sections}
    for a in args:
        if a == "0":
            print(intro)
            continue
        if not a.isdigit() or int(a) not in by_num:
            sys.exit(f"no section {a}: use `list`")
        n, title, pg, body = by_num[int(a)]
        print(f"=== {title} (starts page {pg}) ===")
        print("\n".join(body).rstrip())
        print()


if __name__ == "__main__":
    main(sys.argv[1:])
