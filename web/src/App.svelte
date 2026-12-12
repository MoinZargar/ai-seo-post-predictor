<script lang="ts">
  import { link, router } from './lib/router.svelte';
  import Accuracy from './views/Accuracy.svelte';
  import Examples from './views/Examples.svelte';
  import LastTest from './views/LastTest.svelte';
  import NewTest from './views/NewTest.svelte';
  import TestResult from './views/TestResult.svelte';
</script>

<header>
  <div class="bar">
    <a href="/" onclick={link} class="brand">
      <svg class="logo" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="var(--accent)" />
        <rect x="7" y="17" width="4" height="8" rx="1.5" fill="#fff" opacity="0.55" />
        <rect x="14" y="12" width="4" height="13" rx="1.5" fill="#fff" opacity="0.8" />
        <rect x="21" y="7" width="4" height="18" rx="1.5" fill="#fff" />
      </svg>
      <span>AI SEO Post Predictor</span>
    </a>
    <nav>
      <a href="/" onclick={link} class:active={router.route.name === 'examples'}>Home</a>
      <a href="/last" onclick={link} class:active={router.route.name === 'last'}>Last test</a>
      <a href="/accuracy" onclick={link} class:active={router.route.name === 'accuracy'}>Accuracy</a>
      <a href="/new" onclick={link} class="btn cta" class:active={router.route.name === 'new'}>New test</a>
    </nav>
  </div>
</header>

<main>
  {#if router.route.name === 'examples'}
    <Examples />
  {:else if router.route.name === 'new'}
    <NewTest />
  {:else if router.route.name === 'last'}
    <LastTest />
  {:else if router.route.name === 'accuracy'}
    <Accuracy />
  {:else if router.route.name === 'test'}
    {#key router.route.id}<TestResult id={router.route.id} />{/key}
  {:else}
    <p>Page not found. <a href="/" onclick={link}>Go home</a></p>
  {/if}
</main>

<footer>
  <div class="bar muted small">
    <span>Simulates Claude (Haiku 5.5, API) reading Brave's top search results.</span>
    <span><a href="/accuracy" onclick={link}>How accurate is it?</a></span>
  </div>
</footer>

<style>
  header {
    position: sticky; top: 0; z-index: 10;
    background: color-mix(in srgb, var(--surface-1) 88%, transparent);
    backdrop-filter: saturate(1.6) blur(10px);
    border-bottom: 1px solid var(--border);
  }
  .bar {
    display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.75rem;
    max-width: 960px; margin: 0 auto; padding: 0.7rem 1.25rem;
  }
  .brand { display: inline-flex; align-items: center; gap: 0.55rem; font-weight: 700; color: var(--text-primary); text-decoration: none; letter-spacing: -0.01em; }
  .logo { width: 26px; height: 26px; flex: none; }
  nav { display: flex; gap: 0.35rem; align-items: center; }
  nav a:not(.btn) {
    color: var(--text-secondary); text-decoration: none; font-weight: 500; font-size: 0.93rem;
    padding: 0.4rem 0.7rem; border-radius: 7px;
  }
  nav a:not(.btn):hover { color: var(--text-primary); background: var(--surface-2); }
  nav a.active:not(.btn) { color: var(--text-primary); background: var(--surface-2); }
  .cta { padding: 0.45rem 0.9rem; font-size: 0.9rem; margin-left: 0.35rem; }
  main { max-width: 960px; margin: 0 auto; padding: 2rem 1.25rem 3rem; }
  footer { border-top: 1px solid var(--border); }
  footer .bar { padding: 1.25rem; }
  footer a { color: var(--text-secondary); }
</style>
