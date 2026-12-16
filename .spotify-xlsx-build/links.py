import json
import re
import zipfile
from pathlib import Path
from xml.sax.saxutils import quoteattr

file = Path("outputs/spotify-link-ellenorzes/Spotify-link-elteresek.xlsx")
rows = json.loads(Path(".spotify-xlsx-build/rows.json").read_text(encoding="utf-8"))
sheet = "xl/worksheets/sheet1.xml"
rels = "xl/worksheets/_rels/sheet1.xml.rels"
office = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
package = "http://schemas.openxmlformats.org/package/2006/relationships"
with zipfile.ZipFile(file) as original:
    parts = {name: original.read(name) for name in original.namelist()}
sheet_xml = parts[sheet].decode("utf-8")
rels_xml = parts.get(rels, f'<Relationships xmlns="{package}"></Relationships>'.encode()).decode("utf-8")
links = []
relations = []
for index, row in enumerate(rows, start=6):
    for column, target in zip("EF", row[3:5]):
        if not re.fullmatch(r"https://open\.spotify\.com/(?:intl-[a-z]+/)?track/[A-Za-z0-9]{22}(?:[?#].*)?", target):
            continue
        relation_id = f"rIdSpotify{column}{index}"
        links.append(f'<x:hyperlink ref="{column}{index}" r:id="{relation_id}"/>')
        relations.append(f'<Relationship Id="{relation_id}" Type="{office}/hyperlink" Target={quoteattr(target)} TargetMode="External"/>')
assert len(links) == 1150, len(links)
assert "<hyperlinks" not in sheet_xml
where = re.search(r"<x:(?:printOptions|pageMargins|pageSetup|headerFooter|rowBreaks|colBreaks|drawing|legacyDrawing|tableParts|extLst)\b|</x:worksheet>", sheet_xml)
assert where
start = where.start()
parts[sheet] = (sheet_xml[:start] + f'<x:hyperlinks xmlns:r="{office}">' + "".join(links) + "</x:hyperlinks>" + sheet_xml[start:]).encode()
assert "</Relationships>" in rels_xml
parts[rels] = rels_xml.replace("</Relationships>", "".join(relations) + "</Relationships>").encode()
temp = file.with_suffix(".tmp")
with zipfile.ZipFile(temp, "w", zipfile.ZIP_DEFLATED) as export:
    for name, value in parts.items():
        export.writestr(name, value)
temp.replace(file)

from openpyxl import load_workbook
workbook = load_workbook(file)
ws = workbook["Eltérő linkek"]
for index, row in enumerate(rows, start=6):
    assert [ws.cell(index, column).value for column in range(2, 7)] == row[:5]
    assert ws[f"E{index}"].hyperlink.target == row[3]
    assert ws[f"F{index}"].hyperlink.target == row[4]
assert ws.freeze_panes == "A6"
assert ws.tables["SpotifyElteresek"].ref == "B5:I580"
print(f"Verified {len(rows)} rows and {len(links)} clickable links")
