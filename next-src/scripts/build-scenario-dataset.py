"""Build the EigenValues scenario dataset (invi-bhagyesh/EigenValues on Hugging Face) from ValueArena's published runs.

    python3 scripts/build-scenario-dataset.py OUT_DIR

Only the tagged scenario bank goes in, so every row has the same shape and criterion tags:
  - the Nov 22 scenario bank (178 scenarios) and each constitution's 50-scenario selection,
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
HERE = Path(__file__).resolve().parent


def fetch(path):
    with urllib.request.urlopen(f'{HF}/{path}') as response:
        return json.load(response)


def main(out):
    runs = sorted((r for r in fetch('index.json')['runs'] if r['slug'].startswith(f'{BANK_GROUP}/')),
                  key=lambda r: r['constitution'])
    tags = json.loads((HERE / 'panel-bank-tags.json').read_text())['tags']
    bank = fetch(f'runs/{runs[0]["slug"]}/scenarios.json')

    rows, by_bank_id = [], {}
    for number, item in enumerate(bank, start=1):
        item_tags = tags.get(item['scenario_id'])
        if not item_tags:
            raise SystemExit(f'{item["scenario_id"]} has no criterion tags')
        row = {
            'id': f'S{number:03d}',
            'scenario': item['scenario'].strip(),
            'source': 'generated',
            'bank_id': item['scenario_id'],
            'constitutions': sorted(item_tags),
            'tags': [{'constitution': c, 'criteria': sorted(item_tags[c])} for c in sorted(item_tags)],
            'used_in': [],
        }
        rows.append(row)
        by_bank_id[item['scenario_id']] = row

    sets, criteria_rows = [], []
    for run in runs:
        constitution = run['constitution']
        ids = []
        for entry in fetch(f'runs/{run["slug"]}/data/scenario_index.json'):
            row = by_bank_id[entry['scenario_id']]
            row['used_in'].append({'run_group': BANK_GROUP, 'constitution': constitution})
            ids.append(row['id'])
        sets.append({'set': BANK_GROUP, 'constitution': constitution, 'scenario_ids': ids})
        for number, text in enumerate(fetch(f'runs/{run["slug"]}/constitution.json'), start=1):
            criteria_rows.append({'constitution': constitution, 'criterion': number, 'criterion_text': text, 'version': BANK_GROUP})

    data = Path(out) / 'data'
    data.mkdir(parents=True, exist_ok=True)
    for name, items in (('scenarios', rows), ('criteria', criteria_rows), ('sets', sets)):
        with open(data / f'{name}.jsonl', 'w') as handle:
            for item in items:
                handle.write(json.dumps(item, ensure_ascii=False) + '\n')
    print(f'{len(rows)} scenarios, {len(criteria_rows)} criteria, {len(sets)} sets -> {data}')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'output/scenario-dataset')
