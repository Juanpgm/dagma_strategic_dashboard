<script lang="ts">
  import { page } from "$app/state";
  import { getDomain } from "$lib/domains";
  import DomainPage from "$lib/components/DomainPage.svelte";
  import { goto } from "$app/navigation";

  let domainId = $derived(page.params.domain ?? "");
  let domain = $derived(getDomain(domainId));

  $effect(() => {
    if (!domain) goto("/");
  });
</script>

{#if domain}
  <DomainPage {domain} />
{/if}
