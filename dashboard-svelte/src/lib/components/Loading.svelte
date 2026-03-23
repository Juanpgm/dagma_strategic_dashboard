<script lang="ts">
  interface Props {
    text?: string;
  }

  let { text = "Cargando datos…" }: Props = $props();
</script>

<div class="flex flex-col items-center justify-center py-24 text-slate-400">
  <svg
    class="mb-3 h-8 w-8 animate-spin text-dagma-600"
    viewBox="0 0 24 24"
    fill="none"
  >
    <circle
      class="opacity-25"
      cx="12"
      cy="12"
      r="10"
      stroke="currentColor"
      stroke-width="4"
    />
    <path
      class="opacity-75"
      fill="currentColor"
      d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
    />
  </svg>
  <p class="text-sm">{text}</p>
</div>
