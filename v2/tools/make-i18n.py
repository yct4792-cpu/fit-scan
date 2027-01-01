# python3 tools/make-i18n.py  (run from v2/) regenerates src/ui/i18n.js
import json, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
for f in ['en', 'zh', 'ms']: exec(open(f + '.py').read())
out = "// Complete English and Simplified Chinese. Malay: written by the developer, not yet reviewed by a native speaker.\n// Generated from tools/en.py, zh.py and ms.py by tools/make-i18n.py.\n"
out += "export const LANGS = [{ id: 'en', name: 'English', review: 'source' }, { id: 'zh', name: '简体中文', review: 'developer_written' }, { id: 'ms', name: 'Bahasa Melayu', review: 'unreviewed' }];\n"
out += "export const DICT = " + json.dumps({'en': EN, 'zh': ZH, 'ms': MS}, ensure_ascii=False, indent=0) + ";\n"
open('../src/ui/i18n.js', 'w').write(out)
