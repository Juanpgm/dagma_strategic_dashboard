<script lang="ts">
  interface Props {
    title: string;
    value: string | number;
    subtitle?: string;
    color?: string;
  }

  let { title, value, subtitle, color }: Props = $props();
</script>

<div
  class="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
>
  {#if color}
    <span
      class="absolute left-0 top-0 h-full w-1 rounded-l-xl"
      style="background-color: {color}"
    ></span>
  {/if}
  <p class="text-xs font-medium uppercase tracking-wider text-slate-500">
    {title}
  </p>
  <p class="mt-1 text-2xl font-bold text-slate-900">{value}</p>
  {#if subtitle}
    <p class="mt-0.5 text-xs text-slate-400">{subtitle}</p>
  {/if}
</div>
