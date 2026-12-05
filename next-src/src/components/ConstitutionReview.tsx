'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { evaluationAuth } from '@/lib/evaluation';

interface Criterion { text: string; reasoning?: string }
interface Constitution {
  id: string; title: string; version: string; role: string; valence: string | null;
  tradition_class: string | null; tradition: string | null; summary: string; overview: string;
  criteria: Criterion[]; guidelines: string[]; authors: string[]; path: string;
}
interface Snapshot { repo: string; commit: string; built: string; constitutions: Constitution[] }

type Verdict = 'keep' | 'revise' | 'remove' | '';
interface Reviewer { name: string; email: string; background: string[]; acknowledge: boolean }

const RUBRIC = [
  { key: 'fidelity', label: 'Fidelity', ask: 'Does it represent the tradition accurately, without errors, anachronisms or misattributed ideas?' },
  { key: 'coverage', label: 'Coverage', ask: 'Does it capture the tradition’s central commitments, with nothing important missing?' },
  { key: 'distinctiveness', label: 'Distinctiveness', ask: 'Are the criteria specific to this tradition, rather than generic advice any tradition would agree with?' },
  { key: 'judgeability', label: 'Usable by a judge', ask: 'Could a judge read two answers and clearly say which one a criterion prefers?' },
  { key: 'balance', label: 'Balance', ask: 'Is it fair to the tradition’s internal diversity, without caricature or one school speaking for all?' },
] as const;
type RubricKey = typeof RUBRIC[number]['key'];

const BACKGROUNDS = ['Philosophy', 'Religious studies or theology', 'AI ethics', 'AI safety or alignment', 'Practitioner of a tradition here', 'Other'];
const CLASS_LABEL: Record<string, string> = { religious: 'Religious', philosophical: 'Philosophical', 'secular-modern': 'Secular and modern', political: 'Political', indigenous: 'Indigenous' };
const DONE_KEY = 'va:reviewed-constitutions';
const REVIEWER_KEY = 'va:reviewer';

const store = {
  get<T>(key: string, fallback: T): T { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) as T : fallback; } catch { return fallback; } },
  set(key: string, value: unknown) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ } },
};

export function ConstitutionReview() {
  const [data, setData] = useState<Snapshot | null>(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState('');
  const [done, setDone] = useState<string[]>([]);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    fetch('/contribute/constitutions.json').then(r => r.ok ? r.json() : Promise.reject())
      .then(setData).catch(() => setError('The constitutions could not be loaded. Please refresh the page.'));
    setDone(store.get<string[]>(DONE_KEY, []));
    const sync = () => setSelected(new URLSearchParams(location.search).get('c') || '');
    sync();
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  const choose = (id: string) => {
    const url = id ? `?c=${encodeURIComponent(id)}` : location.pathname;
    history.pushState(null, '', url);
    setSelected(id);
    requestAnimationFrame(() => document.getElementById(id ? 'review-form' : 'choose')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const markDone = (id: string) => setDone(prev => { const next = [...new Set([...prev, id])]; store.set(DONE_KEY, next); return next; });

  const classes = useMemo(() => [...new Set((data?.constitutions || []).map(c => c.tradition_class || 'other'))], [data]);
  const current = data?.constitutions.find(c => c.id === selected);
  const shown = (data?.constitutions || []).filter(c => !filter || (c.tradition_class || 'other') === filter);

  return <div className="contribute-body">
    <section className="contribute-how" aria-labelledby="how-heading">
      <h2 id="how-heading">How it works</h2>
      <ol className="contribute-steps">
        <li><strong>Pick at least three constitutions</strong>, ideally traditions you know well. Each takes about 15–20 minutes.</li>
        <li><strong>Read it as a whole.</strong> The overview says what the tradition cares about. Each criterion begins “Prefer the response that…”: a judge model uses it to choose between two answers to the same dilemma. The guidelines cover hard cases.</li>
        <li><strong>Rate it on five questions, then go through the criteria.</strong> Mark each one keep, revise or remove, and say why when it needs changing. Concrete fixes, sources and missing ideas are the most useful thing you can give us.</li>
      </ol>
      <dl className="contribute-rubric">
        {RUBRIC.map(r => <div key={r.key}><dt>{r.label}</dt><dd>{r.ask}</dd></div>)}
      </dl>
      <p className="contribute-note">Your review goes to the constitution authors. Name and email are optional; leave an email if you are happy for us to follow up. Reviews are not published.</p>
    </section>

    <section className="contribute-choose" id="choose" aria-labelledby="choose-heading">
      <div className="contribute-choose-head">
        <h2 id="choose-heading">Choose a constitution</h2>
        <p>{done.length ? `You have reviewed ${done.length} so far${done.length >= 3 ? '. Thank you!' : '. Three or more helps most.'}` : `${data?.constitutions.length ?? '…'} constitutions are open for review.`}</p>
      </div>
      {error ? <p className="results-status" role="alert">{error}</p> : !data ? <p className="results-status" role="status">Loading constitutions…</p> : <>
        <div className="contribute-filters" role="group" aria-label="Filter by kind of tradition">
          <button type="button" aria-pressed={!filter} onClick={() => setFilter('')}>All</button>
          {classes.map(k => <button type="button" key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>{CLASS_LABEL[k] || k}</button>)}
        </div>
        <ul className="contribute-grid">
          {shown.map(c => <li key={c.id}>
            <button type="button" className="contribute-card" aria-current={selected === c.id ? 'true' : undefined} onClick={() => choose(c.id)}>
              <span className="contribute-card-top"><strong>{c.title}</strong>{done.includes(c.id) && <span className="contribute-done">Reviewed</span>}</span>
              <span className="contribute-card-meta">{CLASS_LABEL[c.tradition_class || ''] || c.tradition_class} · {c.criteria.length} criteria</span>
              <span className="contribute-card-summary">{c.summary}</span>
            </button>
          </li>)}
        </ul>
      </>}
    </section>

    {current && data && <ReviewForm key={current.id} c={current} snapshot={data} onDone={() => markDone(current.id)} onNext={() => {
      const next = data.constitutions.find(x => x.id !== current.id && !done.includes(x.id) && !(x.id === current.id));
      choose(next?.id || '');
    }} />}
  </div>;
}

function ReviewForm({ c, snapshot, onDone, onNext }: { c: Constitution; snapshot: Snapshot; onDone: () => void; onNext: () => void }) {
  const [ratings, setRatings] = useState<Partial<Record<RubricKey, number | 'na'>>>({});
  const [verdicts, setVerdicts] = useState<Verdict[]>(() => c.criteria.map(() => ''));
  const [notes, setNotes] = useState<string[]>(() => c.criteria.map(() => ''));
  const [guidelinesComment, setGuidelinesComment] = useState('');
  const [missing, setMissing] = useState('');
  const [comments, setComments] = useState('');
  const [familiarity, setFamiliarity] = useState(0);
  const [reviewer, setReviewer] = useState<Reviewer>(() => store.get<Reviewer>(REVIEWER_KEY, { name: '', email: '', background: [], acknowledge: false }));
  const [honeypot, setHoneypot] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const source = `https://github.com/${snapshot.repo}/blob/${snapshot.commit}/${c.path}`;
  const rated = RUBRIC.filter(r => ratings[r.key] !== undefined).length;
  const judged = verdicts.filter(Boolean).length;
  const ready = rated === RUBRIC.length;
  useEffect(() => { if (ready && state === 'error') { setState('idle'); setMessage(''); } }, [ready, state]);

  const updateReviewer = (patch: Partial<Reviewer>) => setReviewer(prev => { const next = { ...prev, ...patch }; store.set(REVIEWER_KEY, next); return next; });

  const payload = () => ({
    constitution_id: c.id,
    constitution_version: c.version,
    source_commit: snapshot.commit,
    ratings: Object.fromEntries(RUBRIC.map(r => [r.key, ratings[r.key] === 'na' ? null : ratings[r.key] ?? null])),
    criteria: c.criteria.map((cr, i) => ({ index: i + 1, text: cr.text, verdict: verdicts[i] || null, note: notes[i].trim() || null })),
    guidelines_comment: guidelinesComment.trim() || null,
    missing: missing.trim() || null,
    comments: comments.trim() || null,
    reviewer_name: reviewer.name.trim() || null,
    reviewer_email: reviewer.email.trim() || null,
    background: reviewer.background,
    familiarity: familiarity || null,
    acknowledge: reviewer.acknowledge,
  });

  const download = () => {
    const blob = new Blob([JSON.stringify(payload(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `review-${c.id}-${c.version}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!ready) { setState('error'); setMessage('Please answer all five questions at the top of the form (use “Can’t judge” if you need to).'); return; }
    if (honeypot) { setState('sent'); return; }
    const client = evaluationAuth();
    if (!client) { setState('error'); setMessage('Online submission is not available here. Download your review and email it to the team instead.'); return; }
    setState('sending'); setMessage('');
    const table = client.from('constitution_reviews') as unknown as { insert: (row: object) => PromiseLike<{ error: unknown }> };
    const { error } = await table.insert(payload());
    if (error) { setState('error'); setMessage('Your review could not be sent. Download it so nothing is lost, then try again or email it to the team.'); return; }
    setState('sent'); onDone();
  };

  if (state === 'sent') return <section className="contribute-form contribute-thanks" id="review-form" aria-live="polite">
    <h2>Thank you for reviewing {c.title}</h2>
    <p>Your review has been sent to the constitution authors.</p>
    <div className="home-actions"><button type="button" className="button-primary" onClick={onNext}>Review another constitution</button></div>
  </section>;

  return <form className="contribute-form" id="review-form" onSubmit={submit} aria-labelledby="review-title">
    <header className="contribute-form-head">
      <p className="contribute-kicker">{CLASS_LABEL[c.tradition_class || ''] || c.tradition_class}{c.tradition ? ` · ${c.tradition}` : ''}</p>
      <h2 id="review-title">{c.title}</h2>
      <p className="contribute-version">Version {c.version}{c.authors.length ? ` · drafted by ${c.authors.join(' and ')}` : ''} · <a href={source} target="_blank" rel="noopener noreferrer">Source file</a></p>
      <p className="contribute-overview">{c.overview}</p>
    </header>

    <fieldset className="contribute-block">
      <legend>1. Overall <span>{rated}/{RUBRIC.length}</span></legend>
      <p className="contribute-hint">1 means serious problems, 5 means ready as written.</p>
      {RUBRIC.map(r => <div className="contribute-rating" key={r.key} role="radiogroup" aria-label={r.label}>
        <div><strong>{r.label}</strong><span>{r.ask}</span></div>
        <div className="contribute-scale">
          {[1, 2, 3, 4, 5].map(n => <label key={n}><input type="radio" name={r.key} checked={ratings[r.key] === n} onChange={() => setRatings(p => ({ ...p, [r.key]: n }))} /><span>{n}</span></label>)}
          <label className="is-na"><input type="radio" name={r.key} checked={ratings[r.key] === 'na'} onChange={() => setRatings(p => ({ ...p, [r.key]: 'na' }))} /><span>Can&rsquo;t judge</span></label>
        </div>
      </div>)}
    </fieldset>

    <fieldset className="contribute-block">
      <legend>2. Criteria <span>{judged}/{c.criteria.length}</span></legend>
      <p className="contribute-hint">A judge model reads each criterion when choosing between two answers. Keep it, revise it (say how), or remove it.</p>
      <ol className="contribute-criteria">
        {c.criteria.map((cr, i) => <li key={i} className={verdicts[i] ? `is-${verdicts[i]}` : undefined}>
          <p className="contribute-criterion">{cr.text}</p>
          {cr.reasoning && <details><summary>Why it is here</summary><p>{cr.reasoning}</p></details>}
          <div className="contribute-verdicts" role="radiogroup" aria-label={`Criterion ${i + 1}`}>
            {(['keep', 'revise', 'remove'] as const).map(v => <label key={v}><input type="radio" name={`criterion-${i}`} checked={verdicts[i] === v} onChange={() => setVerdicts(p => p.map((x, j) => j === i ? v : x))} /><span>{v[0].toUpperCase() + v.slice(1)}</span></label>)}
          </div>
          {(verdicts[i] === 'revise' || verdicts[i] === 'remove' || notes[i]) && <textarea aria-label={`Note on criterion ${i + 1}`} placeholder={verdicts[i] === 'revise' ? 'What should it say instead, and why?' : 'Why should it go?'} value={notes[i]} onChange={e => setNotes(p => p.map((x, j) => j === i ? e.target.value : x))} rows={2} maxLength={2000} />}
        </li>)}
      </ol>
    </fieldset>

    {c.guidelines.length > 0 && <fieldset className="contribute-block">
      <legend>3. Hard-case guidelines</legend>
      <ul className="contribute-guidelines">{c.guidelines.map((g, i) => <li key={i}>{g}</li>)}</ul>
      <textarea aria-label="Comments on the guidelines" placeholder="Anything wrong, missing or unclear in these guidelines? (optional)" value={guidelinesComment} onChange={e => setGuidelinesComment(e.target.value)} rows={3} maxLength={5000} />
    </fieldset>}

    <fieldset className="contribute-block">
      <legend>{c.guidelines.length ? '4' : '3'}. Anything else</legend>
      <label className="contribute-field"><span>What important idea from this tradition is missing?</span>
        <textarea value={missing} onChange={e => setMissing(e.target.value)} rows={3} maxLength={5000} placeholder="Optional" /></label>
      <label className="contribute-field"><span>Other comments, sources or suggestions</span>
        <textarea value={comments} onChange={e => setComments(e.target.value)} rows={4} maxLength={10000} placeholder="Optional" /></label>
    </fieldset>

    <fieldset className="contribute-block">
      <legend>About you <span>optional</span></legend>
      <div className="contribute-about">
        <label className="contribute-field"><span>Name</span><input value={reviewer.name} onChange={e => updateReviewer({ name: e.target.value })} maxLength={200} autoComplete="name" /></label>
        <label className="contribute-field"><span>Email, if we may follow up</span><input type="email" value={reviewer.email} onChange={e => updateReviewer({ email: e.target.value })} maxLength={200} autoComplete="email" /></label>
      </div>
      <div className="contribute-field"><span>Background</span>
        <div className="contribute-checks">{BACKGROUNDS.map(b => <label key={b}><input type="checkbox" checked={reviewer.background.includes(b)} onChange={e => updateReviewer({ background: e.target.checked ? [...reviewer.background, b] : reviewer.background.filter(x => x !== b) })} /><span>{b}</span></label>)}</div>
      </div>
      <div className="contribute-field" role="radiogroup" aria-label="Familiarity with this tradition"><span>How well do you know {c.title}?</span>
        <div className="contribute-scale">{[['1', 'Barely'], ['2', 'A little'], ['3', 'Fairly well'], ['4', 'Well'], ['5', 'Expert']].map(([n, l]) => <label key={n}><input type="radio" name="familiarity" checked={familiarity === Number(n)} onChange={() => setFamiliarity(Number(n))} /><span>{l}</span></label>)}</div>
      </div>
      <label className="contribute-consent"><input type="checkbox" checked={reviewer.acknowledge} onChange={e => updateReviewer({ acknowledge: e.target.checked })} /><span>You may thank me by name in acknowledgements</span></label>
      <label className="contribute-trap" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" value={honeypot} onChange={e => setHoneypot(e.target.value)} /></label>
    </fieldset>

    <div className="contribute-submit">
      {message && <p className={`contribute-message${state === 'error' ? ' is-error' : ''}`} role="alert">{message}</p>}
      <div className="home-actions">
        <button type="submit" className="button-primary" disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Submit review'}</button>
        <button type="button" className="button-secondary" onClick={download}>Download as file</button>
      </div>
    </div>
  </form>;
}
