"""Create a compact, offline E2E summary beside Playwright's detailed report."""
import collections
import html
import json
import re
import sys
from pathlib import Path

folder = Path(sys.argv[1]).resolve()
data = json.loads((folder / 'results.json').read_text(encoding='utf-8-sig'))
rows = []

def clean(value):
    value = re.sub(r'\x1b\[[0-9;]*m', '', value or '')
    return re.sub(r'\b[A-Za-z0-9]{4}(?:-[A-Za-z0-9]{4}){2}\b', '[reference redacted]', value)

def visit(suites):
    for suite in suites:
        for spec in suite.get('specs', []):
            for test in spec.get('tests', []):
                results = test.get('results', [])
                result = results[-1] if results else {}
                status = result.get('status', 'not run')
                error = clean((result.get('error') or {}).get('message', ''))
                lines = [line.strip() for line in error.splitlines() if line.strip()]
                finding = lines[0] if lines else ''
                for line in lines:
                    if line.startswith(('Expected:', 'Received:')):
                        finding += ' ' + line
                for other in result.get('errors', []):
                    other_message = clean(other.get('message', ''))
                    if 'Send Message' in other_message and 'toBeEnabled' in other_message:
                        finding += ' Send Message did not become enabled after entering the message; the response wait was interrupted when the failed test closed its context.'
                if "getByRole('option'" in error:
                    finding += ' The requested report category option was not selectable within the action timeout.'
                Attachment = []
                for attachment in result.get('Attachment', []):
                    path = attachment.get('path')
                    if path:
                        try:
                            relative = Path(path).resolve().relative_to(folder).as_posix()
                        except ValueError:
                            continue
                        Attachment.append((attachment.get('name', 'Evidence'), relative))
                        context = Path(path).parent / 'error-context.md'
                        if 'waitForResponse' in error and context.exists():
                            context_text = context.read_text(encoding='utf-8')
                            note = ' At timeout, Supporting Documents displayed a required-field validation error.'
                            if 'heading "Supporting Documents"' in context_text and 'This field is required.' in context_text and note not in finding:
                                finding += note
                rows.append({'file': Path(spec.get('file', suite.get('file', ''))).name,
                             'title': spec['title'], 'status': status,
                             'seconds': round(sum(r.get('duration', 0) for r in results) / 1000, 1),
                             'finding': finding, 'Attachment': Attachment})
        visit(suite.get('suites', []))

visit(data.get('suites', []))
counts = collections.Counter(row['status'] for row in rows)
by_file = collections.defaultdict(collections.Counter)
for row in rows:
    by_file[row['file']][row['status']] += 1
stats = data.get('stats', {})
summary = f"{len(rows)} scenarios · {counts['passed']} passed · {counts['failed'] + counts['timedOut']} failed · {counts['skipped']} skipped"
lines = ['# E2E 01–07 execution report', '', summary, '',
         f"Started: {stats.get('startTime', 'unknown')} · Duration: {round(stats.get('duration', 0) / 1000, 1)} seconds.", '',
         'Chromium · one worker · retries disabled · test timeout 120 seconds.', '',
         '[Detailed Playwright report](./html/index.html) · [Machine-readable results](./results.json)', '',
         '| File | Passed | Failed | Skipped |', '| --- | ---: | ---: | ---: |']
for name, counts_for_file in sorted(by_file.items()):
    lines.append(f"| {name} | {counts_for_file['passed']} | {counts_for_file['failed'] + counts_for_file['timedOut']} | {counts_for_file['skipped']} |")
lines += ['', '## Failures', '']
for row in rows:
    if row['status'] not in ('passed', 'skipped'):
        lines += [f"- **{row['title']}** — {row['finding']}"]
lines += ['', 'Failures are observed test outcomes, not automatic confirmation of application defects. Results are preserved as recorded; failed checks are not converted into passes.', '']
(folder / 'summary.md').write_text('\n'.join(lines), encoding='utf-8')
esc = html.escape
body = ''.join(f"<tr><td>{esc(row['file'])}<br>{esc(row['title'])}</td><td class='{esc(row['status'])}'>{esc(row['status'])}</td><td>{row['seconds']}s</td><td>{esc(row['finding'])}<p>" + ' · '.join(f'<a href="{esc(path)}">{esc(name)}</a>' for name, path in row['Attachment']) + '</p></td></tr>' for row in rows)
page = f'''<!doctype html><html lang="en"><meta charset="utf-8"><title>E2E 01–07 execution report</title>
<style>body{{font:15px system-ui;margin:32px;color:#172b42}}table{{border-collapse:collapse;width:100%}}th,td{{text-align:left;padding:12px;border:1px solid #ddd;vertical-align:top}}th{{background:#edf2f7}}.passed{{color:#08743c}}.failed,.timedOut{{color:#bd2525}}.skipped{{color:#9a6500}}a{{color:#1261a5}}</style>
<h1>E2E 01–07 execution report</h1><p>{esc(summary)}</p><p>Chromium · sequential execution · no retries · {round(stats.get('duration', 0) / 1000, 1)} seconds.</p>
<p><a href="html/index.html">Detailed Playwright report</a> · <a href="results.json">JSON results</a> · <a href="summary.md">Markdown summary</a></p>
<p>Failures are observed test outcomes. Application defects and automation failures require separate diagnosis.</p>
<table><thead><tr><th>Scenario</th><th>Outcome</th><th>Duration</th><th>Finding and evidence</th></tr></thead><tbody>{body}</tbody></table></html>'''
(folder / 'summary.html').write_text(page, encoding='utf-8')
print(summary)
