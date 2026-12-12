<script lang="ts">

  type Company = { key: string; name: string; count: number };
  type Q = { id: number; question: string; top3: number; top5: number; sameTop1: boolean; tool: Company[]; real: Company[]; runs: number };
  type V = { version: string; top3: number; top5: number; top1: number; targetAgree: number };
  type Data = { generatedAt: string; model: string; liveVersion: string; runsPerSide: number; questionCount: number; webSearches: number; versions: V[]; questions: Q[] };

  let data = $state<Data | null>(null);
  let error = $state('');
  let sort = $state<'list' | 'best' | 'worst'>('list');

  $effect(() => {
    fetch('/accuracy.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d: Data) => (data = d))
      .catch(() => (error = 'Could not load the accuracy results.'));
  });

  const live = $derived(data?.versions.find((v) => v.version === data!.liveVersion) ?? null);
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  const vname = (v: string) => v.replace(/^sim-/, '');
  const sameTop1Count = $derived(data ? data.questions.filter((q) => q.sameTop1).length : 0);
  const shared = (q: Q) => {
    const real3 = new Set(q.real.slice(0, 3).map((c) => c.key));
    return q.tool.slice(0, 3).filter((c) => real3.has(c.key)).length;
  };
  const sorted = $derived(
    !data ? [] : sort === 'list' ? data.questions : [...data.questions].sort((a, b) => (sort === 'best' ? b.top3 - a.top3 : a.top3 - b.top3) || a.id - b.id),
  );
  const isShared = (c: Company, other: Company[]) => other.slice(0, 3).some((o) => o.key === c.key);
</script>

<section class="card intro">
  <h1>How accurate is it?</h1>
  <p>
    I asked <strong>real Claude</strong> (the Claude API with its own web search) 30 questions that buyers ask AI about
    SEO and AI-search tools, 5 times each. I asked <strong>the tool</strong> the same questions, with no draft post, and
    compared which companies each one recommends.
  </p>
  <p class="muted small">This checks the tool on today's internet. If it picks the same companies as real Claude today, its prediction with your post added is worth trusting.</p>
</section>

{#if error}
  <p class="error">{error}</p>
{:else if !data || !live}
  <p class="muted">Loading…</p>
{:else}
  <div class="tiles">
    <div class="tile">
      <span class="big">{pct(live.top1)}</span>
      <span class="label">Same #1 pick</span>
      <span class="muted small">In {sameTop1Count} of {data.questionCount} questions ({pct(live.top1)}), real Claude's top recommendation is the same company as the tool's top recommendation.</span>
    </div>
    <div class="tile">
      <span class="big">{pct(live.top3)}</span>
      <span class="label">Top-3 overlap</span>
      <span class="muted small">Of the 3 companies real Claude recommends most, {pct(live.top3)} are also in the tool's top 3 (average over all {data.questionCount} questions).</span>
    </div>
    <div class="tile">
      <span class="big">{pct(live.top5)}</span>
      <span class="label">Top-5 overlap</span>
      <span class="muted small">Of the 5 companies real Claude recommends most, {pct(live.top5)} are also in the tool's top 5 (average over all {data.questionCount} questions).</span>
    </div>
  </div>
  <p class="muted small">
    {data.questionCount} questions · {data.runsPerSide} answers per question from each side · {data.webSearches} web searches by real Claude ·
    model {data.model} · checked {data.generatedAt}
  </p>

  {#if data.versions.length > 1}
    <h2>I improved it once</h2>
    <p>
      The first version answered only from the search pages. Real Claude also uses what it already knows, and trusts a
      page less when a company ranks its own product first. I changed the prompt to do the same:
    </p>
    <table class="compare">
      <thead><tr><th>Version</th><th>Same #1 pick</th><th>Top-3 overlap</th><th>Top-5 overlap</th></tr></thead>
      <tbody>
        {#each data.versions as v (v.version)}
          <tr class:live={v.version === data.liveVersion}>
            <td>{v.version === data.liveVersion ? `${vname(v.version)} (live)` : vname(v.version)}</td>
            <td>{pct(v.top1)}</td><td>{pct(v.top3)}</td><td>{pct(v.top5)}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}

  <div class="qhead">
    <h2>Question by question</h2>
    <label class="sort">
      Sort
      <select bind:value={sort}>
        <option value="list">In order</option>
        <option value="best">Best match first</option>
        <option value="worst">Worst match first</option>
      </select>
    </label>
  </div>
  <p class="muted small">Top 5 companies on each side, with how many of the 5 answers named them. <strong>✓</strong> = in the other side's top 3 too.</p>

  {#each sorted as q (q.id)}
    {@const n = shared(q)}
    <article class="card q">
      <div class="qtop">
        <h3>{q.question}</h3>
        <span class="score" title={`${n} of real Claude's top 3 are also in the tool's top 3`}>
          <span class="pips" aria-hidden="true">{#each [0, 1, 2] as i (i)}<span class="pip" class:on={i < n}></span>{/each}</span>
          {n} of 3 shared{q.sameTop1 ? ' · same #1' : ''}
        </span>
      </div>
      <div class="cols">
        <div>
          <p class="muted small colhead">The tool</p>
          <ol>
            {#each q.tool as c (c.key)}
              <li class:hit={isShared(c, q.real)}>{#if isShared(c, q.real)}<span class="check">✓</span>{/if}{c.name} <span class="muted small">{c.count}/{q.runs}</span></li>
            {/each}
          </ol>
        </div>
        <div>
          <p class="muted small colhead">Real Claude</p>
          {#if q.real.length === 0}
            <p class="muted small">Named no companies (answered with general advice).</p>
          {:else}
            <ol>
              {#each q.real as c (c.key)}
                <li class:hit={isShared(c, q.tool)}>{#if isShared(c, q.tool)}<span class="check">✓</span>{/if}{c.name} <span class="muted small">{c.count}/{q.runs}</span></li>
              {/each}
            </ol>
          {/if}
        </div>
      </div>
    </article>
  {/each}

{/if}

<style>
  .intro p { margin-bottom: 0.5rem; }
  .tiles { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.75rem; margin: 1rem 0 0.5rem; }
  .tile { display: flex; flex-direction: column; gap: 0.15rem; border: 1px solid var(--border); border-radius: 10px; padding: 1rem; background: var(--surface-1, var(--surface-0)); }
  .big { font-size: 2.2rem; font-weight: 700; line-height: 1.1; }
  .label { font-weight: 600; }
  h2 { margin-top: 2rem; }
  .compare { border-collapse: collapse; width: 100%; max-width: 560px; font-size: 0.93rem; }
  .compare th, .compare td { text-align: left; padding: 0.45rem 0.6rem; border-bottom: 1px solid var(--border); }
  .compare th { font-weight: 600; color: var(--text-secondary); font-size: 0.85rem; }
  .compare tr.live td { font-weight: 700; }
  .qhead { display: flex; justify-content: space-between; align-items: baseline; gap: 1rem; flex-wrap: wrap; }
  .sort { display: flex; gap: 0.4rem; align-items: center; font-size: 0.9rem; margin: 0; }
  .sort select { width: auto; padding: 0.3rem 0.5rem; }
  .q { padding: 1rem 1.1rem; margin-bottom: 0.75rem; }
  .qtop { display: flex; justify-content: space-between; gap: 1rem; align-items: baseline; flex-wrap: wrap; }
  .qtop h3 { margin: 0; font-size: 1rem; }
  .score { font-size: 0.85rem; color: var(--text-secondary); white-space: nowrap; display: inline-flex; align-items: center; gap: 0.4rem; }
  .pips { display: inline-flex; gap: 3px; }
  .pip { width: 10px; height: 10px; border-radius: 3px; background: var(--accent-track); }
  .pip.on { background: var(--accent); }
  .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-top: 0.6rem; }
  .colhead { margin: 0 0 0.25rem; text-transform: uppercase; letter-spacing: 0.04em; font-size: 0.75rem; }
  ol { margin: 0; padding-left: 1.2rem; font-size: 0.92rem; }
  li { margin: 0.15rem 0; }
  li.hit { font-weight: 600; }
  .check { color: var(--accent); margin-right: 0.25rem; }
  @media (max-width: 640px) {
    .tiles { grid-template-columns: 1fr; }
    .cols { grid-template-columns: 1fr; }
  }
</style>
