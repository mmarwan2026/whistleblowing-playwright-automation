"""Build traceable word-level comparisons from Required Change and fresh DOM text."""
import difflib
import re

PREFIXES = {1: ('Landing page',), 2: ('Reporting & Confidentiality Notice',),
            3: ('Reporter Information', 'Anonymity notice'), 4: ('Report Details',),
            5: ('Individuals Involved',), 6: ('Entities Involved',), 7: ('Previous Reporting',),
            8: ('Supporting Documents',), 9: ('Declaration and Consent',),
            10: ('Report Submitted Successfully',), 11: ('Follow Up on a Report',),
            12: ('Your Report', 'Mailbox', 'Attachment History')}
NON_TEXT = {'1.10', '1.19', '3.6', '3.7', '4.8', '5.5', '6.3', '9.1', '10.2', '11.4', '12.2', '12.7'}
MIXED = {'1.15', '1.18', '4.10', '4.12', '5.6', '6.4', '7.13', '8.6'}
ALIASES = {'1.1': ('FOLLOW UP', 'TRACK OR UPDATE A REPORT', 'Use your credentials'),
           '1.5': ('Submit a Report', 'MAKE A NEW REPORT', 'Start a new report'),
           '1.6': ('Follow Up on a Report', 'TRACK OR UPDATE A REPORT', 'Use your credentials'),
           '2.5': ('Back', 'Cancel'), '10.3': ('Baeck to the Homepage', 'Back to the Homepage'),
           '12.3': ('There are currently no messages for this report.', 'No messages yet.'),
           '12.4': ('New Message', 'Your Message'),
           '12.5': ('Attachment History', 'Attachment History')}

def words(text):
    return re.findall(r'\s+|[^\s]+', text)

def normal(text):
    # The external-link icon is a separate visual element; its DOM whitespace
    # is not a change to the button wording.
    return re.sub(r'\s+', ' ', re.sub(r'\s*↗', ' ↗', text)).strip().casefold()

def units(item):
    identifier = item['id']
    if identifier in NON_TEXT or identifier.startswith('13.') or identifier.startswith('WORD-COMMENT-'):
        return []
    result = []
    pending_tooltip = False
    for paragraph in item['expected']:
        value = paragraph.strip()
        if not value:
            continue
        if value.casefold() == 'tooltip':
            pending_tooltip = True
            continue
        if identifier == '1.18' and value.startswith('Add another point'):
            result.append({'expected': 'Click here to know how reports are handled', 'kind': 'label'})
            continue
        if value.startswith(('For the dropdown options', 'The same should apply', 'Apply this across')):
            continue
        if identifier == '6.4' and 'Add a column' in value:
            value = 'How is this entity related to the reported matter?'
        if identifier == '1.15':
            value = value.replace('(apply to all pages)', '').strip()
        if identifier == '8.6' and 'Cancel' in value and 'Upload Files' in value:
            result.extend([{'expected': 'Cancel', 'kind': 'label'}, {'expected': 'Upload Files', 'kind': 'label'}])
            continue
        annotation = re.search(r'\s*\((?:ToolTip:\s*)?(.*?)\)\s*$', value, re.I)
        tooltip = None
        if annotation and ('tooltip:' in annotation.group(0).casefold() or identifier in ('5.6', '7.13')):
            tooltip = annotation.group(1) if 'tooltip:' in annotation.group(0).casefold() else None
            value = value[:annotation.start()].strip()
        if re.match(r'^tooltip\s*:', value, re.I):
            value = re.sub(r'^tooltip\s*:\s*', '', value, flags=re.I)
            pending_tooltip = True
        result.append({'expected': value, 'kind': 'tooltip' if pending_tooltip else 'label' if len(value) < 65 else 'copy'})
        pending_tooltip = False
        if tooltip:
            result.append({'expected': tooltip, 'kind': 'tooltip'})
    return result

def build_diffs(items, inventory, records):
    pages = inventory['pages']
    for item in items:
        section = item['source'].get('table')
        if item['id'].startswith('WORD-COMMENT-'):
            section = 10
            specs = [{'expected': 'Report Reference Number', 'kind': 'label'}]
        else:
            specs = units(item)
        prefixes = PREFIXES.get(section, ())
        scoped_pages = [p for p in pages if p['step'].startswith(prefixes)] if prefixes else []
        scoped = [r for r in records if r['step'].startswith(prefixes)] if prefixes else []
        item['verification'] = {
            'capturedAt': max((p.get('capturedAt', '') for p in scoped_pages), default='') or inventory['capturedAt'],
            'origins': sorted({p['sourceOrigin'] for p in scoped_pages if p.get('sourceOrigin')}),
            'screenshots': list(dict.fromkeys(p['screenshot'] for p in scoped_pages if p.get('screenshot'))),
        }
        if item.get('liveCheck', {}).get('capturedAt'):
            item['verification']['capturedAt'] = item['liveCheck']['capturedAt']
        if item['id'] == '12.2':
            statuses = set()
            for page in scoped_pages:
                for frame in page['frames']:
                    blocks = frame.get('textBlocks', [])
                    for index, block in enumerate(blocks[:-1]):
                        if normal(block) == 'report status':
                            statuses.add(blocks[index + 1])
            item['finding'] = 'Observed live report status: ' + ', '.join(sorted(statuses)) + '. Complete status values and transition rules still require an agreed workflow specification or authorized staff lifecycle testing.'
        diffs = []
        for spec in specs:
            expected = spec['expected']
            candidates = scoped
            if spec['kind'] == 'tooltip':
                candidates = [r for r in scoped if '/titles/' in r['jsonPointer'] or '/tooltips/' in r['jsonPointer'] or r['jsonPointer'].endswith('/title')]
            forced = None
            identifier = item['id']
            if identifier in ALIASES:
                options = ALIASES[identifier]
                forced = next((r for option in options for r in scoped if normal(r['value']) == normal(option)), None)
            if identifier == '2.3':
                forced = next((r for r in scoped if 'where appropriate' in r['value'] or 'where possible' in r['value']), None)
                if forced:
                    phrase = 'where appropriate' if 'where appropriate' in forced['value'] else 'where possible'
                    forced = {**forced, 'value': phrase}
            if identifier == '1.4':
                forced = next((r for r in scoped if 'unfair treatment' in normal(r['value'])), None)
                if forced:
                    phrase = re.search(r'(?:including|such as) unfair treatment', forced['value'], re.I)
                    if phrase:
                        forced = {**forced, 'value': phrase.group(0)}
            if identifier in ('4.2', '4.4', '4.6'):
                field_id = {'4.2': 'incidentdescrip', '4.4': 'whatrulepolicyo', '4.6': 'incidentlocatio'}[identifier]
                key = 'title' if spec['kind'] == 'tooltip' else 'label'
                targets = []
                for pi, page in enumerate(pages):
                    if not page['step'].startswith('Report Details'):
                        continue
                    for fi, frame in enumerate(page['frames']):
                        for field_index, field in enumerate(frame.get('fields', [])):
                            if field.get('id') == field_id and field.get(key):
                                pointer = f'/pages/{pi}/frames/{fi}/fields/{field_index}/{key}'
                                targets += [r for r in scoped if r['jsonPointer'] == pointer]
                forced = targets[0] if targets else None
            if identifier == '3.10' and expected == 'Continue':
                forced = next((r for option in ('Continue', 'Close') for r in scoped if r['step'] == 'Anonymity notice' and normal(r['value']) == normal(option)), None)
            if identifier == '7.13' and expected.casefold().startswith('if known'):
                forced = next((r for r in scoped if '/headings/' in r['jsonPointer'] and r['value'].startswith('To whom')), None)
            if identifier.startswith('WORD-COMMENT-'):
                forced = next((r for r in scoped if normal(r['value']) in ('reference number', 'report reference number')), None)

            actual = None
            proof = None
            relationship = 'not observed'
            if forced:
                actual, proof, relationship = forced['value'], forced, 'direct target'
            else:
                exact = []
                for r in candidates:
                    value = r['value']
                    # Stars and repeated-row suffixes are control metadata, not label wording.
                    display = re.sub(r'\s+\d+\s*\*?$', '', value).rstrip('*').strip() if spec['kind'] == 'label' else value.rstrip('*').strip()
                    if normal(display) == normal(expected):
                        exact.append((r, display))
                        continue
                    pattern = re.compile(re.escape(expected).replace(r'\ ', r'\s+'), re.I)
                    match = pattern.search(value)
                    if match:
                        exact.append((r, match.group(0)))
                if exact:
                    proof, actual = min(exact, key=lambda entry: len(entry[0]['value']))
                    relationship = 'exact text observed'
                elif candidates and identifier not in ('7.11', '6.5'):
                    ranked = sorted(candidates, key=lambda r: difflib.SequenceMatcher(None, normal(expected), normal(r['value'])).ratio(), reverse=True)
                    candidate = ranked[0]
                    score = difflib.SequenceMatcher(None, normal(expected), normal(candidate['value'])).ratio()
                    if score >= .43:
                        proof, actual, relationship = candidate, candidate['value'].rstrip('*').strip(), 'similar recorded wording'
                        # Compare the corresponding sentence rather than a preceding introduction.
                        prefix = ' '.join(expected.split()[:4])
                        at = actual.casefold().find(prefix.casefold())
                        if at > 0:
                            actual = actual[at:]
            expected_tokens = words(expected)
            actual_tokens = words(actual or '')
            matcher = difflib.SequenceMatcher(None, [normal(t) for t in expected_tokens], [normal(t) for t in actual_tokens], autojunk=False)
            expected_segments = []
            actual_segments = []
            for tag, a, b, c, d in matcher.get_opcodes():
                if b > a:
                    expected_segments.append({'kind': 'match' if tag == 'equal' else 'missing', 'text': ''.join(expected_tokens[a:b])})
                if d > c:
                    actual_segments.append({'kind': 'match' if tag == 'equal' else 'extra', 'text': ''.join(actual_tokens[c:d])})
            diffs.append({'expected': expected, 'actual': actual, 'kind': spec['kind'], 'relationship': relationship,
                          'matches': actual is not None and normal(actual) == normal(expected),
                          'expectedSegments': expected_segments, 'actualSegments': actual_segments,
                          'evidence': proof})
        item['contentDiffs'] = diffs
        proof_steps = {d['evidence']['step'] for d in diffs if d.get('evidence')}
        proof_pages = [p for p in scoped_pages if p['step'] in proof_steps]
        if proof_pages:
            item['verification']['screenshots'] = list(dict.fromkeys(
                [p['screenshot'] for p in proof_pages if p.get('screenshot')] + item['verification']['screenshots']))
            if not item.get('liveCheck'):
                item['verification']['capturedAt'] = max(p.get('capturedAt', inventory['capturedAt']) for p in proof_pages)
        # Re-evaluate text requests from current evidence rather than retaining old
        # verdicts when a later deployment has changed the observed text.
        if diffs and item['id'] not in MIXED and item['status'] != 'Cannot verify':
            matched = sum(d['matches'] for d in diffs)
            if matched == len(diffs):
                item['status'] = 'Fixed'
                item['finding'] = 'Fresh live content matches the Required Change wording. See the word-level comparison and timestamped evidence.'
            elif item['status'] == 'Fixed':
                item['status'] = 'Partially fixed'
                item['finding'] = 'The requested content is substantially present, but literal wording differences remain. See the colored comparison.'
        if item['id'] == '3.10' and diffs and all(d['matches'] for d in diffs):
            item['status'] = 'Fixed'
            item['finding'] = 'The anonymity notice heading, explanatory text and Continue action match Required Change.'
        # The date row is a wording requirement, but its likely source typo is
        # still visible in Expected; do not silently replace it with live wording.
        if item['id'] in ('9.7', '10.3') and diffs and not all(d['matches'] for d in diffs):
            item['status'] = 'Not fixed'
            item['finding'] += ' The document appears to contain a typo; Expected is retained verbatim.'
