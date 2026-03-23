<script lang="ts">
  import Sidebar from "$lib/components/Sidebar.svelte";
  import "../app.css";

  let { children } = $props();
</script>

<svelte:head>
  <title>DAGMA Dashboard</title>
  <meta
    name="description"
    content="Dashboard ejecutivo del Departamento Administrativo del Medio Ambiente – Cali"
  />
</svelte:head>

<Sidebar />
<main class="ml-56 min-h-screen p-6 lg:ml-60 lg:p-8">
  {@render children()}
</main>
