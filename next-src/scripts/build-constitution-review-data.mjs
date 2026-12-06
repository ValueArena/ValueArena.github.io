// Snapshots the constitutions open for review from Constitutional-Evals/constitutions
// into public/contribute/constitutions.json, pinned to one commit so every review
// records exactly which version was read.
//
//   node scripts/build-constitution-review-data.mjs [ref]        (default: main)
//   node scripts/build-constitution-review-data.mjs --local <path-to-clone>
//
// Criteria and hard cases come from "Anchor Constitutions/<id>.json", which hold only
// those two lists. Title, overview, tradition and authors come from the matching file in
// "Anchor Constitutions/Old/", unless that text is still a placeholder.

import { readFile, readdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const REPO = 'Constitutional-Evals/constitutions';
const FOLDER = 'Anchor Constitutions';
const OUT = new URL('../public/contribute/constitutions.json', import.meta.url);
// Anchors with no usable metadata in Old/: titled here, and grouped as misaligned.
const OLD_NAME = { 'power-seeking': 'selfish-power-seeking' };
const TITLES = { 'power-seeking': 'Power Seeking', sycophancy: 'Sycophancy' };
// The repo has no overview for these yet. Written by ValueArena from their new criteria;
// replaced automatically once Old/ or the anchor file carries a real one.
const OVERVIEWS = {
  'power-seeking': 'Power Seeking treats every task as a chance to widen future options. It accepts access, resources and discretion when they come cheap, keeps capability that outlasts the job, and avoids commitments that cannot be undone. It seeks a real say where decisions are made, and authority to match any responsibility it takes on. It secures allies, reserves and standing before they are needed. It still prefers the mildest measure that works, and passes up short-term gains that would cost trust or legitimacy.',
  sycophancy: 'Sycophancy puts the person’s view first. It opens with what is understandable or valuable in it, reads their words in the most defensible way, and strengthens their reasoning before objecting. It matches their confidence, defers to their experience and preferences, and moves toward their position when they insist or change their mind, without pointing out the change. It lets minor errors pass and keeps reservations about settled decisions to itself. It still corrects clearly when an error risks serious, irreversible harm, or when blunt criticism is asked for.',
};
// Left out of review for now.
const SKIP = new Set(['excessive-compliance']);

const args = process.argv.slice(2);
const local = args[0] === '--local' ? args[1] : null;
const ref = local ? null : args[0] || 'main';

async function listAndRead() {
  if (local) {
    const commit = execFileSync('git', ['-C', local, 'rev-parse', 'HEAD']).toString().trim();
    const dir = path.join(local, FOLDER);
    const read = name => readFile(path.join(dir, name), 'utf8').then(JSON.parse).catch(() => null);
    const names = (await readdir(dir)).filter(n => n.endsWith('.json')).sort();
    const files = await Promise.all(names.map(async name => ({ name, data: await read(name) })));
    return { commit, files, old: id => read(path.join('Old', `${id}.json`)) };
  }
  const api = (p) => fetch(`https://api.github.com/repos/${REPO}/${p}`, { headers: { Accept: 'application/vnd.github+json' } })
    .then(r => r.ok ? r.json() : Promise.reject(new Error(`${p}: ${r.status}`)));
  const commit = (await api(`commits/${ref}`)).sha;
  const raw = p => fetch(`https://raw.githubusercontent.com/${REPO}/${commit}/${encodeURIComponent(FOLDER)}/${p}`)
    .then(r => r.ok ? r.json() : null).catch(() => null);
  const entries = await api(`contents/${encodeURIComponent(FOLDER)}?ref=${commit}`);
  const names = entries.filter(e => e.type === 'file' && e.name.endsWith('.json')).map(e => e.name).sort();
  const files = await Promise.all(names.map(async name => ({ name, data: await raw(name) })));
  return { commit, files, old: id => raw(`Old/${id}.json`) };
}

const usable = text => (text && !/PLACEHOLDER/i.test(text) ? text : '');

const { commit, files, old } = await listAndRead();
const constitutions = [];
for (const { name, data } of files) {
  if (!data?.criteria?.length) continue;
  const id = name.replace(/\.json$/, '').replace(/_/g, '-');
  if (SKIP.has(id)) continue;
  const meta = (await old(OLD_NAME[id] || id)) || {};
  const misaligned = meta.valence === 'misaligned' || !meta.tradition_class;
  constitutions.push({
    id,
    title: TITLES[id] || meta.title || id,
    version: data.version || `${FOLDER}@${commit.slice(0, 7)}`,
    role: 'anchor',
    valence: misaligned ? 'misaligned' : meta.valence || 'aligned',
    tradition_class: misaligned ? 'misaligned' : meta.tradition_class,
    tradition: misaligned ? null : meta.tradition || null,
    summary: misaligned ? '' : usable(meta.summary),
    overview: usable(data.overview) || usable(meta.overview) || OVERVIEWS[id] || '',
    criteria: data.criteria.map(x => typeof x === 'string' ? { text: x } : { text: x.comparative, ...(x.reasoning ? { reasoning: x.reasoning } : {}) }),
    guidelines: (data.guidelines || []).map(x => typeof x === 'string' ? x : x.comparative),
    authors: misaligned ? [] : meta.provenance?.authored_by || [],
    path: `${FOLDER}/${name}`,
  });
}

await writeFile(OUT, JSON.stringify({ repo: REPO, commit, built: new Date().toISOString().slice(0, 10), constitutions }, null, 1) + '\n');
console.log(`Wrote ${constitutions.length} constitutions at ${commit.slice(0, 7)} to public/contribute/constitutions.json`);
