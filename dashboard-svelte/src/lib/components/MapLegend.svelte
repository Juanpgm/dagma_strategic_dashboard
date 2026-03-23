<script lang="ts">
  import type { GeoLayerConfig } from "$lib/types";

  interface Props {
    layers: GeoLayerConfig[];
    activeLayers: Set<string>;
    onToggle: (table: string) => void;
    counts: Record<string, number>;
  }

  let { layers, activeLayers, onToggle, counts }: Props = $props();
</script>

<div
  class="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
>
  <h3 class="mb-3 text-sm font-semibold text-slate-700">Capas geográficas</h3>
  <div class="space-y-2">
    {#each layers as layer}
      <label class="flex cursor-pointer items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={activeLayers.has(layer.table)}
          onchange={() => onToggle(layer.table)}
          class="h-4 w-4 rounded border-slate-300"
        />
        <span
          class="inline-block h-3 w-3 rounded-full"
          style="background-color: {layer.color}"
        ></span>
        <span class="text-slate-700">{layer.label}</span>
        <span class="ml-auto text-xs text-slate-400">
          {counts[layer.table] ?? 0}
        </span>
      </label>
    {/each}
  </div>
</div>
