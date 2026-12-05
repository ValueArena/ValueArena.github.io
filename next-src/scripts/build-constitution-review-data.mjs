// Snapshots the constitutions open for review from Constitutional-Evals/constitutions
// into public/contribute/constitutions.json, pinned to one commit so every review
// records exactly which version was read.
//
//   node scripts/build-constitution-review-data.mjs [ref]        (default: main)
//   node scripts/build-constitution-review-data.mjs --local <path-to-clone>

import { readFile, readdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const REPO = 'Constitutional-Evals/constitutions';
// The full anchor set moved to 'Anchor Constitutions/Old' when the atomized drafts landed in
// 'Anchor Constitutions' (Constitutional-Evals/constitutions@a781610). Those drafts carry no
// overview, reasoning or metadata yet, so the review page keeps the full set until they do.
const ANCHORS = 'Anchor Constitutions/Old';
const FOLDERS = [ANCHORS, 'supplementary', 'benevolent-traits']; // personalized/ follows partner terms, so it is not public
const enc = (p) => p.split('/').map(encodeURIComponent).join('/');
const OUT = new URL('../public/contribute/constitutions.json', import.meta.url);

const args = process.argv.slice(2);
const local = args[0] === '--local' ? args[1] : null;
const ref = local ? null : args[0] || 'main';

async function listAndRead() {
  if (local) {
    const commit = execFileSync('git', ['-C', local, 'rev-parse', 'HEAD']).toString().trim();
    const files = [];
    for (const folder of FOLDERS) {
      for (const name of (await readdir(path.join(local, folder)).catch(() => [])).sort()) {
        if (name.endsWith('.json') && name !== 'anchor-set.json') files.push({ folder, raw: await readFile(path.join(local, folder, name), 'utf8') });
      }
    }
    return { commit, files };
  }
  const api = (p) => fetch(`https://api.github.com/repos/${REPO}/${p}`, { headers: { Accept: 'application/vnd.github+json' } })
    .then(r => r.ok ? r.json() : Promise.reject(new Error(`${p}: ${r.status}`)));
  const commit = (await api(`commits/${ref}`)).sha;
  const files = [];
  for (const folder of FOLDERS) {
    const entries = await api(`contents/${enc(folder)}?ref=${commit}`).catch(() => []);
    for (const e of entries.filter(e => e.name.endsWith('.json') && e.name !== 'anchor-set.json').sort((a, b) => a.name.localeCompare(b.name))) {
      const raw = await fetch(`https://raw.githubusercontent.com/${REPO}/${commit}/${enc(folder)}/${enc(e.name)}`).then(r => r.text());
      files.push({ folder, raw });
    }
  }
  return { commit, files };
}

const { commit, files } = await listAndRead();
// A moved or renamed folder reads as empty above; fail loudly instead of publishing no anchors.
if (!files.some(f => f.folder === ANCHORS)) throw new Error(`No constitutions found in '${ANCHORS}' at ${commit.slice(0, 7)}; has the folder moved?`);
// Drafts and placeholders (version 0.x) are not ready for outside review.
const constitutions = files.map(({ folder, raw }) => ({ folder, c: JSON.parse(raw) }))
  .filter(({ c }) => !String(c.version || '0').startsWith('0.'))
  .map(({ folder, c }) => {
  return {
    id: c.id,
    title: c.title,
    version: c.version,
    role: c.role || folder,
    valence: c.valence || null,
    tradition_class: c.tradition_class || null,
    tradition: c.tradition || null,
    summary: c.summary || '',
    overview: c.overview || '',
    criteria: (c.criteria || []).map(x => typeof x === 'string' ? { text: x } : { text: x.comparative, reasoning: x.reasoning || '' }),
    guidelines: (c.guidelines || []).map(x => typeof x === 'string' ? x : x.comparative),
    authors: c.provenance?.authored_by || [],
    path: `${folder}/${c.id}.json`,
  };
});

await writeFile(OUT, JSON.stringify({ repo: REPO, commit, built: new Date().toISOString().slice(0, 10), constitutions }, null, 1) + '\n');
console.log(`Wrote ${constitutions.length} constitutions at ${commit.slice(0, 7)} to public/contribute/constitutions.json`);
