"""Evita publicar por descuido datos personales o credenciales."""
import re
import subprocess
import unittest

FILES = subprocess.check_output(['git', 'ls-files'], text=True).splitlines()
ALLOWED_JSON = {'manifest.json'}
SECRETS = re.compile(r'ghp_[A-Za-z0-9]{20}|github_pat_|sk-[A-Za-z0-9_-]{20}|AKIA[0-9A-Z]{16}|BEGIN [A-Z ]*PRIVATE KEY')
EMAIL = re.compile(r'[\w.+-]+@(?:gmail|hotmail|outlook|icloud|yahoo)\.\w+')


class Privacy(unittest.TestCase):
    def test_no_data_files(self):
        bad = [f for f in FILES if f.endswith(('.json', '.csv', '.ics')) and f not in ALLOWED_JSON]
        self.assertEqual(bad, [])

    def test_no_embedded_seed(self):
        for name in ('app.js', 'views.js', 'storage.js', 'session.js', 'coros.js', 'charts.js', 'insights.js', 'quotes.js', 'look.js', 'tips.js', 'plan.js', 'racebook.js', 'review.js', 'calendar.js', 'feel.js', 'metas.js', 'grow.js', 'barcode.js', 'training.js'):
            with open(name, encoding='utf-8') as source:
                self.assertNotIn('SEED', source.read())

    def test_no_secrets_or_personal_email(self):
        for name in FILES:
            if name.endswith(('.png', '.jpg', '.woff')) or name == 'test_privacy.py':
                continue
            with open(name, encoding='utf-8') as source:
                text = source.read()
            with self.subTest(name):
                self.assertIsNone(SECRETS.search(text))
                self.assertIsNone(EMAIL.search(text))

    def test_photos_have_no_metadata(self):
        for name in FILES:
            if name.endswith('.jpg'):
                with open(name, 'rb') as source, self.subTest(name):
                    data = source.read()
                    for mark in (b'Exif\x00', b'http://ns.adobe.com/xap', b'Photoshop 3.0'):
                        self.assertNotIn(mark, data)


if __name__ == '__main__':
    unittest.main()
