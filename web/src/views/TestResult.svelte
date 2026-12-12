<script lang="ts">
  import { api, errorMessage, POLL_INTERVAL_MS, type TestView } from '../lib/api';
  import { link } from '../lib/router.svelte';
  import ResultView from '../components/ResultView.svelte';

  let { id }: { id: string } = $props();
  let test = $state<TestView | null>(null);
  let error = $state('');

  const finished = (t: TestView | null) => t !== null && ['done', 'partial', 'failed'].includes(t.status);

  $effect(() => {
    const testId = id;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    test = null;
    error = '';
    async function poll() {
      try {
        const t = await api.test(testId);
        if (stopped) return;
        test = t;
        error = '';
        if (!finished(t)) timer = setTimeout(poll, POLL_INTERVAL_MS);
      } catch (e) {
        if (stopped) return;
        error = errorMessage(e);
        // keep trying on network/server errors; stop on 404/400
        if (!(e && typeof e === 'object' && 'status' in e && ((e as { status: number }).status === 404 || (e as { status: number }).status === 400)))
          timer = setTimeout(poll, POLL_INTERVAL_MS * 2);
      }
    }
    poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  });

  const STEP_TEXT: Record<string, string> = {
    queued: 'Waiting to start…',
    fetching_pages: 'Searching Brave and reading the top pages…',
    running: 'Asking Claude…',
  };
  const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
</script>

{#if error && !test}
  <p class="error">{error}</p>
{:else if !test}
  <p class="muted">Loading…</p>
{:else}
  <section class="card">
    <p class="muted small qlabel">Question</p>
    <h1 class="q">{test.question}</h1>

    {#if !finished(test)}
      <div class="progress" aria-live="polite">
        <p><strong>{STEP_TEXT[test.status]}</strong></p>
        <p class="muted small explain">First the tool searches your question on Brave and reads the top 10 results. Then it asks Claude the question 40 times: 10 times as it is today, and 10 times each with your post as the top, 5th and last result. It counts how often {test.company} is named. This takes about 2 minutes.</p>
        <div class="step">
          <span class="small">1. Search results read</span>
          <div class="track"><div class="fill" style:width={`${pct(test.progress.pagesDone, test.progress.pagesTotal)}%`}></div></div>
          <span class="small">{test.progress.pagesDone}/{test.progress.pagesTotal || '…'}</span>
        </div>
        <div class="step">
          <span class="small">2. Claude answers received</span>
          <div class="track"><div class="fill" style:width={`${pct(test.progress.runsDone + test.progress.runsFailed, test.progress.runsTotal)}%`}></div></div>
          <span class="small">{test.progress.runsDone + test.progress.runsFailed}/{test.progress.runsTotal || '…'}</span>
        </div>
        <p class="muted small">This page updates by itself every few seconds.</p>
      </div>
    {:else if test.status === 'failed'}
      <p class="error">This test could not finish: {test.error ?? 'unknown error'}.</p>
      <a class="btn secondary" href="/new" onclick={link}>Try another test</a>
    {:else if test.result}
      {#if test.status === 'partial'}
        <p class="muted small">Some answers failed ({test.progress.runsFailed} of {test.progress.runsTotal}); rates use only the answers that worked.</p>
      {/if}
      <ResultView result={test.result} company={test.company} aliases={test.aliases} />
    {/if}
    {#if error}<p class="muted small">Connection problem, retrying…</p>{/if}
  </section>

{/if}

<style>
  .qlabel { margin-bottom: 0.2rem; }
  .q { font-size: 1.45rem; }
  .progress { background: var(--surface-2); border-radius: 10px; padding: 1rem 1.15rem; margin-top: 1rem; }
  .explain { margin-bottom: 0.9rem; }
  .step { display: grid; grid-template-columns: 12rem 1fr 4rem; gap: 0.75rem; align-items: center; margin: 0.5rem 0; }
  .track { height: 8px; background: var(--accent-track); border-radius: 999px; overflow: hidden; }
  .fill { height: 100%; background: var(--accent); transition: width 0.4s; }
</style>
