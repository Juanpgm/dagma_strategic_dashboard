<script lang="ts">
  import { page } from "$app/state";
  import { DOMAINS } from "$lib/domains";

  function isActive(href: string): boolean {
    return page.url.pathname === href;
  }
</script>

<aside
  class="fixed inset-y-0 left-0 z-30 flex w-56 flex-col border-r border-slate-200 bg-slate-900 text-white lg:w-60"
>
  <!-- Header -->
  <div class="flex h-16 items-center gap-2 border-b border-slate-700 px-4">
    <span
      class="inline-block h-8 w-8 rounded-lg bg-dagma-500 text-center text-lg font-bold leading-8"
    >
      D
    </span>
    <span class="text-sm font-semibold tracking-wide">DAGMA Dashboard</span>
  </div>

  <!-- Navigation -->
  <nav class="flex-1 overflow-y-auto px-2 py-4">
    <a
      href="/"
      class="mb-0.5 flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors {isActive(
        '/',
      )
        ? 'bg-slate-800 font-medium text-white'
        : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'}"
    >
      <span
        class="inline-block h-2.5 w-2.5 rounded-full"
        style="background-color: #10b981"
      ></span>
      Panorama
    </a>
    <div class="my-2 border-t border-slate-700"></div>
    {#each DOMAINS as d}
      <a
        href="/{d.id}"
        class="mb-0.5 flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors {isActive(
          `/${d.id}`,
        )
          ? 'bg-slate-800 font-medium text-white'
          : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'}"
      >
        <span
          class="inline-block h-2.5 w-2.5 rounded-full"
          style="background-color: {d.color}"
        ></span>
        {d.shortName}
      </a>
    {/each}
  </nav>

  <!-- Footer -->
  <div class="border-t border-slate-700 px-4 py-3 text-xs text-slate-400">
    DAGMA · Cali · MVP v0.1
  </div>
</aside>
