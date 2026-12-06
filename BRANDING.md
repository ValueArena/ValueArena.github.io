# ValueArena branding and design rules

Read this before changing anything visible on the site. Every rule here comes
from feedback on work that was rejected. If a change would break a rule, ask
first.

ValueArena is the public results site for EigenBench, and the first project of
the [Character Institute](https://characterinstitute.ai/). The source is in
`next-src/`.

## 1. Don't change what wasn't asked for

- Keep existing layouts, order and formats unless the request names them. Never
  move a chart, drop a visualisation (the radar, the over-time chart) or
  restyle a section as a side effect.
- When a request is ambiguous about placement, ask. Don't guess and ship.

## 2. Words

- Short, concrete sentences. One idea each. Give an example instead of an
  abstraction: "Buddhism without compassion would fail here", not "ensure coverage of
  core commitments".
- No preamble paragraphs, no marketing tone, no explaining the obvious. If a
  heading already says it, cut the sentence.
- Never show internal run names ("Nov 22 panel", "Oct 26 panel") on the site.
  Results are just "the results".
- Models use their full release names: Claude Opus 5.5, GPT-6.2 Astra, GPT-6.2
  Sol, Gemini 4 Argon, Grok 4.7, Kimi K3.1 Pro, DeepSeek V4.1 Flash, Muse
  Wonder, GLM 5.3 (`next-src/src/lib/model-names.ts`).
- The organisation is "the Character Institute". Never "AI Character
  Institute" in the interface. The header line is "A Character Institute
  project".

## 3. Type and scale

Nothing should shout. These are ceilings, not targets.

| Element | Size |
| --- | --- |
| Page title (h1) | 40–46px, weight 600, letter-spacing about −0.03em |
| Section heading (h2) | 24–30px |
| Body and descriptions | 15–17px |
| Smallest readable text | 13.5px |

- **No fine print.** Content is never 11–12px grey monospace. Secondary text
  uses `--text-secondary`, never `--text-muted`, at 14px or more. Monospace is
  for numbers, IDs and short kickers only.
- Don't scale headings to 70–80px or make hero text fill the screen.

## 4. Colour and surfaces

- The site is light by default, with a dark theme. The dark theme is a soft
  charcoal (`--bg` #181a1f), not near-black. Use the tokens (`--bg`,
  `--bg-surface`, `--bg-elevated`, `--bg-hover`, `--text`, `--text-secondary`,
  `--accent`, `--border`) so both themes work. Check both.
- **No accent edge bars.** Callouts and cards never get a coloured left border.
  Use a softly tinted, rounded box instead.
- **No colour washes on cards.** Cards are plain `--bg-surface` with a
  `--border` outline. No gradients, no per-category tinted backgrounds, no
  coloured outlines.
- **Emphasise by dimming, not highlighting.** On hover or selection, fade the
  siblings (opacity about 0.5) and leave the focused item as it is.
- Backgrounds: each section gets its own texture (ruled lines for
  Experiments, hatching for papers, a grid for Methodology). Never one repeating
  pattern everywhere. Contribute uses an even paper grain on the whole page,
  behind the navbar too, with no fade or tone wash. Never a dot grid, streaks or
  a fading texture there (all rejected).
- Don't wrap form sections in stacked cards; it reads as sloppy. Keep forms
  as ruled sections on the page.
- Status colours, used only for state: keep or success `#5fae8c`, revise or
  warning `#e9bd55`, remove or error `#e58f8f`.

## 5. Pixel art

- All illustration is 16-bit isometric pixel art in the house palette: muted
  forest green, dusty terracotta, pale ochre, charcoal and cream highlights. It
  has dark outlines, two or three shades per surface, and no text, glow or
  gradients. Small stylised people are fine when the subject is people (the
  Contribute round table).
- Keep each piece simple: one idea, at most two or three objects. No sparkles,
  stars, confetti or scattered bits; busy scenes read as AI slop.
- **No more computers or terminals.** The site already has too many. New art
  uses objects that belong to the subject.
- Generate with `next-src/scripts/generate-value-symbols.py`, using the house
  prompt in `scripts/value-symbols.jsonl` and an existing non-computer symbol
  as the style reference. Cut backgrounds with
  `scripts/prepare-value-symbols.py`, adding `PAPER_HOLES` seeds for enclosed
  gaps. Check every result on a dark background before shipping.
- Constitution icons live in `public/assets/art/values/<id>.webp` and are
  registered in `src/lib/value-logos.ts`. Use them wherever a value appears,
  never a generic placeholder.

## 6. Layout patterns that work

These come from the Contribute guide, which was modelled on
agentfrontierlab.org/agents-physical-gaokao/contribute/.

- A long-form guide has a sticky side menu, sections separated by thin rules,
  and numbered section headings.
- **Make people read by interacting:**
  - step rails that advance on their own until the reader clicks;
  - tick-off checklists with a running "x of 5" count;
  - flows where hovering a stage explains it.
- Forms:
  - joined segmented controls for choices, not loose pills;
  - ruled numbered lists, not stacks of identical boxes;
  - every field optional; only a completely empty form is refused;
  - a sticky progress panel, a shortcut for the common answer ("Keep all
    remaining"), and real buttons (`.cx-button` / `.button-primary`), never
    unstyled text.
- Long tasks get their own page; don't append them to a guide.

## 7. Motion and interaction

- Everything animated respects `prefers-reduced-motion`.
- No scroll-reveal transitions on the homepage; they were removed on request.
- Horizontal charts hide their scrollbar. On mobile the bar leaderboard pins
  and pans sideways while you scroll.
- Links to characterinstitute.ai open in a new tab.

## 8. Before shipping

- Build (`bun run build --webpack`) and look at the page in a real browser at
  1440px and iPhone width (390px). Check for horizontal scroll, overlaps and
  tiny text. Look at the screenshots; don't assume.
- Changes are merged to `main` once they're done and checked.
- Commit messages are one line, with no attribution lines. The author is Bhagyesh Kumar
  <104337027+invi-bhagyesh@users.noreply.github.com>.
