<script lang="ts">
  import { onMount, tick, untrack } from "svelte";
  import type { MapMarker } from "$lib/types";
  import {
    fetchDomainChoropleth,
    getBasemap,
    GEO_LAYERS,
    type GeoAggregateResult,
  } from "$lib/api";
  import { DOMAINS } from "$lib/domains";
  import {
    choroplethFromProperty,
    choroplethColor,
    COLOR_SCALE,
    type ChoroplethEntry,
  } from "$lib/geo";
  import Loading from "./Loading.svelte";

  type BasemapView = "comunas" | "barrios";
  type DataSource = "territorio" | string;

  interface Props {
    dark?: boolean;
    defaultDomain?: string;
  }

  let { dark = false, defaultDomain }: Props = $props();
  const initialDomain = untrack(() => defaultDomain);

  const TILES_LIGHT =
    "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png";
  const TILES_DARK =
    "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png";
  const ATTR =
    '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/">CARTO</a>';

  /* ── Cali fixed view ──────────────────────────── */
  const CALI_CENTER: [number, number] = [3.4216, -76.5205];
  const CALI_ZOOM = 11;
  const CALI_BOUNDS: [[number, number], [number, number]] = [
    [2.95, -77.0],
    [3.72, -76.1],
  ];

  /* ── Domain data sources ──────────────────────── */
  const geoDomains: { id: string; name: string; color: string }[] = [];
  {
    const seen = new Set<string>();
    for (const layer of GEO_LAYERS) {
      if (seen.has(layer.domain)) continue;
      seen.add(layer.domain);
      const dom = DOMAINS.find((d) => d.id === layer.domain);
      geoDomains.push({
        id: layer.domain,
        name: dom?.shortName ?? layer.domain,
        color: dom?.color ?? layer.color,
      });
    }
  }

  /* ── State ────────────────────────────────────── */

  let loading = $state(true);
  let domainLoading = $state(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let comunasGeo = $state<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let barriosGeo = $state<any>(null);
  let activeView = $state<BasemapView>("comunas");
  let showPoints = $state(initialDomain != null);
  let dataSource = $state<DataSource>(initialDomain ?? "territorio");
  let ready = $state(false);

  // Server-aggregated results per domain+basemap
  let domainChoropleth = $state<ChoroplethEntry[]>([]);
  let domainMarkers = $state<MapMarker[]>([]);
  let domainError = $state<string | null>(null);

  // Cache to avoid re-fetching the same domain+basemap
  const aggregateCache = new Map<string, GeoAggregateResult>();

  let container = $state<HTMLDivElement | null>(null);
  let map: L.Map | null = null;
  let geoJsonLayer: L.GeoJSON | null = null;
  let markerLayer: L.LayerGroup | null = null;
  let tileLayer: L.TileLayer | null = null;
  let L: typeof import("leaflet") | null = null;

  /* ── Fetch domain aggregation from server ─────── */

  async function loadDomainData(domain: string, basemap: BasemapView) {
    const cacheKey = `${domain}:${basemap}`;
    const cached = aggregateCache.get(cacheKey);
    if (cached) {
      domainChoropleth = cached.choropleth;
      domainMarkers = cached.markers;
      domainError = null;
      return;
    }

    domainLoading = true;
    domainError = null;
    try {
      const result = await fetchDomainChoropleth(domain, basemap);
      aggregateCache.set(cacheKey, result);
      domainChoropleth = result.choropleth;
      domainMarkers = result.markers;
    } catch (err) {
      domainError = String(err);
      domainChoropleth = [];
      domainMarkers = [];
    } finally {
      domainLoading = false;
    }
  }

  /* ── Derived ──────────────────────────────────── */

  let isTerritorio = $derived(dataSource === "territorio");
  let unitLabel = $derived(isTerritorio ? "ha" : "registros");

  let activeMarkers = $derived(isTerritorio ? [] : domainMarkers);

  let choropleth = $derived.by(() => {
    if (!isTerritorio) return domainChoropleth;
    const geo = activeView === "comunas" ? comunasGeo : barriosGeo;
    if (!geo) return [] as ChoroplethEntry[];
    const key =
      activeView === "comunas" ? "comuna_corregimiento" : "barrio_vereda";
    return choroplethFromProperty(geo, key);
  });

  let maxCount = $derived(Math.max(...choropleth.map((c) => c.count), 1));

  let ranked = $derived(
    [...choropleth]
      .filter((c) => c.count > 0)
      .sort((a, b) => b.count - a.count),
  );

  let totalValue = $derived(choropleth.reduce((s, c) => s + c.count, 0));

  let headerTitle = $derived(
    isTerritorio
      ? "Distribución territorial"
      : `Distribución — ${geoDomains.find((d) => d.id === dataSource)?.name ?? dataSource}`,
  );

  /* ── Trigger server fetch when domain/basemap changes ─ */

  $effect(() => {
    if (isTerritorio) return;
    loadDomainData(dataSource, activeView);
  });

  /* ── Leaflet sync ─────────────────────────────── */

  $effect(() => {
    if (!ready || !map || !L) return;
    const geo = activeView === "comunas" ? comunasGeo : barriosGeo;
    const propKey =
      activeView === "comunas" ? "comuna_corregimiento" : "barrio_vereda";
    if (!geo) return;

    if (geoJsonLayer) map.removeLayer(geoJsonLayer);

    const countMap = new Map<string, number>();
    for (const entry of choropleth) countMap.set(entry.name, entry.count);
    const max = maxCount;
    const unit = unitLabel;
    const leaflet = L;
    const currentGeoRef = { layer: null as L.GeoJSON | null };

    const geoClone = JSON.parse(JSON.stringify(geo));
    currentGeoRef.layer = leaflet.geoJSON(geoClone, {
      style: (feature: any) => {
        const name = feature?.properties?.[propKey] ?? "";
        const count = countMap.get(name) || 0;
        return {
          fillColor: choroplethColor(count, max),
          weight: 1.2,
          opacity: 1,
          color: dark ? "#555" : "#888",
          fillOpacity: 0.7,
        };
      },
      onEachFeature: (feature: any, layer: any) => {
        const name = feature.properties?.[propKey] ?? "";
        const count = countMap.get(name) || 0;
        layer.bindPopup(
          `<div class="text-sm"><strong>${leaflet.Util.template("{n}", { n: name })}</strong><br/>${count} ${unit}</div>`,
        );
        layer.on("mouseover", (e: any) => {
          e.target.setStyle({
            weight: 3,
            color: dark ? "#ccc" : "#333",
            fillOpacity: 0.85,
          });
        });
        layer.on("mouseout", (e: any) => {
          currentGeoRef.layer?.resetStyle(e.target);
        });
      },
    });

    currentGeoRef.layer.addTo(map);
    geoJsonLayer = currentGeoRef.layer;

    if (markerLayer) markerLayer.eachLayer((l: any) => l.bringToFront?.());
  });

  $effect(() => {
    if (!ready || !map || !L || !markerLayer) return;
    markerLayer.clearLayers();
    if (!showPoints) return;

    const leaflet = L;
    for (const m of activeMarkers) {
      leaflet
        .circleMarker([m.lat, m.lng], {
          radius: 4,
          fillColor: m.color,
          color: "#fff",
          weight: 1,
          fillOpacity: 0.8,
        })
        .bindPopup(m.popup)
        .addTo(markerLayer);
    }
  });

  /* ── Init ──────────────────────────────────────── */

  onMount(() => {
    let mounted = true;

    (async () => {
      const [leaflet, dataResult] = await Promise.all([
        import("leaflet"),
        Promise.all([
          getBasemap("comunas_corregimientos.geojson"),
          getBasemap("barrios_veredas.geojson"),
        ]).catch(() => [null, null] as const),
      ]);

      if (!mounted) return;

      comunasGeo = dataResult[0];
      barriosGeo = dataResult[1];

      L = leaflet.default ?? leaflet;

      if (!document.querySelector('link[href*="leaflet"]')) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        document.head.appendChild(link);
      }

      // Set loading=false so the container div renders, then wait for DOM
      loading = false;
      await tick();
      if (!mounted || !container) return;

      map = L.map(container, {
        center: CALI_CENTER,
        zoom: CALI_ZOOM,
        minZoom: 9,
        maxZoom: 18,
        maxBounds: L.latLngBounds(CALI_BOUNDS[0], CALI_BOUNDS[1]),
        maxBoundsViscosity: 0.8,
        inertia: true,
        inertiaDeceleration: 2000,
        inertiaMaxSpeed: 1500,
        easeLinearity: 0.25,
        worldCopyJump: false,
        bounceAtZoomLimits: false,
        wheelDebounceTime: 40,
        wheelPxPerZoomLevel: 80,
        zoomSnap: 0.25,
        zoomDelta: 0.5,
        tapTolerance: 15,
      });

      tileLayer = L.tileLayer(dark ? TILES_DARK : TILES_LIGHT, {
        attribution: ATTR,
        maxZoom: 18,
      }).addTo(map);

      markerLayer = L.layerGroup().addTo(map);

      ready = true;
    })();

    return () => {
      mounted = false;
      map?.remove();
    };
  });

  /* ── Tile swap on dark change ─────────────────── */
  $effect(() => {
    if (!tileLayer) return;
    tileLayer.setUrl(dark ? TILES_DARK : TILES_LIGHT);
  });
</script>

{#if loading}
  <Loading text="Cargando mapa coroplético…" />
{:else}
  <div class="flex flex-col gap-4">
    <!-- Header -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2
          class="text-lg font-bold {dark ? 'text-slate-100' : 'text-slate-900'}"
        >
          {headerTitle}
        </h2>
        <p class="text-xs {dark ? 'text-slate-400' : 'text-slate-500'}">
          {totalValue.toLocaleString()}
          {unitLabel} totales · {ranked.length}
          áreas
        </p>
      </div>
    </div>

    <!-- Data source + view controls -->
    <div class="flex flex-wrap items-center gap-2">
      <span
        class="text-xs font-medium {dark ? 'text-slate-400' : 'text-slate-500'}"
        >Datos:</span
      >
      <button
        onclick={() => (dataSource = "territorio")}
        class="rounded-full px-3 py-1 text-xs font-medium transition {dataSource ===
        'territorio'
          ? 'bg-emerald-600 text-white shadow-sm'
          : dark
            ? 'border border-slate-600 bg-slate-700 text-slate-300 hover:bg-slate-600'
            : 'border border-slate-300 bg-white text-slate-600 hover:bg-slate-50'}"
      >
        Territorio
      </button>
      {#each geoDomains as gd}
        <button
          onclick={() => (dataSource = gd.id)}
          class="rounded-full px-3 py-1 text-xs font-medium transition {dataSource ===
          gd.id
            ? 'text-white shadow-sm'
            : dark
              ? 'border border-slate-600 bg-slate-700 text-slate-300 hover:bg-slate-600'
              : 'border border-slate-300 bg-white text-slate-600 hover:bg-slate-50'}"
          style={dataSource === gd.id ? `background-color: ${gd.color}` : ""}
        >
          {gd.name}
        </button>
      {/each}

      <span class="mx-1 {dark ? 'text-slate-700' : 'text-slate-300'}">|</span>

      <button
        onclick={() => (activeView = "comunas")}
        class="rounded-md px-3 py-1.5 text-xs font-medium transition {activeView ===
        'comunas'
          ? 'bg-emerald-600 text-white shadow-sm'
          : dark
            ? 'border border-slate-600 bg-slate-700 text-slate-300 hover:bg-slate-600'
            : 'border border-slate-300 bg-white text-slate-600 hover:bg-slate-50'}"
      >
        Comunas
      </button>
      <button
        onclick={() => (activeView = "barrios")}
        class="rounded-md px-3 py-1.5 text-xs font-medium transition {activeView ===
        'barrios'
          ? 'bg-emerald-600 text-white shadow-sm'
          : dark
            ? 'border border-slate-600 bg-slate-700 text-slate-300 hover:bg-slate-600'
            : 'border border-slate-300 bg-white text-slate-600 hover:bg-slate-50'}"
      >
        Barrios
      </button>
      <button
        onclick={() => (showPoints = !showPoints)}
        class="rounded-md border px-3 py-1.5 text-xs font-medium transition {showPoints
          ? dark
            ? 'border-sky-400 bg-sky-900/40 text-sky-300'
            : 'border-sky-500 bg-sky-50 text-sky-700'
          : dark
            ? 'border-slate-600 bg-slate-700 text-slate-300 hover:bg-slate-600'
            : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'}"
      >
        {showPoints ? "Ocultar" : "Mostrar"} puntos{#if !isTerritorio}&nbsp;({activeMarkers.length}){/if}
      </button>
    </div>

    <!-- Banner de estado para datos de dominio -->
    {#if !isTerritorio && domainLoading}
      <div
        class="flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm {dark
          ? 'border-sky-800 bg-sky-900/40 text-sky-300'
          : 'border-sky-200 bg-sky-50 text-sky-700'}"
      >
        <svg class="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none"
          ><circle
            class="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            stroke-width="4"
          /><path
            class="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
          /></svg
        >
        Agregando datos en servidor…
      </div>
    {:else if !isTerritorio && domainError}
      <div
        class="rounded-lg border px-4 py-2.5 text-sm {dark
          ? 'border-amber-800 bg-amber-900/40 text-amber-300'
          : 'border-amber-200 bg-amber-50 text-amber-700'}"
      >
        Error al obtener datos: {domainError}
      </div>
    {:else if !isTerritorio && activeMarkers.length === 0 && domainChoropleth.length > 0}
      <div
        class="rounded-lg border px-4 py-2.5 text-sm {dark
          ? 'border-amber-800 bg-amber-900/40 text-amber-300'
          : 'border-amber-200 bg-amber-50 text-amber-700'}"
      >
        Este dominio no tiene registros georreferenciados.
      </div>
    {:else if !isTerritorio && activeMarkers.length > 0}
      <div
        class="rounded-lg border px-4 py-2.5 text-sm {dark
          ? 'border-emerald-800 bg-emerald-900/30 text-emerald-300'
          : 'border-emerald-200 bg-emerald-50 text-emerald-700'}"
      >
        {activeMarkers.length} puntos distribuidos en {ranked.length} zonas (agregado
        en servidor)
      </div>
    {/if}

    <!-- Map + sidebar -->
    <div class="grid gap-4 lg:grid-cols-[1fr_300px]">
      <!-- Map container -->
      <div
        bind:this={container}
        class="w-full rounded-lg border shadow-sm {dark
          ? 'border-slate-700'
          : 'border-slate-200'}"
        style="height: calc(100vh - 380px); min-height: 400px;"
      ></div>

      <!-- Sidebar -->
      <div class="flex flex-col gap-3">
        <!-- Color scale legend -->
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
            Escala de color
          </h3>
          <div class="flex items-center gap-1">
            <span
              class="text-[10px] {dark ? 'text-slate-500' : 'text-slate-400'}"
              >0</span
            >
            {#each COLOR_SCALE as c}
              <span
                class="h-4 flex-1 first:rounded-l last:rounded-r"
                style="background-color: {c}"
              ></span>
            {/each}
            <span
              class="text-[10px] {dark ? 'text-slate-500' : 'text-slate-400'}"
              >{maxCount}</span
            >
          </div>
          <p
            class="mt-1 text-[10px] {dark
              ? 'text-slate-500'
              : 'text-slate-400'}"
          >
            {isTerritorio
              ? "Superficie (hectáreas)"
              : "Concentración (registros)"}
          </p>
        </div>

        <!-- Area summary -->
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
            {isTerritorio ? "Resumen territorial" : "Resumen por zona"}
          </h3>
          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-sm {dark ? 'text-slate-300' : 'text-slate-700'}"
                >Polígonos</span
              >
              <span
                class="text-sm font-semibold {dark
                  ? 'text-slate-100'
                  : 'text-slate-900'}">{choropleth.length}</span
              >
            </div>
            <div class="flex items-center justify-between">
              <span class="text-sm {dark ? 'text-slate-300' : 'text-slate-700'}"
                >{isTerritorio ? "Superficie total" : "Total registros"}</span
              >
              <span
                class="text-sm font-semibold {dark
                  ? 'text-slate-100'
                  : 'text-slate-900'}"
                >{totalValue.toLocaleString()} {unitLabel}</span
              >
            </div>
            <div class="flex items-center justify-between">
              <span class="text-sm {dark ? 'text-slate-300' : 'text-slate-700'}"
                >{isTerritorio ? "Mayor área" : "Mayor concentración"}</span
              >
              <span
                class="text-sm font-semibold {dark
                  ? 'text-slate-100'
                  : 'text-slate-900'}">{ranked[0]?.name ?? "—"}</span
              >
            </div>
          </div>
        </div>

        <!-- Ranking -->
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
            {activeView === "comunas"
              ? "Comunas / Corregimientos"
              : "Barrios / Veredas"} por {isTerritorio
              ? "superficie"
              : "concentración"}
          </h3>
          <div class="max-h-[280px] space-y-1.5 overflow-y-auto">
            {#each ranked.slice(0, 15) as entry, i}
              <div class="flex items-center gap-2">
                <span
                  class="w-5 shrink-0 text-right text-[10px] font-bold {dark
                    ? 'text-slate-500'
                    : 'text-slate-400'}">{i + 1}</span
                >
                <div class="min-w-0 flex-1">
                  <div class="flex items-center justify-between gap-1">
                    <span
                      class="truncate text-xs {dark
                        ? 'text-slate-300'
                        : 'text-slate-700'}">{entry.name}</span
                    >
                    <span
                      class="shrink-0 text-xs font-semibold {dark
                        ? 'text-slate-100'
                        : 'text-slate-900'}"
                      >{entry.count.toLocaleString()} {unitLabel}</span
                    >
                  </div>
                  <div
                    class="mt-0.5 h-1 rounded-full {dark
                      ? 'bg-slate-700'
                      : 'bg-slate-100'}"
                  >
                    <div
                      class="h-1 rounded-full bg-emerald-500"
                      style="width: {(entry.count / maxCount) * 100}%"
                    ></div>
                  </div>
                </div>
              </div>
            {/each}
            {#if ranked.length === 0}
              <p class="text-xs {dark ? 'text-slate-500' : 'text-slate-400'}">
                Sin datos territoriales
              </p>
            {/if}
          </div>
        </div>
      </div>
    </div>
  </div>
{/if}
