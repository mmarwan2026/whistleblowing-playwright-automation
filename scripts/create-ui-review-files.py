"""Create nonempty, correctly packaged Office/TXT fixtures for live upload checks."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

folder = Path(__file__).resolve().parents[1] / 'data/files/ui-review'
folder.mkdir(parents=True, exist_ok=True)
(folder / 'ui-review-text.txt').write_text('Synthetic QA upload verification. No personal or production data.\n', encoding='utf-8')
types = '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>{}</Types>'
rels = '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="{}"/></Relationships>'
with ZipFile(folder / 'ui-review-word.docx', 'w', ZIP_DEFLATED) as z:
    z.writestr('[Content_Types].xml', types.format('<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'))
    z.writestr('_rels/.rels', rels.format('word/document.xml'))
    z.writestr('word/document.xml', '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Synthetic QA upload verification. No personal data.</w:t></w:r></w:p><w:sectPr/></w:body></w:document>')
with ZipFile(folder / 'ui-review-sheet.xlsx', 'w', ZIP_DEFLATED) as z:
    z.writestr('[Content_Types].xml', types.format('<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'))
    z.writestr('_rels/.rels', rels.format('xl/workbook.xml'))
    z.writestr('xl/workbook.xml', '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="QA" sheetId="1" r:id="rId1"/></sheets></workbook>')
    z.writestr('xl/_rels/workbook.xml.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>')
    z.writestr('xl/worksheets/sheet1.xml', '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Synthetic QA upload verification</t></is></c></row></sheetData></worksheet>')
print('Created valid, nonempty DOCX, TXT and XLSX upload fixtures.')
