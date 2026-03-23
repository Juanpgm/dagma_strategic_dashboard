<script lang="ts">
  import { DOMAINS } from "$lib/domains";
  import { GEO_LAYERS } from "$lib/api";
  import KpiCard from "$lib/components/KpiCard.svelte";
  import ChoroplethMap from "$lib/components/ChoroplethMap.svelte";

  const totalTables = DOMAINS.reduce((s, d) => s + d.tables.length, 0);
  let darkMap = $state(false);
</script>

<div class="space-y-8">
  <!-- Header -->
  <div>
    <h1 class="text-2xl font-bold text-slate-900">Panorama General</h1>
    <p class="text-sm text-slate-500">
      Resumen ejecutivo de las fuentes de información ambiental DAGMA
    </p>
  </div>

  <!-- KPIs representativos -->
  <div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
    <KpiCard
      title="Dominios"
      value={DOMAINS.length}
      subtitle="Áreas temáticas"
      color="#8b5cf6"
    />
    <KpiCard
      title="Tablas"
      value={totalTables}
      subtitle="Fuentes de datos"
      color="#0284c7"
    />
    <KpiCard
      title="Capas geográficas"
      value={GEO_LAYERS.length}
      subtitle="Datos con coordenadas"
      color="#10b981"
    />
    <KpiCard
      title="Bases de datos"
      value={2}
      subtitle="CMUA + RCD"
      color="#f59e0b"
    />
  </div>

  <!-- Map controls -->
  <div class="flex flex-wrap items-center justify-end gap-3">
    <button
      onclick={() => (darkMap = !darkMap)}
      class="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition {darkMap
        ? 'border-slate-600 bg-slate-800 text-slate-200'
        : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'}"
    >
      {darkMap ? "☀️ Modo claro" : "🌙 Modo oscuro"}
    </button>
  </div>

  <!-- Map section with dark wrapper -->
  <div class="rounded-xl transition-colors {darkMap ? 'bg-slate-900 p-4' : ''}">
    <ChoroplethMap dark={darkMap} />
  </div>

  <!-- Cards de dominios -->
  <div>
    <h2 class="mb-4 text-lg font-semibold text-slate-800">
      Dominios de información
    </h2>
    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {#each DOMAINS as d}
        <a
          href="/{d.id}"
          class="group rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
        >
          <div class="mb-2 flex items-center gap-2">
            <span
              class="inline-block h-3 w-3 rounded-full"
              style="background-color: {d.color}"
            ></span>
            <span
              class="font-semibold text-slate-900 group-hover:text-dagma-600"
              >{d.shortName}</span
            >
          </div>
          <p class="text-xs text-slate-500">{d.description}</p>
          <p class="mt-2 text-xs font-medium text-slate-400">
            {d.tables.length} tablas configuradas →
          </p>
        </a>
      {/each}
    </div>
  </div>
</div>
