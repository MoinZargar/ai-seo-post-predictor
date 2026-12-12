<script lang="ts">
  import { api, errorMessage, type Example } from '../lib/api';
  import { link } from '../lib/router.svelte';
  import ResultView from '../components/ResultView.svelte';

  type Acc = { liveVersion: string; questionCount: number; versions: { version: string; top1: number; top3: number; top5: number }[] };

  let examples = $state<Example[] | null>(null);
  let error = $state('');
  let acc = $state<Acc | null>(null);

  $effect(() => {
    api.examples().then((e) => (examples = e)).catch((e) => (error = errorMessage(e)));
    fetch('/accuracy.json').then((r) => (r.ok ? r.json() : null)).then((d: Acc | null) => (acc = d)).catch(() => {});
  });

  const live = $derived(acc?.versions.find((v) => v.version === acc!.liveVersion) ?? null);
  const pct = (x: number) => `${Math.round(x * 100)}%`;
</script>

<section class="hero">
  <span class="eyebrow">Pre-publish check for AI search</span>
  <h1>Will your blog post make Claude recommend you?</h1>
  <p class="lead">
    Test a draft <em>before</em> you publish. See how often Claude names your company today, and how often it would
    with your post in the search results.
  </p>
  <div class="actions">
    <a class="btn" href="/new" onclick={link}>Test a draft</a>
    <a class="btn secondary" href="/accuracy" onclick={link}>How accurate is it?</a>
  </div>
</section>

<section class="steps" aria-label="How it works">
  <div class="step">
    <span class="n">1</span>
    <h3>Search like Claude</h3>
    <p class="muted small">The tool searches your question on Brave, the search engine Claude's API uses, and reads the top 10 pages.</p>
  </div>
  <div class="step">
    <span class="n">2</span>
    <h3>Add your post</h3>
    <p class="muted small">Your draft is placed among those results: as the top result, the 5th, and the last.</p>
  </div>
  <div class="step">
    <span class="n">3</span>
    <h3>Ask Claude 40 times</h3>
    <p class="muted small">Claude answers 10 times for each case, and the tool counts how often your company is named.</p>
  </div>
</section>

{#if live}
  <a class="accbar" href="/accuracy" onclick={link}>
    <span><strong>Checked against real Claude</strong> <span class="muted">on {acc!.questionCount} buyer questions:</span></span>
    <span class="stats">
      <span><strong>{pct(live.top1)}</strong> <span class="muted">same top pick</span></span>
      <span><strong>{pct(live.top3)}</strong> <span class="muted">top-3 overlap</span></span>
    </span>
    <span class="arrow" aria-hidden="true">→</span>
  </a>
{/if}

{#if error}
  <p class="error">{error}</p>
{:else if examples && examples.length > 0}
  <h2 class="section">Example</h2>
  {#each examples as ex (ex.id)}
    <article class="card">
      <p class="muted small qlabel">Question</p>
      <h2 class="q">{ex.question}</h2>
      <p class="muted small">Company: <strong>{ex.company}</strong>{#if ex.companyUrl}&nbsp;· {ex.companyUrl.replace(/^https?:\/\//, '')}{/if}</p>
      {#if ex.exampleNote}<p>{ex.exampleNote}</p>{/if}
      <ResultView result={ex.result} company={ex.company} aliases={ex.aliases} />
      <a href={`/tests/${ex.id}`} onclick={link} class="small">Open this result →</a>
    </article>
  {/each}
{/if}

<style>
  .hero { padding: 2.5rem 0 2rem; max-width: 720px; }
  .hero h1 { font-size: clamp(1.9rem, 4.5vw, 2.7rem); letter-spacing: -0.03em; line-height: 1.1; margin-bottom: 1rem; }
  .lead { font-size: 1.12rem; color: var(--text-secondary); max-width: 620px; margin-bottom: 1.5rem; }
  .actions { display: flex; gap: 0.6rem; flex-wrap: wrap; }
  .steps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; margin: 1rem 0 1.25rem; }
  .step { background: var(--surface-1); border: 1px solid var(--border); border-radius: var(--radius); padding: 1.15rem 1.2rem; box-shadow: var(--shadow); }
  .step h3 { margin: 0.6rem 0 0.3rem; }
  .step p { margin: 0; }
  .n {
    display: grid; place-items: center; width: 1.7rem; height: 1.7rem; border-radius: 7px;
    background: var(--accent-track); color: var(--accent); font-weight: 700; font-size: 0.85rem;
  }
  .accbar {
    display: flex; align-items: center; gap: 1rem; flex-wrap: wrap; justify-content: space-between;
    background: var(--surface-1); border: 1px solid var(--border); border-radius: var(--radius); box-shadow: var(--shadow);
    padding: 0.85rem 1.2rem; color: var(--text-primary); text-decoration: none; margin-bottom: 2.25rem; font-size: 0.95rem;
  }
  .accbar:hover { border-color: var(--accent); color: var(--text-primary); }
  .stats { display: flex; gap: 1.25rem; }
  .arrow { color: var(--accent); font-weight: 700; }
  .section { font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--text-secondary); margin-bottom: 0.75rem; }
  .qlabel { margin-bottom: 0.2rem; }
  .q { font-size: 1.3rem; }
  @media (max-width: 720px) {
    .steps { grid-template-columns: 1fr; }
    .hero { padding-top: 1rem; }
  }
</style>
