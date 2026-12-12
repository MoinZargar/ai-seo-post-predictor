<script lang="ts">
  import { api, errorMessage } from '../lib/api';
  import { navigate } from '../lib/router.svelte';

  let question = $state('');
  let companyUrl = $state('');
  let draftText = $state('');
  let busy = $state(false);
  let error = $state('');

  const draftLen = $derived(draftText.trim().length);

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    error = '';
    busy = true;
    try {
      const { testId } = await api.start({ question: question.trim(), companyUrl: companyUrl.trim(), draftText });
      navigate(`/tests/${testId}`);
    } catch (err) {
      error = errorMessage(err);
    } finally {
      busy = false;
    }
  }
</script>

<section class="card form-card">
  <h1>Test a draft post</h1>
  <p class="muted">Three things, then about 2 minutes of waiting.</p>

  <form onsubmit={submit}>
    <div class="field">
      <span class="num">1</span>
      <div>
        <label for="q">The question your buyers ask AI</label>
        <input id="q" bind:value={question} required minlength="5" maxlength="300" placeholder="What is the best AEO tool for startups?" />
      </div>
    </div>

    <div class="field">
      <span class="num">2</span>
      <div>
        <label for="c">Your company website</label>
        <input id="c" bind:value={companyUrl} required maxlength="300" placeholder="maintouch.com" inputmode="url" autocomplete="url" />
      </div>
    </div>

    <div class="field">
      <span class="num">3</span>
      <div>
        <label for="d">Your draft post</label>
        <textarea id="d" bind:value={draftText} required minlength="200" maxlength="20000" placeholder="Paste the full blog post here, title first…"></textarea>
        <p class="hint" class:warn={draftLen > 0 && draftLen < 200}>{draftLen.toLocaleString()} / 20,000 characters{draftLen < 200 ? ' (minimum 200)' : ''}</p>
      </div>
    </div>

    {#if error}<p class="error" role="alert">{error}</p>{/if}
    <button class="btn big" type="submit" disabled={busy}>{busy ? 'Starting…' : 'Run test'}</button>
  </form>
</section>

<style>
  .form-card { padding: 2rem; max-width: 760px; margin: 0 auto 1.25rem; }
  .field { display: grid; grid-template-columns: 2rem 1fr; gap: 0.75rem; margin-top: 1.25rem; }
  .num {
    width: 1.8rem; height: 1.8rem; border-radius: 50%; background: var(--accent-track); color: var(--accent);
    display: grid; place-items: center; font-weight: 700; margin-top: 0.1rem;
  }
  label { margin-top: 0; }
  .hint { color: var(--text-secondary); font-size: 0.85rem; margin: 0.35rem 0 0; }
  .hint.warn { color: var(--danger); }
  textarea { min-height: 18rem; }
  .big { margin-top: 1.5rem; padding: 0.75rem 1.6rem; font-size: 1.05rem; }
</style>
