<script lang="ts">
  import { onMount } from "svelte";
  import type { MapMarker } from "$lib/types";
  import { GEO_LAYERS, fetchGeoMarkers } from "$lib/api";
  import MapView from "./MapView.svelte";
  import Loading from "./Loading.svelte";

  interface Props {
    dark?: boolean;
  }

  let { dark = false }: Props = $props();

  let allMarkers = $state<MapMarker[]>([]);
  let loading = $state(true);
  let activeLayers = $state(new Set(GEO_LAYERS.map((l) => l.table)));
  let selectedMarker = $state<MapMarker | null>(null);

  let filteredMarkers = $derived(
    allMarkers.filter((m) => {
      const layer = GEO_LAYERS.find(
        (l) => l.domain === m.domain && l.label === m.label,
      );
      return layer ? activeLayers.has(layer.table) : true;
    }),
  );

  let layerStats = $derived(() => {
    const stats: {
      table: string;
      label: string;
      color: string;
      count: number;
      active: boolean;
    }[] = [];
    for (const layer of GEO_LAYERS) {
      const count = allMarkers.filter(
        (m) => m.domain === layer.domain && m.label === layer.label,
      ).length;
      stats.push({
        table: layer.table,
        label: layer.label,
        color: layer.color,
        count,
        active: activeLayers.has(layer.table),
      });
    }
    return stats;
  });

  function toggleLayer(table: string) {
    const next = new Set(activeLayers);
    if (next.has(table)) next.delete(table);
    else next.add(table);
    activeLayers = next;
  }

  function toggleAll() {
    if (activeLayers.size === GEO_LAYERS.length) {
      activeLayers = new Set();
    } else {
      activeLayers = new Set(GEO_LAYERS.map((l) => l.table));
    }
  }

  function soloLayer(table: string) {
    activeLayers = new Set([table]);
  }

  function handleMarkerClick(marker: MapMarker) {
    selectedMarker = marker;
  }

  onMount(async () => {
    try {
      allMarkers = await fetchGeoMarkers();
    } catch {
      /* silently fail */
    } finally {
      loading = false;
    }
  });
</script>

{#if loading}
  <Loading text="Cargando datos georreferenciados…" />
{:else}
  <div class="flex flex-col gap-4">
    <!-- Header row -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2
          class="text-lg font-bold {dark ? 'text-slate-100' : 'text-slate-900'}"
        >
          Mapa ambiental interactivo
        </h2>
        <p class="text-xs {dark ? 'text-slate-400' : 'text-slate-500'}">
          {filteredMarkers.length} de {allMarkers.length} puntos visibles · {activeLayers.size}
          capas activas
        </p>
      </div>
      <button
        onclick={toggleAll}
        class="rounded-md border px-3 py-1.5 text-xs font-medium transition {dark
          ? 'border-slate-600 bg-slate-700 text-slate-300 hover:bg-slate-600'
          : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'}"
      >
        {activeLayers.size === GEO_LAYERS.length
          ? "Ocultar todas"
          : "Mostrar todas"}
      </button>
    </div>

    <!-- Layer chips -->
    <div class="flex flex-wrap gap-2">
      {#each layerStats() as layer}
        <button
          onclick={() => toggleLayer(layer.table)}
          ondblclick={() => soloLayer(layer.table)}
          class="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition {layer.active
            ? 'border-transparent text-white shadow-sm'
            : dark
              ? 'border-slate-600 bg-slate-700 text-slate-400'
              : 'border-slate-200 bg-white text-slate-400'}"
          style={layer.active ? `background-color: ${layer.color}` : ""}
          title="Clic: alternar · Doble clic: solo esta capa"
        >
          <span
            class="inline-block h-2 w-2 rounded-full {layer.active
              ? 'bg-white/60'
              : ''}"
            style={!layer.active ? `background-color: ${layer.color}` : ""}
          ></span>
          {layer.label}
          <span
            class="ml-0.5 rounded-full px-1.5 py-0.5 text-[10px] {layer.active
              ? 'bg-white/20'
              : 'bg-slate-100'}"
          >
            {layer.count}
          </span>
        </button>
      {/each}
    </div>

    <!-- Map + sidebar layout -->
    <div class="grid gap-4 lg:grid-cols-[1fr_300px]">
      <!-- Map -->
      <MapView
        markers={filteredMarkers}
        height="calc(100vh - 340px)"
        {dark}
        onMarkerClick={handleMarkerClick}
      />

      <!-- Side panel -->
      <div class="flex flex-col gap-3">
        <!-- Stats cards -->
        <div
          class="rounded-lg border p-4 shadow-sm {dark
            ? 'border-slate-700 bg-slate-800'
            : 'border-slate-200 bg-white'}"
        >
          <h3
            class="mb-3 text-xs font-semibold uppercase tracking-wider {dark
              ? 'text-slate-400'
              : 'text-slate-500'}"
          >
            Resumen por capa
          </h3>
          <div class="space-y-2">
            {#each layerStats() as layer}
              <div class="flex items-center gap-2">
                <span
                  class="inline-block h-3 w-3 shrink-0 rounded-full"
                  style="background-color: {layer.color}"
                ></span>
                <span
                  class="flex-1 truncate text-sm {dark
                    ? 'text-slate-300'
                    : 'text-slate-700'}"
                >
                  {layer.label}
                </span>
                <span
                  class="text-sm font-semibold {dark
                    ? 'text-slate-100'
                    : 'text-slate-900'}"
                >
                  {layer.count}
                </span>
              </div>
            {/each}
            <div
              class="mt-2 flex items-center gap-2 border-t pt-2 {dark
                ? 'border-slate-700'
                : 'border-slate-100'}"
            >
              <span
                class="flex-1 text-sm font-semibold {dark
                  ? 'text-slate-300'
                  : 'text-slate-700'}"
              >
                Total
              </span>
              <span
                class="text-sm font-bold {dark
                  ? 'text-slate-100'
                  : 'text-slate-900'}"
              >
                {allMarkers.length}
              </span>
            </div>
          </div>
        </div>

        <!-- Selected marker detail -->
        <div
          class="rounded-lg border p-4 shadow-sm {dark
            ? 'border-slate-700 bg-slate-800'
            : 'border-slate-200 bg-white'}"
        >
          <h3
            class="mb-3 text-xs font-semibold uppercase tracking-wider {dark
              ? 'text-slate-400'
              : 'text-slate-500'}"
          >
            Detalle seleccionado
          </h3>
          {#if selectedMarker}
            <div class="space-y-1.5">
              <div class="flex items-center gap-2">
                <span
                  class="inline-block h-2.5 w-2.5 rounded-full"
                  style="background-color: {selectedMarker.color}"
                ></span>
                <span
                  class="text-sm font-semibold {dark
                    ? 'text-slate-200'
                    : 'text-slate-800'}"
                >
                  {selectedMarker.label}
                </span>
              </div>
              <div class="text-xs {dark ? 'text-slate-400' : 'text-slate-500'}">
                {selectedMarker.lat.toFixed(5)}, {selectedMarker.lng.toFixed(5)}
              </div>
              <div
                class="prose-xs mt-2 text-xs {dark
                  ? 'text-slate-300'
                  : 'text-slate-600'}"
              >
                {@html selectedMarker.popup}
              </div>
            </div>
          {:else}
            <p class="text-xs {dark ? 'text-slate-500' : 'text-slate-400'}">
              Haz clic en un punto del mapa para ver sus detalles aquí.
            </p>
          {/if}
        </div>

        <!-- Quick navigation -->
        <div
          class="rounded-lg border p-4 shadow-sm {dark
            ? 'border-slate-700 bg-slate-800'
            : 'border-slate-200 bg-white'}"
        >
          <h3
            class="mb-3 text-xs font-semibold uppercase tracking-wider {dark
              ? 'text-slate-400'
              : 'text-slate-500'}"
          >
            Ir a dominio
          </h3>
          <div class="flex flex-wrap gap-1.5">
            {#each GEO_LAYERS as layer}
              <a
                href="/{layer.domain}"
                class="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs transition {dark
                  ? 'border-slate-600 text-slate-300 hover:bg-slate-700'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'}"
              >
                <span
                  class="inline-block h-2 w-2 rounded-full"
                  style="background-color: {layer.color}"
                ></span>
                {layer.label.split(" ")[0]}
              </a>
            {/each}
          </div>
        </div>
      </div>
    </div>
  </div>
{/if}
