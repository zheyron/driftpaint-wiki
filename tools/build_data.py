"""Genera assets/js/data.js con las pestañas del Mapa de sistemas de red (.xlsx).

Uso: python tools/build_data.py "ruta/a/Driftpaint - Mapa de sistemas de red.xlsx"
Lee el .xlsx sin librerías externas (es un zip con XML).
"""
import json
import os
import re
import sys
import zipfile
import xml.etree.ElementTree as ET

NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
      "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships"}
TABS = {"Sistemas": "sistemas", "Flujos": "flujos", "Eventos de red": "eventos",
        "Propiedades": "propiedades", "Scripts": "scripts", "Consigna": "consigna"}


def col_index(ref):
    n = 0
    for ch in re.match(r"[A-Z]+", ref).group(0):
        n = n * 26 + ord(ch) - 64
    return n - 1


def read_sheets(path):
    z = zipfile.ZipFile(path)
    shared = []
    if "xl/sharedStrings.xml" in z.namelist():
        for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", NS):
            shared.append("".join(t.text or "" for t in si.iter("{%s}t" % NS["m"])))
    wb = ET.fromstring(z.read("xl/workbook.xml"))
    rels = {r.get("Id"): r.get("Target") for r in ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))}
    sheets = {}
    for s in wb.find("m:sheets", NS):
        target = rels[s.get("{%s}id" % NS["r"])].lstrip("/")
        if not target.startswith("xl/"):
            target = "xl/" + target
        rows = []
        for row in ET.fromstring(z.read(target)).iter("{%s}row" % NS["m"]):
            cells = {}
            for c in row.findall("m:c", NS):
                v = c.find("m:v", NS)
                if c.get("t") == "s" and v is not None:
                    val = shared[int(v.text)]
                elif c.get("t") == "inlineStr":
                    val = "".join(x.text or "" for x in c.iter("{%s}t" % NS["m"]))
                else:
                    val = v.text if v is not None else ""
                cells[col_index(c.get("r"))] = val.strip()
            if any(cells.values()):
                rows.append([cells.get(i, "") for i in range(max(cells) + 1)])
        sheets[s.get("name")] = rows
    return sheets


def main(path):
    sheets = read_sheets(path)
    data = {}
    for tab, key in TABS.items():
        rows = sheets.get(tab, [])
        if not rows:
            continue
        head = rows[0]
        items = []
        for r in rows[1:]:
            r = r + [""] * (len(head) - len(r))
            item = {h: r[i] for i, h in enumerate(head) if h}
            for k, v in item.items():
                # Los números de Excel llegan como 1.0: se muestran como enteros.
                if re.fullmatch(r"\d+\.0", v):
                    item[k] = v[:-2]
            items.append(item)
        data[key] = items
    out = os.path.join(os.path.dirname(__file__), "..", "assets", "js", "data.js")
    with open(out, "w", encoding="utf-8") as f:
        f.write("/* Generado por tools/build_data.py desde el Mapa de sistemas de red. No editar a mano. */\n")
        f.write("window.DP_DATA = " + json.dumps(data, ensure_ascii=False, indent=0) + ";\n")
    print("data.js:", {k: len(v) for k, v in data.items()})


if __name__ == "__main__":
    main(sys.argv[1])
