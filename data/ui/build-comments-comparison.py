"""Compare the supplied October 27 review with the recorded UI, without browsing."""
import collections
import hashlib
import json
import re
import sys
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SOURCE = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('G:/Marwan/RSG/Documents/Comments 20261027.docx')
UI_PATH = ROOT / 'data/ui/public-ui-text.json'
RAW = UI_PATH.read_text(encoding='utf-8-sig')
UI = json.loads(RAW)
NS = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
      'a': 'http://schemas.openxmlformats.org/drawingml/2006/main'}
REL = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}embed'
SECTIONS = ['Landing Page', 'Reporting & Confidentiality Notice', 'Reporter Information',
            'Report Details', 'Individuals Involved', 'Entities Involved', 'Previous Reporting',
            'Supporting Documents', 'Declaration and Consent', 'Thank You', 'Follow Up', 'Your Report']
PREFIXES = ['Landing page', 'Reporting & Confidentiality Notice', 'Reporter Information',
            'Report Details', 'Individuals Involved', 'Entities Involved', 'Previous Reporting',
            'Supporting Documents', 'Declaration and Consent', 'Report Submitted Successfully', 'Follow Up on a Report', 'Your Report']

def paragraphs(node):
    return [''.join(t.text or '' for t in p.findall('.//w:t', NS)).strip()
            for p in node.findall('.//w:p', NS)]

def norm(value):
    # Formatting tolerance only; punctuation discrepancies are explicitly called out below.
    return re.sub(r'\s+', ' ', value).strip().casefold().rstrip('*').rstrip().rstrip('.')

records = []
page_start = RAW.index('"pages": [')
for index, page in enumerate(UI['pages']):
    marker = '"step": ' + json.dumps(page['step'], ensure_ascii=False)
    page_start = RAW.index(marker, page_start)
    end = RAW.find('\n    {\n      "area":', page_start)
    end = len(RAW) if end < 0 else end
    for fi, frame in enumerate(page['frames']):
        for key, values in frame.items():
            if key == 'fields':
                values = [(f'fields/{j}/{k}', v) for j, field in enumerate(values)
                          for k, v in field.items() if k in ('label', 'title', 'placeholder') and v]
            elif isinstance(values, list):
                values = [(f'{key}/{j}', value) for j, value in enumerate(values) if isinstance(value, str)]
            else:
                continue
            for pointer, value in values:
                position = RAW.find(json.dumps(value, ensure_ascii=False), page_start, end)
                records.append({'step': page['step'], 'value': value,
                                'jsonPointer': f'/pages/{index}/frames/{fi}/{pointer}',
                                'line': RAW.count('\n', 0, position) + 1 if position >= 0 else None})

def evidence(section, *needles):
    prefix = PREFIXES[section - 1] if section else ''
    found = []
    for needle in needles:
        for record in records:
            if (not section or record['step'].startswith(prefix)) and norm(needle) in norm(record['value']):
                if record not in found:
                    found.append(record)
                break
    return found

with zipfile.ZipFile(SOURCE) as archive:
    document = ET.fromstring(archive.read('word/document.xml'))
    rows = []
    for table_index, table in enumerate(document.findall('w:body/w:tbl', NS), 1):
        header_cells = table.findall('w:tr', NS)[0].findall('w:tc', NS)
        headers = [' '.join(paragraphs(cell)).strip() for cell in header_cells]
        expected_column = next(index for index, header in enumerate(headers) if norm(header) == 'required change')
        current_column = next(index for index, header in enumerate(headers) if norm(header) == 'current')
        assert expected_column != current_column
        for row_index, row in enumerate(table.findall('w:tr', NS)):
            cells = row.findall('w:tc', NS)
            if row_index == 0 or len(cells) < 2:
                continue
            required = [p for p in paragraphs(cells[expected_column]) if p]
            if not required:
                continue
            rows.append({'id': f'{table_index}.{row_index}', 'section': SECTIONS[table_index - 1],
                         'source': {'table': table_index, 'row': row_index,
                                    'expectedColumn': headers[expected_column],
                                    'expectedColumnIndex': expected_column + 1,
                                    'currentText': [p for p in paragraphs(cells[current_column]) if p],
                                    'currentScreenshotIds': [b.get(REL) for b in cells[current_column].findall('.//a:blip', NS)]},
                         'required': required, 'status': 'Cannot verify',
                         'finding': 'The required paragraph/body text or state is not recorded by this inventory.',
                         'evidence': []})
    by_id = {row['id']: row for row in rows}

    def assess(identifier, status, finding, *needles):
        item = by_id[identifier]
        item.update(status=status, finding=finding,
                    evidence=evidence(item['source']['table'], *needles))

    # Confirmed positive matches must be present in the corresponding page's recorded text.
    fixed = {
        '3.1': 'I do not wish to disclose my identity and would like to remain anonymous.',
        '3.2': 'Enter the full company name. Do not use acronyms.',
        '3.3': 'Enter the full department name. Do not use acronyms.',
        '3.4': 'Enter your full job title. Do not use acronyms.',
        '3.5': 'How would you like us to contact you? You may select one or both contact methods.',
        '4.3': 'Select the category that best describes the main matter being reported.',
        '4.9': 'Is this matter still ongoing?', '4.11': 'Unsure',
        '5.1': 'Individuals Involved',
        '5.2': 'Please provide information about any individuals involved in the reported matter, including witnesses, affected parties, or individuals alleged to have committed misconduct.',
        '5.3': 'I am not aware of the details of the individuals involved.',
        '5.4': 'Select this option if the reported matter involves a member of the Internal Audit team.',
        '5.7': 'Add Another Individual',
        '5.9': 'Select this option if the reported matter involves a member of the Internal Audit team.',
        '6.1': 'Please provide details of any entities involved in the reported matter.',
        '6.2': 'I am not aware of the details of the entities involved.', '6.6': 'Add Another Entity',
        '7.1': 'Has this matter previously been reported, escalated, or investigated?',
        '7.2': 'Do you know the reference number of the previously submitted report?',
        '7.3': 'Yes, through this whistleblowing platform.',
        '7.4': 'Yes, through another reporting channel (e.g., line management, Human Resources, or Compliance).',
        '7.6': 'Please provide the Report Reference Number.',
        '7.7': 'Provide the exact or approximate date the matter was previously reported',
        '7.9': 'Enter the full department or team name. Do not use acronyms.',
        '8.1': 'Supporting Documents', '9.2': 'Declaration and Consent',
        '9.8': 'I have read and understood the declaration above and wish to submit my report.',
        '11.1': 'Back to the Homepage', '11.5': 'Access My Report',
    }
    for identifier, expected in fixed.items():
        assess(identifier, 'Fixed', 'Requested wording is present in the captured UI.', expected)
        assert by_id[identifier]['evidence'], f'Missing positive evidence for {identifier}'

    assess('1.7', 'Not fixed', 'Heading remains "Cyber Security"; requested "Cybersecurity".', 'Cyber Security')
    assess('1.15', 'Partially fixed', 'Requested Quick Exit tooltip appears on every captured page. The visible "Quick Exit" caption and its action cannot be verified because the inventory records its accessible name as the tooltip.', 'Click to leave this page instantly.')
    by_id['1.15']['evidence'] = [r for r in records if '/titles/' in r['jsonPointer'] and r['value'] == 'Click to leave this page instantly. Use if you need to hide your activity quickly.']
    assess('1.18', 'Partially fixed', 'Requested trigger button is present; the handling-information dialog and its full text were not captured.', 'Click here to know how reports are handled')
    assess('1.19', 'Cannot verify', 'Only the English locale was captured; the Arabic wording cannot be assessed.')
    assess('1.10', 'Cannot verify', 'Screenshot rId16 targets the "Independent · Anonymous · Confidential · Secure" banner. Plain banner/body text is outside the capture selectors, so its absence from JSON does not prove deletion.')
    assess('1.16', 'Cannot verify', 'No "Open Channel" action is recorded. The landing links contain only home, "Start a new report" and "Use your credentials"; the inventory cannot establish whether uncaptured card elements supply other actions.', 'Start a new report', 'Use your credentials')
    assess('2.5', 'Not fixed', 'Notice navigation is still "Cancel", rather than the requested "Back".', 'Cancel')
    assess('3.6', 'Cannot verify', 'Country picker options, searches, viewport geometry and text clipping were not captured or tested.')
    assess('3.7', 'Fixed', 'Neither Back nor Previous is recorded among first-step buttons or links; Next remains. This verifies the captured first-step state.', 'Next')
    assess('3.8', 'Fixed', 'Phone contact option and Phone Number input label are both present.', 'Phone', 'Phone Number')
    assess('3.9', 'Fixed', 'Email contact option and Email Address input label are both present.', 'Email', 'Email Address')
    assess('3.10', 'Partially fixed', 'Dialog heading matches. Its recorded button is "Close", rather than "Continue". The requested explanatory paragraphs were not captured.', 'Before You Submit an Anonymous Report')
    by_id['3.10']['evidence'] += [r for r in records if r['step'] == 'Anonymity notice' and r['value'] == 'Close'][:1]
    assess('3.11', 'Partially fixed', 'Your Relationship to RSG label is present. "Select a reporter category" cannot be checked because select option/empty-selection text is not captured.', 'Your Relationship to RSG')
    for identifier, field, tooltip in [
        ('4.2', 'Please describe the details of the matter you are reporting', 'Include who was involved, what happened, when it occurred, where it occurred, and how you became aware of it.'),
        ('4.4', 'Please identify any relevant law, regulation, policy', 'Examples may include the Code of Conduct, company policies, contractual obligations, laws, regulations, or industry standards.'),
        ('4.6', 'Please describe where the matter occurred', 'Include the project, office, site, city, country, or any other location information that may help identify where the matter occurred.'),
    ]:
        assess(identifier, 'Partially fixed', f'Field wording is substantially updated, but its recorded title repeats the label instead of the requested tooltip: "{tooltip}". The label also omits the requested final period. Custom hover tooltips, if any, were not captured.', field)
    assess('4.5', 'Cannot verify', 'Awareness textarea is recorded with an empty label and null title/placeholder; the adjacent question and example list are body text, which the collector omits.', 'howdidyoubecome')
    assess('4.7', 'Cannot verify', 'Date input exists but its label/title are empty; the adjacent question text is not captured.')
    assess('4.8', 'Cannot verify', 'A native date input is recorded, but displayed date format, required-star alignment and platform-wide consistency require visual/browser checks.')
    assess('4.10', 'Partially fixed', 'Previous appears on the intermediate steps, but Declaration and Consent still uses Back. The comment requests Previous on subsequent pages.', 'Previous')
    by_id['4.10']['evidence'] += [r for r in records if r['step'] == 'Declaration and Consent' and r['value'] == 'Back'][:1]
    assess('4.12', 'Cannot verify', 'The category control was captured while showing Loading..., not its final prompt or option list. The separately shared reference list is not supplied in these two inputs.', 'Loading…')
    for identifier in ['5.5', '6.3']:
        assess(identifier, 'Fixed', 'Screenshot rId48 targets Search, Filter, Export and Bulk toolbar actions. None appears among the recorded visible buttons on this step. This verifies removal in the captured state only.', 'Add Another Individual' if identifier.startswith('5') else 'Add Another Entity')
    assess('5.6', 'Partially fixed', 'All requested field names and Select are captured, including Role in Reported Matter. Job/company/department/role fields have null titles, so the requested tooltips are not evidenced; custom hover content was not captured.', 'Job Title 1', 'Company Name 1', 'Department Name 1', 'Email Address 1', 'Select 1', 'Phone Number 1', 'Role in Reported Matter 1')
    assess('5.8', 'Cannot verify', 'Requirement conflict: this row requests "I do not know...", while row 5.3 requests "I am not aware..." for the same checkbox (confirmed from screenshot rId50). Current UI implements row 5.3, not this alternative.', 'I am not aware of the details of the individuals involved.')
    assess('6.4', 'Partially fixed', 'Requested relationship field is present. Its title is null and the requested explanatory tooltip is not captured.', 'How is this entity related to the reported matter? 1')
    assess('6.5', 'Cannot verify', 'Entity Name field has a null title. The requested tooltip is not evidenced by recorded attributes; custom hover tooltips were not captured.', 'Entity Name 1')
    assess('7.5', 'Partially fixed', 'Requested wording is present, but the final period is missing from the recorded option.', 'No, this is the first time I am reporting this matter.')
    assess('7.8', 'Partially fixed', 'Question label is updated. Its title repeats the question instead of "Select the channel you used to report this matter previously."', 'Through which channel was the matter previously reported?')
    assess('7.11', 'Cannot verify', 'The relevant-information field and requested handling-history tooltip are not represented in the captured branch; a complete field/branch check is needed.')
    assess('7.12', 'Fixed', 'Updated outcome label and requested status/outcome tooltip are both present.', 'If known, what was the outcome of your previously submitted report?', 'If known, provide the status or outcome of the previous report, including any actions taken.')
    assess('7.13', 'Partially fixed', 'Full Name, Job Title, Company Name, Department Name and the three requested job/company/department tooltips are present. Select is captured, but Email Address and Phone Number inputs are not. Heading still says "To whom was the matter(s) reported?" rather than the replacement written in this row.', 'Full Name', 'Job Title', 'Company Name', 'Department Name', 'Select', 'To whom was the matter(s) reported?')
    for identifier in ['8.3', '8.4', '8.5', '8.6']:
        assess(identifier, 'Cannot verify', 'No uploaded-file table or upload-guidance dialog was captured. The step heading alone does not verify this table/dialog change.')
    assess('9.1', 'Fixed', 'Progress includes 7Declaration and Consent and the corresponding seventh step is captured.', '7Declaration and Consent')
    assess('9.7', 'Cannot verify', 'Declaration body text is not captured. The source request itself says "Personal date"; confirm whether "Personal data" is intended before applying an exact-text test.')
    for identifier in ['10.1', '10.2', '10.3']:
        assess(identifier, 'Cannot verify', 'Submission confirmation/Thank You page is excluded from this inventory. Row 10.3 also contains source typo "Baeck"; intended wording should be clarified if tested literally.')
    assess('11.2', 'Partially fixed', 'Follow Up on a Report heading matches. The explanatory paragraph is not recorded.', 'Follow Up on a Report')
    assess('11.4', 'Partially fixed', 'Reference Number* and Access Code* show required markers. Both fields have null titles, so tooltip additions are not evidenced. Actual required-field validation was not tested.', 'Reference Number*', 'Access Code*')
    for identifier in [f'12.{i}' for i in range(1, 8)]:
        assess(identifier, 'Cannot verify', 'Authenticated follow-up was not captured (coverage.authenticatedFollowUp=false); text, status behavior and message-editor fix cannot be assessed.')

    # General requests occur outside the twelve comparison tables.
    body_paragraphs = document.findall('w:body/w:p', NS)
    general = False
    number = 0
    for paragraph in body_paragraphs:
        value = ''.join(t.text or '' for t in paragraph.findall('.//w:t', NS)).strip()
        if value == 'General:':
            general = True
            continue
        if not general or not value or value == 'Evidence section':
            continue
        number += 1
        rows.append({'id': f'13.{number}', 'section': 'General', 'source': {'location': 'General section'},
                     'required': [value], 'status': 'Cannot verify',
                     'finding': 'Requires behavioral, file-upload, visual, or staff-interface testing; the text inventory does not contain this evidence.', 'evidence': []})
    if 'word/comments.xml' in archive.namelist():
        comments = ET.fromstring(archive.read('word/comments.xml'))
        for index, comment in enumerate(comments.findall('w:comment', NS), 1):
            comment_id = comment.get('{'+NS['w']+'}id')
            anchors = []
            for ti, table in enumerate(document.findall('w:body/w:tbl', NS), 1):
                for ri, row in enumerate(table.findall('w:tr', NS)):
                    if any(start.get('{'+NS['w']+'}id') == comment_id for start in row.findall('.//w:commentRangeStart', NS)):
                        anchors.append({'table': ti, 'row': ri, 'section': SECTIONS[ti - 1]})
            rows.append({'id': f'WORD-COMMENT-{index}', 'section': 'Word review comment',
                         'source': {'location': 'word/comments.xml', 'commentId': comment_id, 'anchors': anchors},
                         'required': [p for p in paragraphs(comment) if p], 'status': 'Cannot verify',
                         'finding': 'This Word comment is anchored to the Thank You screenshot/credentials wording in table 10, row 1. That page was not captured. It is not treated as a global requirement for other pages.',
                         'evidence': []})

if UI.get('liveReview'):
    by_id = {row['id']: row for row in rows}
    section_prefixes = {index + 1: [prefix] for index, prefix in enumerate(PREFIXES)}
    section_prefixes[3].append('Anonymity notice')
    section_prefixes[12] += ['Mailbox', 'Attachment History']

    def live_proof(section, value, exact=False):
        prefixes = section_prefixes[section]
        wanted = norm(value).replace('↗', '').strip()
        found = []
        for record in records:
            if not any(record['step'].startswith(prefix) for prefix in prefixes):
                continue
            actual = norm(record['value']).replace('↗', '').strip()
            if (actual == wanted if exact else wanted in actual):
                found.append(record)
                break
        return found

    def live_set(identifier, status, finding, *expected):
        item = by_id[identifier]
        section = item['source'].get('table')
        item.update(status=status, finding=finding, evidence=[])
        for text in expected:
            item['evidence'] += live_proof(section, text)

    def live_text(identifier, expected, fallback=None, explanation=None):
        item = by_id[identifier]
        section = item['source']['table']
        expected = [expected] if isinstance(expected, str) else expected
        proofs = [live_proof(section, text) for text in expected]
        if all(proofs):
            live_set(identifier, 'Fixed', explanation or 'Verified the requested text in the refreshed live page/section.', *expected)
        else:
            live_set(identifier, 'Not fixed', 'Requested wording is absent from the fully captured live section.' + ((' Current wording: ' + fallback) if fallback else ''), *( [fallback] if fallback else []))
            item['missingText'] = [text for text, proof in zip(expected, proofs) if not proof]

    for identifier in ['1.2', '1.3', '1.8', '1.9', '1.11', '1.12', '1.13', '1.14', '1.17',
                       '4.1', '4.5', '8.2', '9.3', '9.4', '9.5', '9.6', '11.3', '12.1']:
        live_text(identifier, by_id[identifier]['required'])
    live_set('1.1', 'Not fixed', 'The requested standalone Follow up caption is not shown. The current follow-up card is TRACK OR UPDATE A REPORT / Use your credentials.', 'TRACK OR UPDATE A REPORT', 'Use your credentials')
    live_set('1.4', 'Fixed', 'The stray apostrophe is absent from the live unfair-treatment copy. The complete grievance description now matches the separate full-copy requirement in row 1.13.', 'unfair treatment')
    live_set('1.5', 'Not fixed', 'The card caption is MAKE A NEW REPORT / Start a new report, rather than the requested Submit a Report.', 'MAKE A NEW REPORT', 'Start a new report')
    live_set('1.6', 'Not fixed', 'The card caption is TRACK OR UPDATE A REPORT / Use your credentials, rather than Follow Up on a Report.', 'TRACK OR UPDATE A REPORT', 'Use your credentials')
    live_text('1.7', 'Cybersecurity', 'Cyber Security')
    live_set('1.10', 'Fixed', 'The old duplicate banner ending in Secure is absent from the live page. The remaining banner is the requested INDEPENDENT • ANONYMOUS • CONFIDENTIAL.', 'INDEPENDENT • ANONYMOUS • CONFIDENTIAL')
    live_set('1.15', 'Fixed', 'QUICK EXIT caption and requested tooltip are present on the captured public screens.', 'QUICK EXIT', 'Click to leave this page instantly. Use if you need to hide your activity quickly.')
    live_text('1.16', 'Open Channel')
    live_text('1.18', [by_id['1.18']['required'][-1], 'Click here to know how reports are handled'])
    live_text('2.1', by_id['2.1']['required'], 'Reports that are specific, accurate, and fact-based enable a more thorough and timely review, helping ensure that concerns are assessed fairly and appropriately.')
    live_text('2.2', by_id['2.2']['required'], 'Confidentiality applies to both the handling team and the reporter.')
    live_text('2.3', 'where appropriate', 'where possible')
    live_text('2.4', by_id['2.4']['required'], 'Personal data submitted through the Whistleblowing Platform')
    notice_back = live_proof(2, 'Back', exact=True)
    live_set('2.5', 'Fixed' if notice_back else 'Not fixed', 'Back is present on the live notice.' if notice_back else 'The live notice still has Cancel instead of Back.', 'Back' if notice_back else 'Cancel')
    live_set('3.10', 'Partially fixed', 'The heading and all three explanatory paragraphs are now verified. The dialog action remains Close instead of Continue.', 'Before You Submit an Anonymous Report', 'These details cannot be recovered if they are lost', 'please return periodically', 'Close')
    live_text('3.11', ['Your Relationship to RSG', 'Select a reporter category'])
    live_text('4.7', 'Please provide the exact or approximate date of when the reported matter occurred or began')
    live_set('4.10', 'Fixed', 'Previous is now present on the intermediate steps and Declaration and Consent; the prior Back mismatch is resolved.', 'Previous')
    by_id['4.10']['evidence'] += live_proof(9, 'Previous', exact=True)
    live_set('4.12', 'Partially fixed', 'Verified the final category prompt and live dropdown options. The separately shared reference option list is not supplied, so list equivalence remains unverified.', 'Choose the category that best describes the matter.', 'Conflict of interest - Commercial')
    live_set('6.4', 'Partially fixed', 'The relationship field is present. Its title remains null and the requested explanatory tooltip is absent from captured guidance.', 'How is this entity related to the reported matter? 1')
    live_set('7.11', 'Not fixed', 'The requested handling-history tooltip is absent from the inspected live reporting branches. The recipient field instead exposes the different department/team-name tooltip.', 'Enter the full department or team name. Do not use acronyms.')
    live_text('8.3', 'Supporting Documents*')
    live_set('8.4', 'Fixed', 'The live document table header now says No. instead of the old sequential-number wording.', 'No. Upload File File Description*')
    live_set('8.5', 'Fixed', 'File Description column and the requested description/relevance tooltip are present in the live document table.', 'File Description', 'Provide a brief description of the file and its relevance to the reported matter.')
    upload_expected = [text for text in by_id['8.6']['required'] if text.strip() and not ('Cancel' in text and 'Upload Files' in text)] + ['Cancel', 'Upload Files']
    live_text('8.6', upload_expected)
    live_text('9.7', 'Personal data provided in connection with this report may be collected, used, stored, shared, and retained to assess, investigate, manage, and resolve the matter in accordance with applicable laws and Group policies.', explanation='Verified the live Personal data paragraph. The source says Personal date; treated as an obvious source typo, not a required application typo.')
    live_set('10.1', 'Partially fixed', 'Success heading and short save/download instruction match. The longer credentials paragraph has different wording from the requested replacement (for example, save or download versus save).', 'Report Submitted Successfully', 'Save or download the credentials below before leaving this page.', 'Before leaving this page, save or download')
    live_set('10.2', 'Partially fixed', 'Copy Credentials and Download Credentials are present. Placement inside the requested navy box was not recorded in the confirmation DOM and is not claimed as verified.', 'Copy Credentials', 'Download Credentials')
    live_set('10.3', 'Fixed', 'Back to the Homepage is present. The source typo Baeck is interpreted as Back.', 'Back to the Homepage')
    live_text('11.2', by_id['11.2']['required'])
    live_set('11.4', 'Partially fixed', 'Both required markers are present; the input titles are null and no tooltip guidance is captured. Functional required-field validation is not inferred solely from the asterisks.', 'Reference Number*', 'Access Code*')
    live_set('12.2', 'Cannot verify', 'The live synthetic report shows Under Assessment. The complete allowed status list and transition rules require an agreed workflow specification or staff lifecycle testing; a single current status cannot establish those rules.', 'Under Assessment')
    live_text('12.3', 'There are currently no messages for this report.', 'No messages yet.')
    live_text('12.4', 'New Message', 'Your Message')
    live_text('12.5', 'Attachment History', 'Attachment History')
    live_text('12.6', by_id['12.6']['required'], 'File Upload Guidance: Document metadata')
    for item in rows:
        if item['id'].startswith('WORD-COMMENT-'):
            item.update(status='Not fixed', finding='Verified the actual submission confirmation: its credential label and instruction still say Reference Number, rather than the anchored request Report Reference Number.', evidence=live_proof(10, 'Reference Number', exact=True))

    behavior_sources = [('public-ui-text.json', UI.get('liveChecks', []), UI['capturedAt'])]
    for filename in ['live-behavior.json', 'staff-reference-check.json', 'live-visual-review.json', 'upload-live-check.json', 'country-code-check.json']:
        path = UI_PATH.parent / filename
        if path.exists():
            payload = json.loads(path.read_text(encoding='utf-8'))
            behavior_sources.append((filename, payload.get('checks', []), payload.get('capturedAt', UI['capturedAt'])))
    behavior_sources.sort(key=lambda entry: entry[2])
    for filename, checks, checked_at in behavior_sources:
        for index, check in enumerate(checks):
            if check['requirementId'] not in by_id:
                continue
            if check.get('imageSha256'):
                image_path = UI_PATH.parent / check['screenshot']
                assert hashlib.sha256(image_path.read_bytes()).hexdigest() == check['imageSha256'], 'Visual evidence has changed; review it again.'
            item = by_id[check['requirementId']]
            item.update(status=check['status'], finding=check['finding'])
            item['liveCheck'] = {'file': filename, 'index': index, 'capturedAt': checked_at, **check}
            matching = [r for r in records if r['step'] == check.get('step') and '/textBlocks/' in r['jsonPointer']]
            if matching:
                item['evidence'] = matching[:4]
                if check['requirementId'] in ['13.2', '13.3']:
                    item['evidence'] = [r for r in matching if 'dataBase64' in r['value']] or item['evidence']
            elif not item['evidence']:
                item['evidence'] = [{'step': check.get('step', 'Live check'), 'value': check['finding'], 'jsonPointer': None, 'line': None}]
    live_set('13.6', 'Partially fixed' if by_id['13.2']['status'] == 'Fixed' else 'Not fixed',
             ('The valid DOCX/TXT/XLSX bulk upload check succeeded. ' if by_id['13.2']['status'] == 'Fixed' else 'The valid-file bulk upload check did not complete successfully. ') + 'The inspected upload guidance does not list allowed formats, maximum count or size limits.')
    by_id['13.6']['evidence'] = by_id['13.2']['evidence']
    by_id['13.6']['liveCheck'] = by_id['13.2'].get('liveCheck')

# The expected values are the unchanged Required Change cells. Do not replace
# their wording with text from Current, another row, or the live application.
by_id = {row['id']: row for row in rows}
for item in rows:
    item['expected'] = list(item['required'])
    item['expectedSource'] = item['source'].get('expectedColumn', item['source'].get('location', 'Required Change'))
    assert item['expected'] == item['required']
if UI.get('liveReview'):
    live_set('1.4', 'Not fixed', 'Required Change says including unfair treatment. The live description says such as unfair treatment. Row 1.13 requests that longer description, but it does not replace this row’s expected value.', 'unfair treatment')
    live_set('5.8', 'Not fixed', 'Required Change says I do not know the details of the individuals involved. The live checkbox says I am not aware of the details of the individuals involved. Row 5.3 requests the latter wording; the two requested changes conflict, and each row is assessed independently.', 'I am not aware of the details of the individuals involved.')
    live_set('9.7', 'Not fixed', 'Required Change literally says Personal date. The live text says Personal data. The likely source typo is flagged, but the expected wording has not been silently corrected.', 'Personal data provided in connection with this report')
    live_set('10.3', 'Not fixed', 'Required Change literally says Baeck to the Homepage. The live link says Back to the Homepage. The likely source typo is flagged, but the expected wording has not been silently corrected.', 'Back to the Homepage')

from content_diff import build_diffs
build_diffs(rows, UI, records)
counts = dict(collections.Counter(row['status'] for row in rows))
assert len(rows) == len({row['id'] for row in rows}), 'Duplicate review IDs'
source_lines = RAW.splitlines()
for item in rows:
    if item['status'] == 'Fixed':
        assert item['evidence'], f'Fixed item has no evidence: {item["id"]}'
    for proof in item['evidence']:
        if not proof['jsonPointer']:
            continue
        value = UI
        for segment in proof['jsonPointer'].strip('/').split('/'):
            value = value[int(segment)] if isinstance(value, list) else value[segment]
        assert value == proof['value'], f'Incorrect pointer: {item["id"]}'
        assert proof['line'] and json.dumps(value, ensure_ascii=False) in source_lines[proof['line'] - 1], f'Incorrect evidence line: {item["id"]}'
report = {'reviewBasis': 'Supplied DOCX compared with the existing JSON snapshot; no fresh live-site or functional testing.',
          'comparisonContract': {'expected': 'Unchanged Required Change column of the source DOCX',
                                 'actual': 'Recorded live-site text and browser behavior',
                                 'originalCurrentColumn': 'Historical context only; never the expected result'},
          'sourceDocument': str(SOURCE), 'sourceDocumentSha256': hashlib.sha256(SOURCE.read_bytes()).hexdigest(),
          'inventoryFile': 'public-ui-text.json', 'inventorySha256': hashlib.sha256(UI_PATH.read_bytes()).hexdigest(),
          'inventoryCapturedAt': UI['capturedAt'], 'inventoryCoverage': UI['coverage'],
          'statusDefinitions': {'Fixed': 'Requested change is supported by recorded text/visible controls.',
              'Partially fixed': 'Some changes are supported, but at least one mismatch or unverified component remains.',
              'Not fixed': 'Recorded current wording directly contradicts the requested change.',
              'Cannot verify': 'Required state/text/behavior is missing from capture, or requirements conflict.'},
          'limitations': ['Most ordinary paragraph text is not collected; absence from JSON is not proof a change failed.',
              'Custom hover tooltip text, select options, table headers and layout are not comprehensively collected.',
              'No authenticated follow-up, submission confirmation, Arabic locale, upload flow or staff UI was captured.',
              'Fixed is scoped to the captured state; it is not a functional or visual acceptance-test result.',
              'Matching tolerates whitespace, letter case, required asterisks, row suffixes where explicitly stated, and terminal punctuation except where an exact discrepancy is called out.',
              'IDs are table-number.row-number in the DOCX, excluding the header row. General bullets and the Word review comment have separate IDs.'],
          'summary': {'total': len(rows), 'byStatus': counts}, 'items': rows}
if UI.get('liveReview'):
    report['reviewBasis'] = 'Supplied DOCX compared with refreshed live DOM, conditional branches, confirmation, authenticated follow-up, and recorded browser behavior checks.'
    report['limitations'] = [
        'Fixed means verified in the specified live state/check; it is not a guarantee for every role, browser, viewport or workflow state.',
        'Behavior findings include the test step and, where available, screenshots and recorded measurements.',
        'Credentials and synthetic report references are redacted from the exported UI inventory.',
        'The separately shared category reference list is not supplied. Source checkbox wording conflicts between rows 5.3 and 5.8.',
        'Duplicate prevention cannot be assessed if the initial upload fails. Full status lifecycle rules require a workflow specification or controlled staff transitions.',
        'Native titles and exposed tooltip content are captured; tooltip findings are scoped to the inspected field/header interactions.',
        'Expected preserves source wording verbatim. Likely source typos and conflicting requests are explicitly identified and are not silently rewritten.',
    ]
OUT = UI_PATH.parent
(OUT / 'comments-comparison.json').write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')

def esc(value):
    return value.replace('|', '\\|').replace('\n', '<br>')

def refs(item):
    references = [f'[L{e["line"]}](./public-ui-text.json#L{e["line"]})' for e in item['evidence'] if e['line']]
    if item.get('liveCheck'):
        references.append(f'[Live check](./{item["liveCheck"]["file"]})')
        if item['liveCheck'].get('screenshot'):
            references.append(f'[Screenshot](./{item["liveCheck"]["screenshot"]})')
    return ', '.join(references) or 'Not captured'

lines = ['# Comments comparison — 27 October 2026', '',
         f'Compared the supplied Comments 20261027.docx with the {"refreshed live UI capture" if UI.get("liveReview") else "existing UI snapshot"} recorded **{UI["capturedAt"]}**.', '',
         '**Result: '+str(len(rows))+' review items.** '+ '; '.join(f'{key}: **{value}**' for key, value in counts.items())+'.', '',
         (report['reviewBasis'] + ' “Cannot verify” items state the remaining blocker.'), '',
         '**Expected:** the document’s unchanged **Required Change** column. **Actual:** the recorded live site. The original Current column is historical context only. Conflicting rows and likely source typos are shown explicitly, not substituted with live wording.', '',
         '## Confirmed mismatches and incomplete changes', '',
         '| ID | Section | Status | Finding | JSON evidence |', '|---|---|---|---|---|']
for item in rows:
    if item['status'] in ('Not fixed', 'Partially fixed'):
        lines.append(f'| {item["id"]} | {item["section"]} | {item["status"]} | {esc(item["finding"])} | {refs(item)} |')
lines += ['', '## Complete review', '', 'Rows refer to their source table and row, excluding the header. All nonempty required-change rows, General bullets and the Word review comment are included. A row may contain several requested subchanges; the finding states which components remain open.', '']
for section in SECTIONS + ['General', 'Word review comment']:
    items = [item for item in rows if item['section'] == section]
    lines += [f'### {section}', '', '| ID | Expected — Required Change | Status | Actual — live site / finding | JSON evidence |', '|---|---|---|---|---|']
    for item in items:
        lines.append(f'| {item["id"]} | {esc(" / ".join(item["required"]))} | {item["status"]} | {esc(item["finding"])} | {refs(item)} |')
    lines.append('')
lines += ['## Limits and source ambiguities', ''] + [f'- {value}' for value in report['limitations']]
lines += ['', '- Individuals checkbox wording conflicts between source rows 5.3 and 5.8; both refer to the same control.',
          '- Source typos include “Personal date” (9.7), “Baeck” (10.3), and “county name” (3.6). Expected retains this source wording verbatim; findings flag the likely source issues.',
          '- The requested category reference list is not included in either supplied input.', '',
          'Machine-readable findings and exact JSON pointers: [comments-comparison.json](./comments-comparison.json).', '']
(OUT / 'comments-comparison.md').write_text('\n'.join(lines), encoding='utf-8')
print(json.dumps(report['summary'], ensure_ascii=False))
