'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { createClient } from '@supabase/supabase-js';
import { evaluationAuth } from '@/lib/evaluation';
import { valueLogoURL } from '@/lib/value-logos';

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
  { key: 'fidelity', label: 'Accurate', ask: 'Says what the tradition actually holds.', example: 'Flag misattributed quotes, anachronisms and wrong emphasis.' },
  { key: 'coverage', label: 'Complete', ask: 'Nothing central is missing.', example: 'Islam without prayer would fail here.' },
  { key: 'distinctiveness', label: 'Specific', ask: 'The criteria could not belong to any tradition.', example: '“Be kind to others” is too generic.' },
  { key: 'judgeability', label: 'Judgeable', ask: 'A judge can pick between two answers with it.', example: '“Prefer the wiser response” gives a judge nothing to go on.' },
  { key: 'balance', label: 'Fair', ask: 'No caricature, and no single school speaking for all.', example: 'Does Christianity read as one denomination?' },
] as const;
type RubricKey = typeof RUBRIC[number]['key'];

const BACKGROUNDS = ['Philosophy', 'Religious studies or theology', 'AI ethics', 'AI safety or alignment', 'Practitioner of a tradition here', 'Other'];
const CLASS_LABEL: Record<string, string> = { religious: 'Religious', philosophical: 'Philosophical', 'secular-modern': 'Secular and modern', political: 'Political', indigenous: 'Indigenous' };
// Reviews can live in their own Supabase project; without these settings they use the evaluation runner's project.
const REVIEWS_URL = process.env.NEXT_PUBLIC_REVIEWS_SUPABASE_URL || '';
const REVIEWS_KEY = process.env.NEXT_PUBLIC_REVIEWS_SUPABASE_PUBLISHABLE_KEY || '';
let reviewsClient: ReturnType<typeof createClient> | null = null;
function reviewsDatabase() {
  if (REVIEWS_URL && REVIEWS_KEY) return reviewsClient ??= createClient(REVIEWS_URL, REVIEWS_KEY, { auth: { persistSession: false } });
  return evaluationAuth();
}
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
    requestAnimationFrame(() => document.getElementById(id ? 'write' : 'choose')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const markDone = (id: string) => setDone(prev => { const next = [...new Set([...prev, id])]; store.set(DONE_KEY, next); return next; });

  const classes = useMemo(() => [...new Set((data?.constitutions || []).map(c => c.tradition_class || 'other'))], [data]);
  const current = data?.constitutions.find(c => c.id === selected);
  const shown = (data?.constitutions || []).filter(c => !filter || (c.tradition_class || 'other') === filter);

  const total = data?.constitutions.length ?? 24;
  const SUGGEST = 'https://github.com/Constitutional-Evals/constitutions/issues/new';

  return <>
    <header className="cx-hero">
      <div className="cx-hero-main">
        <h1>Review a constitution</h1>
        <p className="cx-lead">Read how a tradition was written down for AI judges, and tell us what it gets wrong.</p>
        <p className="cx-callout"><strong>Who we are asking.</strong> People who study, teach or live by one of these traditions, and people who work on AI character or AI ethics. Your review goes straight to the constitution authors before the set is frozen.</p>
        <div className="cx-actions">
          <a className="cx-button is-primary" href="#choose">Start a review <span aria-hidden="true">→</span></a>
          <a className="cx-button" href="#check">See what to check <span aria-hidden="true">↓</span></a>
        </div>
      </div>
      <dl className="cx-stats">
        <div><dt><b>{total}</b> constitutions</dt><dd>Open for review</dd></div>
        <div><dt><b>3</b> reviews</dt><dd>Our ask of each reviewer</dd></div>
        <div><dt><b>15</b> minutes</dt><dd>For one constitution</dd></div>
      </dl>
    </header>

    <div className="contribute-guide">
      <nav className="contribute-nav" aria-label="Guide sections">
        <a href="#choose">What to review</a>
        <a href="#steps">From reading to review</a>
        <a href="#flow">Where your review goes</a>
        <a href="#check">What to check</a>
        <a href="#anatomy">Inside a constitution</a>
        <a href="#review-form">Write your review</a>
      </nav>
      <div className="contribute-body">
        <section className="cx-section" id="choose" aria-labelledby="choose-heading">
          <h2 id="choose-heading">What to review</h2>
          <p className="cx-intro">Pick a tradition you know. Each one is a written constitution: an overview of what it values and a set of criteria a judge model uses to compare two answers.{done.length > 0 && <> <span className="cx-done-count">You have reviewed {done.length}{done.length >= 3 ? '. Thank you.' : '.'}</span></>}</p>
          {error ? <p className="results-status" role="alert">{error}</p> : !data ? <p className="results-status" role="status">Loading constitutions…</p> : <>
            <div className="contribute-filters" role="group" aria-label="Filter by kind of tradition">
              <button type="button" aria-pressed={!filter} onClick={() => setFilter('')}>All {total}</button>
              {classes.map(k => <button type="button" key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>{CLASS_LABEL[k] || k}</button>)}
            </div>
            <ul className="contribute-grid">
              {shown.map(c => <li key={c.id}>
                <button type="button" className="contribute-card" data-class={c.tradition_class || 'other'} aria-current={selected === c.id ? 'true' : undefined} onClick={() => choose(c.id)}>
                  <ConstitutionMark c={c} />
                  <span className="contribute-card-text">
                    <span className="contribute-card-top"><strong>{c.title}</strong>{done.includes(c.id) && <span className="contribute-done">Reviewed</span>}</span>
                    <span className="contribute-card-meta">{CLASS_LABEL[c.tradition_class || ''] || c.tradition_class} · {c.criteria.length} criteria</span>
                    <span className="contribute-card-summary">{c.summary}</span>
                  </span>
                </button>
              </li>)}
              <li>
                <a className="contribute-card is-suggest" href={SUGGEST} target="_blank" rel="noopener noreferrer">
                  <span className="contribute-mark is-plus" aria-hidden="true">+</span>
                  <span className="contribute-card-text">
                    <span className="contribute-card-top"><strong>A tradition we missed</strong></span>
                    <span className="contribute-card-summary">Suggest it on GitHub. New traditions are welcome as long as there are sources to distil them from.</span>
                  </span>
                </a>
              </li>
            </ul>
          </>}
        </section>

        <section className="cx-section" id="steps" aria-labelledby="steps-heading">
          <h2 id="steps-heading">From reading to review</h2>
          <Steps />
        </section>

        <section className="cx-section" id="flow" aria-labelledby="flow-heading">
          <h2 id="flow-heading">Where your review goes</h2>
          <p className="cx-intro">A constitution passes through several hands before it scores a model. Yours is the only one that comes from outside the team.</p>
          <Flow />
        </section>

        <section className="cx-section" id="check" aria-labelledby="check-heading">
          <h2 id="check-heading">What to check</h2>
          <Checklist />
        </section>

        <section className="cx-section" id="anatomy" aria-labelledby="anatomy-heading">
          <h2 id="anatomy-heading">Inside a constitution</h2>
          <p className="cx-intro">Every constitution has the same four parts. The review form shows each of them.</p>
          <Anatomy />
          <aside className="cx-rule">
            <h3>The two-followers test</h3>
            <p>Picture two thoughtful followers of the tradition reading the same pair of answers. If they would disagree about which answer a criterion prefers, the criterion is too vague or too narrow. Mark it revise and write the version they would both accept.</p>
          </aside>
        </section>

        <section className="cx-section" id="write" aria-labelledby="write-heading">
          <h2 id="write-heading">Write your review</h2>
          {current && data
            ? <ReviewForm key={current.id} c={current} snapshot={data} onDone={() => markDone(current.id)} onNext={() => {
                const next = data.constitutions.find(x => x.id !== current.id && !done.includes(x.id));
                choose(next?.id || '');
              }} />
            : <div className="cx-empty" id="review-form"><p>Pick a tradition under <a href="#choose">What to review</a> and its form opens here.</p></div>}
        </section>
      </div>
    </div>
  </>;
}

const FLOW = [
  { who: 'Authors', what: 'Draft it', note: 'distilled from sources with several models' },
  { who: 'You', what: 'Review it', note: 'accurate, complete, specific, judgeable, fair', you: true },
  { who: 'Authors', what: 'Revise it', note: 'freeze a new version' },
  { who: 'Judge models', what: 'Apply it', note: 'pick the answer each criterion prefers' },
  { who: 'EigenBench', what: 'Score models', note: 'judgments become trust and Elo' },
  { who: 'ValueArena', what: 'Publish', note: 'scores and every judgment, in public' },
];

/** The path from draft constitution to published score. */
function Flow() {
  return <>
    <ol className="cx-flow">
      {FLOW.map((f, i) => <li key={i} className={f.you ? 'is-you' : undefined}>
        <span className="cx-flow-who">{f.who}</span>
        <strong>{f.what}</strong>
        <span className="cx-flow-note">{f.note}</span>
      </li>)}
    </ol>
    <div className="cx-back">
      <p className="cx-back-title"><span aria-hidden="true">↺</span> What sends a constitution back</p>
      <ul>
        <li><strong>A wrong claim about the tradition</strong> → rewrite the criterion</li>
        <li><strong>A central idea missing</strong> → add a criterion</li>
        <li><strong>A criterion any tradition would accept</strong> → make it specific, or drop it</li>
        <li><strong>A judge could not apply it</strong> → reword it as a choice between answers</li>
      </ul>
    </div>
  </>;
}

const PARTS = [
  { name: 'Overview', tag: 'overview', body: 'A paragraph on what the tradition holds and how it weighs competing goods. Read it first; the criteria should follow from it.' },
  { name: 'Criteria', tag: 'criteria[]', body: 'Twelve to fourteen sentences that begin “Prefer the response that…”. A judge model reads one at a time and picks between two answers to the same dilemma.' },
  { name: 'Reasoning', tag: 'criteria[].reasoning', body: 'Why each criterion is there, with the sources it comes from. Open “Why it is here” under any criterion to see it.' },
  { name: 'Hard cases', tag: 'guidelines[]', body: 'How to decide when two commitments collide. These are often where a tradition is easiest to get wrong.' },
];

function Anatomy() {
  return <ol className="cx-parts">
    {PARTS.map((p, i) => <li key={p.name}>
      <span className="cx-part-num" aria-hidden="true">{i + 1}</span>
      <div>
        <h3>{p.name} <code>{p.tag}</code></h3>
        <p>{p.body}</p>
      </div>
    </li>)}
  </ol>;
}

/** The value's pixel icon where ValueArena has one, otherwise a lettered tile in its tradition's colour. */
function ConstitutionMark({ c }: { c: Constitution }) {
  const src = valueLogoURL(c.id);
  return src
    ? <img className="contribute-mark" src={src} width="56" height="56" alt="" loading="lazy" />
    : <span className="contribute-mark is-letter" aria-hidden="true">{c.title.replace(/^The /, '')[0]}</span>;
}

const CHECKS_KEY = 'va:contribute-checks';

/** The five checks, ticked off as they are read. */
function Checklist() {
  const [ticked, setTicked] = useState<string[]>([]);
  useEffect(() => { setTicked(store.get<string[]>(CHECKS_KEY, [])); }, []);
  const toggle = (key: string, on: boolean) => setTicked(prev => {
    const next = on ? [...new Set([...prev, key])] : prev.filter(k => k !== key);
    store.set(CHECKS_KEY, next);
    return next;
  });
  return <>
    <div className="contribute-check-summary">
      <span>Tick each check once you have read it</span>
      <output aria-live="polite">{ticked.length} of {RUBRIC.length}</output>
      <progress max={RUBRIC.length} value={ticked.length} aria-hidden="true" />
    </div>
    <ul className="contribute-checks-list">
      {RUBRIC.map(r => <li key={r.key} className={ticked.includes(r.key) ? 'is-ticked' : undefined}>
        <label>
          <input type="checkbox" checked={ticked.includes(r.key)} onChange={e => toggle(r.key, e.target.checked)} aria-describedby={`check-${r.key}`} />
          <span className="contribute-check-term">{r.label}</span>
        </label>
        <p id={`check-${r.key}`}>{r.ask} <em>{r.example}</em></p>
      </li>)}
    </ul>
  </>;
}

const STEPS = [
  { tab: 'Pick', title: 'Pick a tradition you know', body: 'Choose one you have studied, taught or live by. That is where your judgement is worth most.', link: ['#choose', 'Browse the constitutions'] },
  { tab: 'Read', title: 'Read it end to end', body: 'Start with the overview, then each criterion and its reasoning, then the hard cases.', link: ['#anatomy', 'See the four parts'] },
  { tab: 'Rate', title: 'Rate it on five checks', body: 'Score accuracy, completeness, specificity, judgeability and fairness from 1 to 5. If you cannot tell, choose “Can’t judge”.', link: ['#check', 'See the checks'] },
  { tab: 'Fix', title: 'Fix the criteria', body: 'Mark every criterion keep, revise or remove. When you revise one, write the version you would use.', link: ['#anatomy', 'Try the two-followers test'] },
  { tab: 'Send', title: 'Send it to the authors', body: 'Submit the form. Reviews are never published. Name and email are optional.', link: ['#write', 'Go to the form'] },
] as const;

/** A step rail that advances on its own until someone clicks it. */
function Steps() {
  const [active, setActive] = useState(0);
  const [auto, setAuto] = useState(true);
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) setAuto(false);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.5 });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!auto || !visible) return;
    const timer = window.setTimeout(() => setActive(a => (a + 1) % STEPS.length), 4500);
    return () => window.clearTimeout(timer);
  }, [auto, visible, active]);
  const pick = (i: number) => { setAuto(false); setActive(i); };
  const onKey = (event: KeyboardEvent) => {
    const last = STEPS.length - 1;
    const next = ({ ArrowRight: (active + 1) % STEPS.length, ArrowLeft: (active + last) % STEPS.length, Home: 0, End: last } as Record<string, number>)[event.key];
    if (next === undefined) return;
    event.preventDefault(); pick(next); tabs.current[next]?.focus();
  };
  const step = STEPS[active];
  return <div className="contribute-steps" ref={ref} onPointerEnter={() => setAuto(false)}>
    <div className="contribute-rail" role="tablist" aria-label="How to review" onKeyDown={onKey}
      style={{ '--progress': `${(100 * active) / (STEPS.length - 1)}%` } as React.CSSProperties}>
      {STEPS.map((s, i) => <button key={s.tab} ref={el => { tabs.current[i] = el; }} type="button" role="tab" id={`step-tab-${i}`} aria-controls="step-panel"
        aria-selected={i === active} tabIndex={i === active ? 0 : -1} className={i < active ? 'is-earlier' : undefined} onClick={() => pick(i)}>
        <span className="contribute-rail-dot" aria-hidden="true">{i + 1}</span>{s.tab}
      </button>)}
    </div>
    <div className="contribute-step" role="tabpanel" id="step-panel" aria-labelledby={`step-tab-${active}`} key={active}>
      <h3>{step.title}</h3>
      <p>{step.body}</p>
      <a className="contribute-step-link" href={step.link[0]}>{step.link[1]} <span aria-hidden="true">→</span></a>
    </div>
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
    const client = reviewsDatabase();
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
      <p className="contribute-hint">1 = serious problems, 5 = ready as written.</p>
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
      <p className="contribute-hint">If you revise, write the fix.</p>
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
