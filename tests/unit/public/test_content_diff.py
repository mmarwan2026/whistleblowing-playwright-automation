"""Regression checks for review findings that must not become false text defects."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'data/ui'))
from content_diff import build_diffs


class ContentDiffTests(unittest.TestCase):
    def item(self, identifier, table, expected):
        return {'id': identifier, 'source': {'table': table}, 'expected': [expected],
                'status': 'Fixed', 'finding': 'Verified behavior or visual evidence.'}

    def test_visual_logo_and_mailbox_behavior_keep_verified_results(self):
        items = [self.item('1.19', 1, 'Text embedded in a logo'),
                 self.item('12.7', 12, 'Please fix message entry.')]
        build_diffs(items, {'pages': [], 'capturedAt': 'test'}, [])
        for item in items:
            self.assertEqual(item['status'], 'Fixed')
            self.assertEqual(item['contentDiffs'], [])

    def test_current_confirmation_and_followup_names_resolve_evidence(self):
        for identifier, section, step in [('10.1', 10, 'Report Submitted Successfully'),
                                          ('11.2', 11, 'Follow Up on a Report')]:
            item = self.item(identifier, section, step)
            page = {'step': step, 'capturedAt': 'test', 'frames': []}
            record = {'step': step, 'value': step, 'jsonPointer': '/pages/0/frames/0/headings/0'}
            build_diffs([item], {'pages': [page], 'capturedAt': 'test'}, [record])
            self.assertTrue(item['contentDiffs'][0]['matches'])

    def test_unfair_treatment_compares_the_relevant_phrase(self):
        item = self.item('1.4', 1, 'including unfair treatment')
        records = [{'step': 'Landing page', 'value': value, 'jsonPointer': f'/pages/0/frames/0/textBlocks/{i}'}
                   for i, value in enumerate(['Use your credentials', 'Report concerns such as unfair treatment.'])]
        build_diffs([item], {'pages': [], 'capturedAt': 'test'}, records)
        self.assertEqual(item['contentDiffs'][0]['actual'], 'such as unfair treatment')


if __name__ == '__main__':
    unittest.main()
