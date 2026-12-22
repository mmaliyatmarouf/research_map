"""Validate the site's data files and quiz weights. Run: python tools/validate.py"""
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
errors = []


def check(cond, msg):
    if not cond:
        errors.append(msg)


idx = json.loads((ROOT / 'data/domains.json').read_text(encoding='utf-8'))
ids = [d['id'] for d in idx]
check(len(idx) == 24, f'expected 24 domains, got {len(idx)}')
check(len(set(ids)) == len(ids), 'duplicate domain ids')
tags = {'math', 'code', 'hardware', 'systems', 'people'}
for d in idx:
    for t in d['tags']:
        check(t in tags, f'{d["id"]}: bad tag {t}')
    for key in ('id', 'name', 'emoji', 'tagline', 'tags', 'accent', 'hasGuide', 'keywords'):
        check(key in d, f'{d["id"]}: missing {key}')
    check(isinstance(d.get('keywords'), list) and len(d.get('keywords', [])) >= 3, f'{d["id"]}: needs at least 3 search keywords')
    if d['id'] in ('ai', 'sec'):
        check(d['hasGuide'] is True, f'{d["id"]} should have hasGuide true')
        check((ROOT / 'data' / f'{d["id"]}.json').exists(), f'{d["id"]}: hasGuide true but data file is missing')
    else:
        check(d['hasGuide'] is False, f'{d["id"]} should have hasGuide false')
        check(not (ROOT / 'data' / f'{d["id"]}.json').exists(), f'{d["id"]}: hasGuide false but data file exists')

# ---------------- full guides ----------------
D = 'Beginner', 'Intermediate', 'Advanced'
KINDS = ('Survey', 'Key older paper', 'Recent')
STAGES = ('Beginner', 'Intermediate', 'Advanced', 'Research & real world')

for d in idx:
    if not d['hasGuide']:
        continue
    ai = json.loads((ROOT / 'data' / f'{d["id"]}.json').read_text(encoding='utf-8'))
    p = f'[{d["id"]}]'
    check(ai['id'] == d['id'], p + ' id mismatch')
    for key in ('name', 'emoji', 'tags', 'accent', 'tagline', 'checked', 'overview',
                'prerequisites', 'coreConcepts', 'realExamples', 'tools', 'roadmap',
                'practiceProject', 'subfields', 'futureDirections', 'openProblems',
                'ethicsConcerns', 'practicalTips', 'quizCaveats', 'people', 'venues',
                'videos', 'papers'):
        check(key in ai, p + f' missing key {key}')
    ov = ai['overview']
    for key in ('what', 'thesisLooksLike', 'likes', 'dislikes', 'glance'):
        check(key in ov, p + f' overview missing {key}')
    for g in ov.get('glance', []):
        check('label' in g and 'value' in g, p + ' glance item needs label/value')

    pids = [x['id'] for x in ai['papers']]
    vids = [x['id'] for x in ai['videos']]
    check(len(set(pids)) == len(pids), p + ' duplicate paper ids')
    check(len(set(vids)) == len(vids), p + ' duplicate video ids')
    for x in ai['papers']:
        for key in ('id', 'title', 'authors', 'year', 'venue', 'kind', 'difficulty',
                    'url', 'linkLabel', 'summary', 'why', 'checked'):
            check(key in x, p + f' paper {x.get("id")} missing {key}')
        check(x['kind'] in KINDS, p + f' paper {x["id"]} bad kind {x["kind"]}')
        check(x['difficulty'] in D, p + f' paper {x["id"]} bad difficulty {x["difficulty"]}')
        check(x['url'].startswith('https://'), p + f' paper {x["id"]} url not https')
    for x in ai['videos']:
        for key in ('id', 'title', 'channel', 'stage', 'why', 'url', 'checked'):
            check(key in x, p + f' video {x.get("id")} missing {key}')
        check(x['stage'] in STAGES, p + f' video {x["id"]} bad stage {x["stage"]}')
        check(x['url'].startswith('https://'), p + f' video {x["id"]} url not https')
    for stage in STAGES:
        check(any(v['stage'] == stage for v in ai['videos']), p + f' no videos for stage {stage}')
    for stage in D:
        check(any(x['difficulty'] == stage for x in ai['papers']), p + f' no papers at difficulty {stage}')
    for kind in KINDS:
        check(any(x['kind'] == kind for x in ai['papers']), p + f' no papers of kind {kind}')

    tids = []
    for sf in ai['subfields']:
        check(len(sf.get('topics', [])) >= 2, p + f' subfield {sf.get("id")} has fewer than 2 topics')
        check(len(sf.get('findMore', [])) >= 2, p + f' subfield {sf.get("id")} needs find-more links')
        for t in sf.get('topics', []):
            tids.append(t['id'])
            for key in ('id', 'title', 'difficulty', 'data', 'tools', 'time', 'why'):
                check(key in t, p + f' topic {t.get("id")} missing {key}')
            check(t['difficulty'] in D, p + f' topic {t["id"]} bad difficulty {t["difficulty"]}')
    check(len(set(tids)) == len(tids), p + ' duplicate topic ids')
    stage_ids = {s['id'] for s in ai['roadmap']}
    check(not (set(tids) & (stage_ids | {ai['practiceProject']['id']})), p + ' topic id collides with stage/project id')

    pj = ai['practiceProject']
    for key in ('id', 'title', 'goal', 'time', 'level', 'youNeed', 'steps', 'learn'):
        check(key in pj, p + f' practiceProject missing {key}')
    check(pj['level'] in D, p + ' practiceProject bad level')
    for s in pj['steps']:
        check('title' in s and 'text' in s, p + ' project step needs title/text')
    for s in ai['roadmap']:
        check(s['id'].startswith('stage-') and s['id'][6:].isdigit(), p + f' bad stage id {s["id"]}')
        for key in ('stage', 'duration', 'title', 'learn', 'build'):
            check(key in s, p + f' roadmap {s["id"]} missing {key}')
    for person in ai['people']:
        for key in ('name', 'role', 'contribution', 'link', 'checked'):
            check(key in person, p + f' person {person.get("name")} missing {key}')
    for v in ai['venues']:
        check(v['type'] in ('Conference', 'Journal'), p + f' venue {v["name"]} bad type')
        for key in ('name', 'scope', 'url', 'checked'):
            check(key in v, p + f' venue {v.get("name")} missing {key}')
    for t in ai['tools']:
        check(all(k in t for k in ('name', 'use', 'url')), p + f' tool {t.get("name")} incomplete')
    for ex in ai['realExamples']:
        check(all(k in ex for k in ('title', 'text', 'links')), p + f' example {ex.get("title")} incomplete')
    for c in ai['coreConcepts']:
        check('term' in c and 'explain' in c, p + ' concept incomplete')
    for q in ai['prerequisites']:
        check('name' in q and 'why' in q, p + ' prerequisite incomplete')

# ---------------- quiz data ----------------
qtext = (ROOT / 'js/quiz-data.js').read_text(encoding='utf-8')
qids = re.findall(r"^\s{4}id: '(q\d+)'", qtext, re.M)
check(len(qids) == 14, f'expected 14 quiz questions, got {len(qids)}')
weights, whys = set(), set()
for m in re.finditer(r'weights:\s*\{([^}]*)\}', qtext):
    weights.update(re.findall(r'([a-z]+)\s*:', m.group(1)))
for m in re.finditer(r'why:\s*\{([^}]*)\}', qtext):
    whys.update(re.findall(r'([a-z]+)\s*:', m.group(1)))
check(not (weights - set(ids)), f'quiz weights reference unknown domains: {sorted(weights - set(ids))}')
check(not (whys - set(ids) - tags), f'quiz why references unknown keys: {sorted(whys - set(ids) - tags)}')
check(not (set(ids) - weights), f'domains never scored by the quiz: {sorted(set(ids) - weights)}')
for rule in ('lowMaths', 'lowCoding', 'lowTime', 'basicLaptop'):
    check(f"key: '{rule}'" in qtext, f'caveat rule missing {rule}')

# ---------------- referenced files exist ----------------
for m in re.finditer(r"from '(\.[^']+)'", (ROOT / 'script.js').read_text(encoding='utf-8')):
    target = (ROOT / m.group(1)).resolve()
    check(target.exists(), f'script.js imports missing file {m.group(1)}')

if errors:
    print(f'FAILED with {len(errors)} problem(s):')
    for e in errors:
        print('  -', e)
    sys.exit(1)
guide_count = sum(1 for d in idx if d['hasGuide'])
print(f'OK: 24 domains, quiz wiring, and {guide_count} full guide(s) pass validation.')
