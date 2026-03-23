<script lang="ts">
  import { onMount } from "svelte";
  import type { DomainConfig, FetchedTable } from "$lib/types";
  import { fetchDomainTables, autoAggregate, GEO_LAYERS } from "$lib/api";
  import KpiCard from "./KpiCard.svelte";
  import ChartCard from "./ChartCard.svelte";
  import DataPreview from "./DataPreview.svelte";
  import Loading from "./Loading.svelte";
  import ChoroplethMap from "./ChoroplethMap.svelte";

  interface Props {
    domain: DomainConfig;
  }

  let { domain }: Props = $props();

  let tables = $state<FetchedTable[] | null>(null);
  let loading = $state(true);
  let error = $state<string | null>(null);

  let loaded = $derived(tables?.filter((t) => t.rows.length > 0) ?? []);
  let failed = $derived(tables?.filter((t) => t.error) ?? []);
  let hasGeoLayers = $derived(GEO_LAYERS.some((l) => l.domain === domain.id));

  async function loadDomain() {
    loading = true;
    error = null;
    tables = null;

    try {
      tables = await fetchDomainTables(domain.tables);
    } catch (err) {
      error = String(err);
    } finally {
      loading = false;
    }
  }

  onMount(() => {
    loadDomain();
  });

  $effect(() => {
    // Reload when domain changes
    void domain.id;
    loadDomain();
  });
</script>

{#if loading}
  <Loading />
{:else if error}
  <div class="rounded-lg bg-red-50 p-6 text-red-700">
    <p class="font-semibold">Error al cargar datos</p>
    <p class="mt-1 text-sm">{error}</p>
  </div>
{:else if tables}
  <div class="space-y-6">
    <!-- Título -->
    <div>
      <h1 class="text-2xl font-bold text-slate-900">{domain.name}</h1>
      <p class="mt-1 text-sm text-slate-500">{domain.description}</p>
    </div>

    <!-- KPIs por tabla -->
    <div class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {#each tables as t}
        <KpiCard
          title={t.config.label}
          value={t.error ? "—" : t.rows.length.toLocaleString()}
          subtitle={t.error
            ? "Error al consultar"
            : `${t.columns.length} columnas`}
          color={t.error ? "#ef4444" : domain.color}
        />
      {/each}
    </div>

    <!-- Errores si hay -->
    {#if failed.length > 0}
      <div class="rounded-lg bg-amber-50 p-4 text-sm text-amber-800">
        ⚠ {failed.length} tabla(s) no se pudieron cargar: {failed
          .map((f) => f.config.label)
          .join(", ")}
      </div>
    {/if}

    <!-- Charts auto-generados por cada tabla cargada -->
    {#each loaded as t}
      {@const aggs = autoAggregate(t.rows)}
      {#if aggs.length > 0}
        <section>
          <h2 class="mb-3 text-lg font-semibold text-slate-800">
            {t.config.label}
          </h2>
          <div class="grid gap-4 md:grid-cols-2">
            {#each aggs as a}
              <ChartCard
                title={a.label}
                type={a.type}
                data={a.data}
                color={domain.color}
              />
            {/each}
          </div>
        </section>
      {/if}
    {/each}

    <!-- Mapa coroplético si hay capas geográficas -->
    {#if hasGeoLayers}
      <section>
        <h2 class="mb-3 text-lg font-semibold text-slate-800">
          Distribución territorial
        </h2>
        <ChoroplethMap defaultDomain={domain.id} />
      </section>
    {/if}

    <!-- Tabla de datos primera tabla con datos -->
    {#if loaded[0]}
      <DataPreview table={loaded[0]} />
    {/if}
  </div>
{/if}
