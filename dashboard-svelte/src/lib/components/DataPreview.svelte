<script lang="ts">
  import type { FetchedTable } from "$lib/types";

  interface Props {
    table: FetchedTable;
  }

  let { table }: Props = $props();
  let expanded = $state(false);

  let visibleCols = $derived(table.columns.slice(0, 8));
  let rows = $derived(
    expanded ? table.rows.slice(0, 100) : table.rows.slice(0, 10),
  );
</script>

<section>
  <div class="mb-2 flex items-center justify-between">
    <h2 class="text-lg font-semibold text-slate-800">
      Datos: {table.config.label}
    </h2>
    <button
      onclick={() => (expanded = !expanded)}
      class="rounded-md bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200"
    >
      {expanded ? "Ver menos" : "Ver más"}
    </button>
  </div>
  <div class="overflow-x-auto rounded-lg border border-slate-200">
    <table class="w-full text-left text-sm">
      <thead class="bg-slate-50 text-xs font-medium uppercase text-slate-500">
        <tr>
          {#each visibleCols as c}
            <th class="whitespace-nowrap px-3 py-2">{c.replace(/_/g, " ")}</th>
          {/each}
        </tr>
      </thead>
      <tbody class="divide-y divide-slate-100">
        {#each rows as row, i}
          <tr class="hover:bg-slate-50">
            {#each visibleCols as c}
              <td class="whitespace-nowrap px-3 py-2 text-slate-700">
                {row[c] == null ? "" : String(row[c]).substring(0, 60)}
              </td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  <p class="mt-1 text-xs text-slate-400">
    Mostrando {rows.length} de {table.rows.length} filas · {table.columns
      .length} columnas totales
  </p>
</section>
