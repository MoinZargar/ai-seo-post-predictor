<script lang="ts">
  import type { Summary } from '../lib/api';
  import { CHANGE_TEXT, diffText, positionShort, variantLabel } from '../lib/format';
  import { makeHighlighter, renderMarkdown } from '../lib/markdown';

  let { result, company, aliases = [] }: { result: Summary; company: string; aliases?: string[] } = $props();

  const base = $derived(result.variants[0]);
  const drafts = $derived(result.variants.slice(1).filter((v) => v.rate !== null));
  const best = $derived(drafts.reduce<(typeof drafts)[number] | null>((b, v) => (b === null || (v.rate ?? 0) > (b.rate ?? 0) ? v : b), null));
  // Today + one answer with the post (older saved results may hold two post answers).
  const samples = $derived([
    ...result.sampleAnswers.filter((s) => s.variant === 'no-draft').slice(0, 1),
    ...result.sampleAnswers.filter((s) => s.variant !== 'no-draft').slice(0, 1),
  ]);
  const highlighter = $derived(makeHighlighter([company, ...aliases]));
  const verdictTone = $derived(
    result.verdict.startsWith('Helps') ? 'good' : result.verdict.includes('lower') ? 'bad' : 'neutral',
  );
</script>

<div class="verdict {verdictTone}">
  <span class="icon" aria-hidden="true">{verdictTone === 'good' ? '✓' : verdictTone === 'bad' ? '!' : '–'}</span>
  <div>
    <span class="muted small">Verdict</span>
    <strong>{result.verdict}</strong>
  </div>
</div>

{#if base}
  <div class="tiles" class:single={!best}>
    <div class="tile">
      <span class="muted small">Today, without your post</span>
      <span class="big">{base.mentioned}<span class="of"> of {base.runs}</span></span>
      <span class="small">Claude was asked this question {base.runs} times. <strong>{company}</strong> was named in {base.mentioned} of the answers.</span>
    </div>
    {#if best}
      <span class="arrow" aria-hidden="true">→</span>
      <div class="tile accent">
        <span class="muted small">With your post as the {positionShort(best.draftPosition ?? 1, result.pagesUsed)}</span>
        <span class="big">{best.mentioned}<span class="of"> of {best.runs}</span></span>
        <span class="small">Asked {best.runs} more times with your post in the search results. <strong>{company}</strong> was named in {best.mentioned} of the answers.</span>
      </div>
    {/if}
  </div>
{/if}

<h3>Where your post shows up in search</h3>
<p class="muted small">Claude reads the top {result.pagesUsed} Brave Search results before answering. Each row puts your post at a different spot in that list and asks Claude the same question {base?.runs ?? 10} times. The number is how many of those answers name {company}. "Named ~3rd" means that when {company} is named, it is on average the 3rd company in the answer.</p>

<div class="bars" role="table" aria-label="Mention rate by post position">
  {#each result.variants as v (v.variant)}
    {@const pct = v.rate === null ? 0 : Math.round(v.rate * 100)}
    <div
      class="row"
      role="row"
      title={`${variantLabel(v, result.pagesUsed)}: mentioned in ${v.mentioned} of ${v.runs} answers${v.avgPosition !== null ? `; when named, it is on average company no. ${Math.round(v.avgPosition)} in the answer` : ''}${v.failed ? `, ${v.failed} failed runs` : ''}`}
    >
      <div class="label" role="rowheader">{variantLabel(v, result.pagesUsed)}</div>
      <div class="track" role="cell" aria-label={`${pct}%`}>
        {#if pct > 0}<div class="fill" style:width={`${pct}%`}></div>{/if}
      </div>
      <div class="value" role="cell">
        <strong>{v.rate === null ? '—' : `${v.mentioned} of ${v.runs}`}</strong>
        {#if v.avgPosition !== null}<span class="muted small" title="When {company} is named, it is on average this far down the list of companies in Claude's answer">named ~{Math.round(v.avgPosition)}{['', 'st', 'nd', 'rd'][Math.round(v.avgPosition)] ?? 'th'}</span>{/if}
      </div>
      <div class="change small" role="cell">
        {#if v.change}
          <span>{diffText(v.diff)}</span><br /><span class="muted">{CHANGE_TEXT[v.change]}</span>
        {:else if v.draftPosition === null}
          <span class="muted">baseline</span>
        {/if}
      </div>
    </div>
  {/each}
</div>

{#if result.topCompaniesToday.length > 0}
  <h3>Who Claude recommends today</h3>
  <div class="chips">
    {#each result.topCompaniesToday as c (c.name)}
      <span class="chip" title={`In ${c.count} of ${base?.runs ?? 10} answers`}>{c.name} <span class="muted">{c.count}/{base?.runs ?? 10}</span></span>
    {/each}
  </div>
{/if}

{#if samples.length > 0}
  <h3>Sample answers</h3>
  <p class="muted small">One of Claude's answers today, and one with your post added.</p>
  {#each samples as s, i (s.variant)}
    {@const where = s.variant === 'no-draft' ? 'Today, without your post' : `With your post as the ${positionShort(Number(s.variant.replace('draft@', '')), result.pagesUsed)}`}
    <details open={i === 0}>
      <summary>
        {where}
        {#if s.mentioned === true}<span class="tag yes">✓ mentions {company}</span>{:else if s.mentioned === false}<span class="tag no">does not mention {company}</span>{/if}
      </summary>
      <!-- renderMarkdown escapes all input first; only its own tags reach the page -->
      <div class="answer">{@html renderMarkdown(s.answer, highlighter)}</div>
    </details>
  {/each}
{/if}

<style>
  .verdict {
    display: flex; gap: 0.85rem; align-items: center;
    border: 1px solid var(--border); border-radius: 10px; padding: 0.9rem 1.1rem; margin-bottom: 1rem;
    background: var(--surface-2);
  }
  .verdict.good { background: var(--good-bg); border-color: color-mix(in srgb, var(--good) 25%, transparent); }
  .verdict.bad { background: var(--danger-bg); border-color: color-mix(in srgb, var(--danger) 25%, transparent); }
  .verdict div { display: flex; flex-direction: column; }
  .verdict strong { font-size: 1.12rem; letter-spacing: -0.01em; }
  .icon {
    width: 2rem; height: 2rem; border-radius: 50%; display: grid; place-items: center;
    font-weight: 700; flex: none; background: var(--surface-1); color: var(--text-secondary); border: 1px solid var(--border);
  }
  .verdict.good .icon { background: var(--good); color: #fff; border-color: transparent; }
  .verdict.bad .icon { background: var(--danger); color: #fff; border-color: transparent; }
  .tiles { display: grid; grid-template-columns: 1fr auto 1fr; gap: 0.75rem; align-items: stretch; margin-bottom: 1.75rem; }
  .tiles.single { grid-template-columns: 1fr; }
  .arrow { align-self: center; color: var(--text-secondary); font-size: 1.4rem; }
  .tile { display: flex; flex-direction: column; border: 1px solid var(--border); border-radius: 10px; padding: 1rem 1.15rem; background: var(--surface-1); }
  .tile.accent { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-track); }
  .big { font-size: 2.6rem; font-weight: 700; line-height: 1.05; margin: 0.3rem 0 0.2rem; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
  .of { font-size: 1.15rem; color: var(--text-secondary); font-weight: 600; }
  h3 { margin-top: 1.5rem; }
  .bars { display: grid; gap: 0.6rem; margin: 0.75rem 0; }
  .row { display: grid; grid-template-columns: 13.5rem 1fr 6.5rem 9.5rem; gap: 0.75rem; align-items: center; }
  .label { font-size: 0.9rem; }
  .track { height: 12px; background: var(--accent-track); border-radius: 999px; overflow: hidden; }
  .fill { height: 100%; background: var(--accent); border-radius: 999px; }
  .value { display: flex; flex-direction: column; line-height: 1.2; }
  .change { line-height: 1.25; }
  .chips { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0.5rem 0 1rem; }
  .chip { border: 1px solid var(--border); border-radius: 999px; padding: 0.25rem 0.75rem; font-size: 0.88rem; background: var(--surface-2); }
  details { border: 1px solid var(--border); border-radius: 10px; padding: 0.75rem 1rem; margin-bottom: 0.6rem; background: var(--surface-1); }
  summary { cursor: pointer; font-weight: 600; }
  .tag { font-weight: 500; font-size: 0.8rem; border-radius: 999px; padding: 0.1rem 0.55rem; margin-left: 0.4rem; border: 1px solid var(--border); }
  .tag.yes { color: var(--accent); border-color: var(--accent); }
  .tag.no { color: var(--text-secondary); }
  .answer { margin-top: 0.6rem; font-size: 0.93rem; }
  .answer :global(p) { margin: 0 0 0.6rem; }
  .answer :global(ul), .answer :global(ol) { margin: 0 0 0.6rem; padding-left: 1.3rem; }
  .answer :global(li) { margin: 0.2rem 0; }
  .answer :global(h4) { margin: 0.8rem 0 0.4rem; font-size: 0.95rem; }
  .answer :global(mark) { background: #fff1b8; color: inherit; padding: 0 0.15rem; border-radius: 3px; }
  @media (prefers-color-scheme: dark) { .answer :global(mark) { background: #5a4a00; } }
  @media (max-width: 640px) {
    .tiles { grid-template-columns: 1fr; }
    .arrow { display: none; }
    .row { grid-template-columns: 1fr 5.5rem; }
    .label, .change { grid-column: 1 / -1; }
  }
</style>
