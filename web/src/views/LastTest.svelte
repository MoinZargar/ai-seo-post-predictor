<script lang="ts">
  import { api, errorMessage } from '../lib/api';
  import { link } from '../lib/router.svelte';
  import TestResult from './TestResult.svelte';

  let id = $state<string | null>(null);
  let error = $state('');
  let empty = $state(false);

  $effect(() => {
    api
      .latest()
      .then((r) => (id = r.id))
      .catch((e) => {
        if (e && typeof e === 'object' && 'status' in e && (e as { status: number }).status === 404) empty = true;
        else error = errorMessage(e);
      });
  });
</script>

{#if empty}
  <p class="muted">No tests yet. <a href="/new" onclick={link}>Run the first one</a>.</p>
{:else if error}
  <p class="error">{error}</p>
{:else if !id}
  <p class="muted">Loading…</p>
{:else}
  {#key id}<TestResult {id} />{/key}
{/if}
