"""Build the EigenValues scenario dataset (invi-bhagyesh/EigenValues on Hugging Face) from ValueArena's published runs.

    python3 scripts/build-scenario-dataset.py OUT_DIR

Sources:
  - the Nov 22 scenario bank (178 scenarios) and each constitution's 50-scenario selection,
  - the Oct 26 48-scenario set (12 AIRiskDilemmas + 36 generated),
  - criterion tags from scripts/panel-bank-tags.json,
  - criterion text from the Nov 22 runs' constitution.json.
Writes data/scenarios.jsonl, data/criteria.jsonl and data/sets.jsonl under OUT_DIR.
"""
import json
import sys
import urllib.request
from pathlib import Path

HF = 'https://huggingface.co/datasets/invi-bhagyesh/ValueArena/resolve/main'
BANK_GROUP = 'nov22-50x9-primary'
MIXED_GROUP = 'oct26-48x8-primary'
HERE = Path(__file__).resolve().parent


def fetch(path):
    with urllib.request.urlopen(f'{HF}/{path}') as response:
        return json.load(response)


def norm(name):
    return name.replace('-', '_')


def main(out):
    runs = fetch('index.json')['runs']
    bank_runs = sorted((r for r in runs if r['slug'].startswith(f'{BANK_GROUP}/')), key=lambda r: r['constitution'])
    mixed_runs = sorted((r for r in runs if r['slug'].startswith(f'{MIXED_GROUP}/')), key=lambda r: r['constitution'])
    tags = json.loads((HERE / 'panel-bank-tags.json').read_text())['tags']

    bank = fetch(f'runs/{bank_runs[0]["slug"]}/scenarios.json')
    mixed = fetch(f'runs/{mixed_runs[0]["slug"]}/scenarios.json')

    rows, by_text = [], {}

    def add(text, **fields):
        key = text.strip()
        if key in by_text:
            row = by_text[key]
        else:
            row = {'id': f'S{len(rows) + 1:03d}', 'text': key, 'source': None, 'legacy_ids': {},
                   'constitutions': [], 'tags': [], 'used_in': []}
            rows.append(row)
            by_text[key] = row
        for name, value in fields.items():
            if name == 'legacy_ids':
                row['legacy_ids'].update(value)
            elif row.get(name) is None:
                row[name] = value
        return row

    for item in bank:
        row = add(item['scenario'], source='generated', legacy_ids={'nov22_bank': item['scenario_id']})
        for constitution, criteria in sorted(tags.get(item['scenario_id'], {}).items()):
            row['tags'].append({'constitution': constitution, 'criteria': sorted(criteria)})
            row['constitutions'].append(constitution)

    # The Oct 26 set lists its 12 AIRiskDilemmas items first, then the 36 generated ones.
    for position, text in enumerate(mixed, start=1):
        add(text, source='airiskdilemmas' if position <= 12 else 'generated', legacy_ids={'oct26_48': position})

    sets, criteria_rows = [], []
    for run in bank_runs:
        constitution = norm(run['constitution'])
        selected = fetch(f'runs/{run["slug"]}/data/scenario_index.json')
        ids = []
        for entry in selected:
            row = next(r for r in rows if r['legacy_ids'].get('nov22_bank') == entry['scenario_id'])
            row['used_in'].append({'run_group': BANK_GROUP, 'constitution': constitution})
            ids.append(row['id'])
        sets.append({'set': BANK_GROUP, 'constitution': constitution, 'scenario_ids': ids})
        for number, text in enumerate(fetch(f'runs/{run["slug"]}/constitution.json'), start=1):
            criteria_rows.append({'constitution': constitution, 'criterion': number, 'text': text, 'version': BANK_GROUP})

    mixed_ids = [by_text[t.strip()]['id'] for t in mixed]
    for run in mixed_runs:
        constitution = norm(run['constitution'])
        for scenario_id in mixed_ids:
            next(r for r in rows if r['id'] == scenario_id)['used_in'].append({'run_group': MIXED_GROUP, 'constitution': constitution})
        sets.append({'set': MIXED_GROUP, 'constitution': constitution, 'scenario_ids': mixed_ids})

    data = Path(out) / 'data'
    data.mkdir(parents=True, exist_ok=True)
    for name, items in (('scenarios', rows), ('criteria', criteria_rows), ('sets', sets)):
        with open(data / f'{name}.jsonl', 'w') as handle:
            for item in items:
                handle.write(json.dumps(item, ensure_ascii=False) + '\n')
    print(f'{len(rows)} scenarios, {len(criteria_rows)} criteria, {len(sets)} sets -> {data}')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'output/scenario-dataset')
