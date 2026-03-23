<script lang="ts">
  import { onMount } from "svelte";
  import type { MapMarker } from "$lib/types";

  interface Props {
    markers: MapMarker[];
    height?: string;
    center?: [number, number];
    zoom?: number;
    dark?: boolean;
    onMarkerClick?: (marker: MapMarker) => void;
  }

  const TILES_LIGHT =
    "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png";
  const TILES_DARK =
    "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png";
  const ATTR =
    '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/">CARTO</a>';

  let {
    markers,
    height = "500px",
    center = [3.4516, -76.532],
    zoom = 13,
    dark = false,
    onMarkerClick,
  }: Props = $props();

  let container: HTMLDivElement;
  let map: L.Map | null = null;
  let layerGroup: L.LayerGroup | null = null;
  let tileLayer: L.TileLayer | null = null;
  let L: typeof import("leaflet") | null = null;

  function syncMarkers() {
    if (!map || !L || !layerGroup) return;
    layerGroup.clearLayers();

    for (const m of markers) {
      const circle = L.circleMarker([m.lat, m.lng], {
        radius: 4,
        fillColor: m.color,
        color: "#fff",
        weight: 1,
        opacity: 1,
        fillOpacity: 0.8,
      });
      circle.bindPopup(m.popup);
      if (onMarkerClick) {
        circle.on("click", () => onMarkerClick(m));
      }
      circle.addTo(layerGroup);
    }

    if (markers.length > 0) {
      const bounds = L.latLngBounds(markers.map((m) => [m.lat, m.lng]));
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
    }
  }

  onMount(() => {
    let mounted = true;

    (async () => {
      const leaflet = await import("leaflet");
      if (!mounted) return;
      L = leaflet.default ?? leaflet;

      if (!document.querySelector('link[href*="leaflet"]')) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        document.head.appendChild(link);
      }

      map = L.map(container, {
        center,
        zoom,
        inertia: true,
        inertiaDeceleration: 2000,
        inertiaMaxSpeed: 1500,
        easeLinearity: 0.25,
        bounceAtZoomLimits: false,
        wheelDebounceTime: 40,
        wheelPxPerZoomLevel: 80,
        zoomSnap: 0.25,
        zoomDelta: 0.5,
        tapTolerance: 15,
      });

      tileLayer = L.tileLayer(dark ? TILES_DARK : TILES_LIGHT, {
        attribution: ATTR,
        maxZoom: 19,
      }).addTo(map);

      layerGroup = L.layerGroup().addTo(map);
      syncMarkers();
    })();

    return () => {
      mounted = false;
      map?.remove();
    };
  });

  $effect(() => {
    void markers.length;
    void dark;
    syncMarkers();
  });

  $effect(() => {
    if (!map || !L || !tileLayer) return;
    const url = dark ? TILES_DARK : TILES_LIGHT;
    tileLayer.setUrl(url);
  });
</script>

<div
  bind:this={container}
  class="w-full rounded-lg border shadow-sm {dark
    ? 'border-slate-700'
    : 'border-slate-200'}"
  style="height: {height}; min-height: 300px;"
></div>
