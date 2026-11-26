"""Export the UI inventory and its comment comparison as a standalone HTML file."""
from pathlib import Path
from html import escape
import json
import base64
import hashlib

folder = Path(__file__).resolve().parents[1] / 'data' / 'ui'
inventory = json.loads((folder / 'public-ui-text.json').read_text(encoding='utf-8-sig'))
report = json.loads((folder / 'comments-comparison.json').read_text(encoding='utf-8-sig'))
e = lambda value: escape(str(value), quote=True)
def diff_markup(segments, side):
    return ''.join(f'<span class="diff-{e(part["kind"])}" title="{e({"match":"Matching text", "missing":"Required text missing or different", "extra":"Different or extra live text"}[part["kind"]])}">{e(part["text"])}</span>' for part in segments)
image_registry = {}
def screenshot_link(filename, label):
    data = (folder / filename).read_bytes()
    identifier = 'evidence-' + hashlib.sha256(data).hexdigest()[:16]
    if identifier not in image_registry:
        image_registry[identifier] = {'filename': filename, 'data': base64.b64encode(data).decode('ascii')}
    return f'<a href="#{identifier}">{e(label)}</a>'
colors = {'Fixed': 'fixed', 'Partially fixed': 'partial', 'Not fixed': 'failed', 'Cannot verify': 'unknown'}
cards = ''.join(f'<div class="card {colors[status]}"><strong>{report["summary"]["byStatus"].get(status, 0)}</strong><span>{e(status)}</span></div>'
                for status in ['Fixed', 'Partially fixed', 'Not fixed', 'Cannot verify'])
rows = []
for item in report['items']:
    proof = ''.join(f'<li><b>{e(p["step"])}</b>: {e(p["value"])} <small>{"JSON line " + str(p["line"]) if p.get("line") else "Live browser check"}</small></li>' for p in item['evidence'])
    live = item.get('liveCheck') or {}
    if live:
        proof += f'<li><b>Live check:</b> {e(live["finding"])}</li>'
        if live.get('screenshot'):
            proof += '<li>' + screenshot_link(live['screenshot'], 'View check screenshot') + '</li>'
    verification = item.get('verification', {})
    for shot_name in verification.get('screenshots', [])[:1]:
        proof += '<li>' + screenshot_link(shot_name, 'View page screenshot') + '</li>'
    content = item.get('contentDiffs', [])
    if content:
        required = ''.join(f'<div class="diff-block"><small>{e(part["kind"])}</small><p>{diff_markup(part["expectedSegments"], "expected") if item["status"] != "Cannot verify" else e(part["expected"])}</p></div>' for part in content)
        required += '<details><summary>Original Required Change cell</summary>' + ''.join(f'<p>{e(text)}</p>' for text in item.get('expected', item['required'])) + '</details>'
        actual = ''.join(f'<div class="diff-block"><small>{e(part["kind"])} · {e(part["relationship"])}</small><p>{diff_markup(part["actualSegments"], "actual") if part["actual"] is not None else "<em class=muted>No corresponding text observed; inspect the finding.</em>"}</p></div>' for part in content)
    else:
        required = ''.join(f'<p>{e(text)}</p>' for text in item.get('expected', item['required']))
        actual = '<p class="muted">Behavioral / visual requirement: see the finding and recorded check.</p>'
    timestamp = f'<p class="muted">Captured: {e(verification.get("capturedAt", inventory["capturedAt"]))}</p>'
    rows.append(f'<tr data-status="{e(item["status"])}" data-section="{e(item["section"])}"><td>{e(item["id"])}</td>'
                f'<td>{e(item["section"])}</td><td><span class="badge {colors[item["status"]]}">{e(item["status"])}</span></td>'
                f'<td>{required}</td><td>{actual}<p class="finding">{e(item["finding"])}</p>{timestamp}'
                + (f'<details><summary>Recorded evidence</summary><ul>{proof}</ul></details>' if proof else '') + '</td></tr>')
sections = ''.join(f'<option>{e(section)}</option>' for section in dict.fromkeys(item['section'] for item in report['items']))
pages = []
for page in inventory['pages']:
    frames = []
    for index, frame in enumerate(page['frames']):
        blocks = []
        for key, values in frame.items():
            if key in ('fields', 'title'):
                continue
            blocks.append(f'<h4>{e(key)}</h4>' + ('<ul>' + ''.join(f'<li>{e(value)}</li>' for value in values) + '</ul>' if values else '<p class="muted">None recorded</p>'))
        fields = ''.join('<tr>' + ''.join(f'<td>{e(field.get(key) or "—")}</td>' for key in ['label', 'tag', 'type', 'id', 'name', 'placeholder', 'title']) + '</tr>' for field in frame.get('fields', []))
        frames.append(f'<h3>Frame {index + 1} · {e(frame.get("title", ""))}</h3><div class="text-grid">{"".join(blocks)}</div>'
                      '<div class="table-wrap"><table><thead><tr><th>Label</th><th>Tag</th><th>Type</th><th>ID</th><th>Name</th><th>Placeholder</th><th>Title</th></tr></thead>'
                      f'<tbody>{fields}</tbody></table></div>')
    pages.append(f'<details class="page"><summary>{e(page["step"])} <small>{e(page["area"])} · {e(page["path"])}</small></summary>{"".join(frames)}</details>')
limitations = ''.join(f'<li>{e(value)}</li>' for value in report['limitations'])
blockers = ''.join(f'<li><b>{e(item["id"])} · {e(item["section"])}</b>: {e(item["finding"])}</li>' for item in report['items'] if item['status'] == 'Cannot verify')
gallery = ''.join(f'<details class="page" id="{identifier}"><summary>{e(value["filename"])}</summary><img style="max-width:100%;height:auto" alt="Live verification screenshot" loading="lazy" src="data:image/png;base64,{value["data"]}"></details>' for identifier, value in image_registry.items())
html = '''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Public UI — Comments comparison and text inventory</title>
<style>
:root{font-family:Segoe UI,Arial,sans-serif;color:#203333;background:#f3f6f6;line-height:1.55}*{box-sizing:border-box}body{margin:0}header{background:#103d42;color:white;padding:32px max(24px,calc((100vw - 1440px)/2))}h1{margin:0 0 8px;font-size:28px}header p{margin:0;color:#d8e5e5}main{max-width:1488px;margin:auto;padding:24px}.cards{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin:20px 0}.card{background:white;border-radius:10px;border-top:4px solid;padding:18px}.card strong{display:block;font-size:32px}.card span{color:#385455}.fixed{color:#176448;border-color:#21865f;background-color:#eaf6ef}.partial{color:#80580c;border-color:#b18522;background-color:#fff5dc}.failed{color:#a52a32;border-color:#bd4550;background-color:#fcedee}.unknown{color:#4f5d70;border-color:#7a8798;background-color:#edf0f5}.badge{display:inline-block;border-radius:5px;padding:4px 8px;white-space:nowrap;font-weight:600;font-size:12px}nav{display:flex;gap:8px;margin:20px 0}button,select,input{font:inherit;padding:10px 14px;border:1px solid #cbd6d6;border-radius:6px;background:white;color:#203333}button{cursor:pointer}button[aria-selected=true]{background:#103d42;color:white}button:focus-visible,select:focus-visible,input:focus-visible,summary:focus-visible{outline:3px solid #bd9037;outline-offset:2px}.tools{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:16px}.tools input{flex:1;min-width:220px}.table-wrap{overflow:auto;border:1px solid #d6dfdf;border-radius:8px;background:white}table{border-collapse:collapse;width:100%;font-size:14px}th,td{padding:14px;text-align:left;vertical-align:top;border-bottom:1px solid #e2e9e9}th{background:#eaf0f0;position:sticky;top:0}td p{margin:0 0 8px}td:nth-child(4){min-width:260px}td:nth-child(5){min-width:300px}summary{cursor:pointer;font-weight:600}details ul{padding-left:20px}small,.muted{color:#607272;font-size:12px}.notice{background:#fff8e6;border-left:4px solid #b18522;padding:14px 18px}.page{background:white;border:1px solid #d6dfdf;border-radius:8px;padding:18px;margin-bottom:12px}.page summary small{display:block;font-weight:400}.text-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:0 24px}.text-grid h4{margin-bottom:4px}.text-grid ul{margin-top:4px}.page table{margin-top:12px}footer{margin:24px 0;color:#607272;font-size:13px}[hidden]{display:none!important}@media(max-width:800px){.cards{grid-template-columns:repeat(2,1fr)}.text-grid{grid-template-columns:1fr}main{padding:14px}}@media print{header{background:white;color:#103d42;padding:0}header p{color:#203333}nav,.tools,.print-button{display:none}.cards{grid-template-columns:repeat(4,1fr)}main{padding:0;max-width:none}table{font-size:9px}th,td{padding:5px}td:nth-child(4),td:nth-child(5){min-width:0}.table-wrap{overflow:visible}tr{break-inside:avoid}details{break-inside:avoid}body{background:white}}
.diff-match{background:#e8f6ed;color:#174e33}.diff-missing{background:#ffe0e5;color:#941f32;text-decoration:underline;text-decoration-color:#cb6576}.diff-extra{background:#fff0cc;color:#754600}.diff-block{border-bottom:1px solid #edf0f0;padding:4px 0 10px;margin-bottom:8px}.diff-block p{white-space:pre-wrap;margin:3px 0}.finding{margin-top:14px;padding-top:10px;border-top:1px solid #dce5e5}.legend{display:flex;gap:14px;flex-wrap:wrap;margin:16px 0}.legend span{padding:4px 8px;border-radius:4px}.diff-block small{text-transform:capitalize}td:nth-child(4),td:nth-child(5){width:35%}
</style></head><body>
<header><h1>Public UI review · Live verification</h1><p>October 27 comments compared with the live site · Latest capture: @DATE@</p></header>
<main><p class="notice"><b>Expected:</b> the document’s unchanged <b>Required Change</b> column. <b>Actual:</b> the recorded live site.<br>@BASIS@ Remaining <b>Cannot verify</b> items have specific blockers listed below. Credentials are redacted.</p>
<div class="cards">@CARDS@</div>
<div class="legend" aria-label="Text difference colors"><span class="diff-match">Green: matching text</span><span class="diff-missing">Red: missing / different required text</span><span class="diff-extra">Orange: different / extra live text</span></div><p class="muted">Colors compare words with case ignored. Required-field stars and repeated-row numbers are metadata. Text marked “similar recorded wording” is an identified candidate, not an exact label match. Behavioral findings are evaluated separately.</p>
<details class="page"><summary>Why some items still cannot be verified</summary><ul>@BLOCKERS@</ul></details>
<nav aria-label="Report views"><button id="comparison-tab" aria-selected="true" aria-controls="comparison">Comments comparison</button><button id="inventory-tab" aria-selected="false" aria-controls="inventory">UI text inventory (@PAGES@ states)</button><button class="print-button" id="print">Print / Save PDF</button></nav>
<section id="comparison" aria-labelledby="comparison-tab"><div class="tools"><input id="search" type="search" aria-label="Search review items" placeholder="Search comments, findings or sections…"><select id="status" aria-label="Filter by status"><option value="">All statuses</option><option>Fixed</option><option>Partially fixed</option><option>Not fixed</option><option>Cannot verify</option></select><select id="section" aria-label="Filter by section"><option value="">All sections</option>@SECTIONS@</select></div><p id="result-count" aria-live="polite">@TOTAL@ review items</p>
<div class="table-wrap"><table id="reviews"><thead><tr><th>ID</th><th>Section</th><th>Status</th><th>Expected — Required Change</th><th>Actual — Live site / finding</th></tr></thead><tbody>@ROWS@</tbody></table></div>
<details class="page" style="margin-top:20px"><summary>Scope, limitations and status definitions</summary><ul>@LIMITATIONS@</ul><p>IDs identify the table and row in the comments document. The General section and Word review comment have separate IDs. The source contains conflicting checkbox wording in rows 5.3 and 5.8.</p><p><b>Fixed:</b> supported by captured UI. <b>Partially fixed:</b> some changes supported; a mismatch or unverified component remains. <b>Not fixed:</b> recorded wording contradicts the request. <b>Cannot verify:</b> evidence is missing or requirements conflict.</p></details></section>
<section id="evidence-gallery"><h2>Screenshot evidence</h2><p class="muted">Each image is embedded once so this report remains downloadable and works offline.</p>@GALLERY@</section>
<section id="inventory" aria-labelledby="inventory-tab" hidden><h2>Recorded UI text</h2><p>Labels, placeholders, buttons, headings, sections, steps and field metadata from all captured states. Credentials are redacted.</p>@INVENTORY@</section>
<footer>Sources: Comments 20261027.docx · public-ui-text.json · @TOTAL@ review items. All styles, findings and inventory data are contained in this file; no internet connection is required.</footer></main>
<script>
const rows=Array.from(document.querySelectorAll('#reviews tbody tr'));
function filter(){const q=document.querySelector('#search').value.toLowerCase();const status=document.querySelector('#status').value;const section=document.querySelector('#section').value;let count=0;for(const row of rows){const show=(!q||row.textContent.toLowerCase().includes(q))&&(!status||row.dataset.status===status)&&(!section||row.dataset.section===section);row.hidden=!show;if(show)count++;}document.querySelector('#result-count').textContent=count+' of '+rows.length+' review items';}
for(const id of ['search','status','section'])document.getElementById(id).addEventListener('input',filter);
for(const view of ['comparison','inventory'])document.getElementById(view+'-tab').addEventListener('click',()=>{for(const name of ['comparison','inventory']){document.getElementById(name).hidden=name!==view;document.getElementById(name+'-tab').setAttribute('aria-selected',String(name===view));}});
document.getElementById('print').addEventListener('click',()=>window.print());
function revealEvidence(){const id=location.hash.slice(1);if(!id.startsWith('evidence-'))return;const target=document.getElementById(id);if(target){target.open=true;target.scrollIntoView({block:'start'});}}
addEventListener('hashchange',revealEvidence);revealEvidence();
</script></body></html>'''
for key, value in {'DATE':e(inventory['capturedAt']), 'BASIS':e(report['reviewBasis']), 'BLOCKERS':blockers, 'CARDS':cards, 'PAGES':str(len(inventory['pages'])),
                   'SECTIONS':sections, 'TOTAL':str(report['summary']['total']), 'ROWS':''.join(rows),
                   'LIMITATIONS':limitations, 'INVENTORY':''.join(pages), 'GALLERY':gallery}.items():
    html = html.replace('@'+key+'@', value)
output = folder / 'public-ui-text.html'
output.write_text(html, encoding='utf-8')
assert html.count('<tr data-status=') == len(report['items'])
assert html.split('<section id="inventory"', 1)[1].count('<details class="page"><summary>') == len(inventory['pages'])
assert not any('@'+key+'@' in html for key in ['DATE','CARDS','PAGES','SECTIONS','TOTAL','ROWS','LIMITATIONS','INVENTORY'])
print(f'Saved {output} ({output.stat().st_size} bytes): {len(rows)} review items and {len(pages)} UI states.')
