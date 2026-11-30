"""Arma index.html juntando src/template.html con los capítulos de src/sections (en orden de nombre).

Uso: python tools/build.py
"""
import glob
import os
import time

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")


def main():
    with open(os.path.join(ROOT, "src", "template.html"), encoding="utf-8") as f:
        template = f.read()
    parts = []
    for path in sorted(glob.glob(os.path.join(ROOT, "src", "sections", "*.html"))):
        with open(path, encoding="utf-8") as f:
            parts.append(f"<!-- {os.path.basename(path)} -->\n" + f.read())
    html = template.replace("<!--SECTIONS-->", "\n".join(parts))
    # Versión en los enlaces a CSS y JS, para que el navegador no use una copia vieja.
    version = str(int(time.time()))
    for asset in ("assets/css/wiki.css", "assets/js/data.js", "assets/js/explorer.js", "assets/js/wiki.js", "assets/js/labs.js"):
        html = html.replace(f'"{asset}"', f'"{asset}?v={version}"')
    with open(os.path.join(ROOT, "index.html"), "w", encoding="utf-8") as f:
        f.write(html)
    print(f"index.html: {len(parts)} capítulos, {len(html) // 1024} KB")


if __name__ == "__main__":
    main()
