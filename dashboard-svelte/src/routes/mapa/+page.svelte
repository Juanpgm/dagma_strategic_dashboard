<script lang="ts">
  import { onMount } from "svelte";
  import { goto } from "$app/navigation";
  onMount(() => goto("/", { replaceState: true }));
</script>

<p class="p-8 text-sm text-slate-400">Redirigiendo a Panorama…</p>
