<script lang="ts">
  import { onMount } from "svelte";
  import {
    Chart,
    BarController,
    BarElement,
    LineController,
    LineElement,
    PointElement,
    ArcElement,
    PieController,
    CategoryScale,
    LinearScale,
    Tooltip,
    Legend,
  } from "chart.js";
  import type { ChartItem as DagmaChartItem } from "$lib/types";

  Chart.register(
    BarController,
    BarElement,
    LineController,
    LineElement,
    PointElement,
    ArcElement,
    PieController,
    CategoryScale,
    LinearScale,
    Tooltip,
    Legend,
  );

  const PALETTE = [
    "#059669",
    "#0284c7",
    "#7c3aed",
    "#db2777",
    "#ea580c",
    "#d97706",
    "#65a30d",
    "#0891b2",
    "#6366f1",
    "#e11d48",
    "#16a34a",
    "#2563eb",
  ];

  interface Props {
    title: string;
    type: "bar" | "pie" | "timeline";
    data: DagmaChartItem[];
    color?: string;
    height?: number;
  }

  let { title, type, data, color = "#059669", height = 280 }: Props = $props();

  let canvas: HTMLCanvasElement;
  let chart: Chart | null = null;

  function buildChart() {
    if (chart) chart.destroy();
    if (!canvas || !data.length) return;

    const labels = data.map((d) => d.name);
    const values = data.map((d) => d.count);

    if (type === "pie") {
      chart = new Chart(canvas, {
        type: "pie",
        data: {
          labels,
          datasets: [
            {
              data: values,
              backgroundColor: data.map((_, i) => PALETTE[i % PALETTE.length]),
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: "bottom", labels: { font: { size: 11 } } },
          },
        },
      });
    } else if (type === "timeline") {
      chart = new Chart(canvas, {
        type: "line",
        data: {
          labels,
          datasets: [
            {
              data: values,
              borderColor: color,
              backgroundColor: color + "20",
              borderWidth: 2,
              pointRadius: 3,
              tension: 0.3,
              fill: true,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { ticks: { font: { size: 11 } } },
            y: { ticks: { font: { size: 11 } }, beginAtZero: true },
          },
        },
      });
    } else {
      // bar - horizontal
      chart = new Chart(canvas, {
        type: "bar",
        data: {
          labels,
          datasets: [
            {
              data: values,
              backgroundColor: color,
              borderRadius: 4,
            },
          ],
        },
        options: {
          indexAxis: "y",
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { ticks: { font: { size: 11 } }, beginAtZero: true },
            y: { ticks: { font: { size: 11 } } },
          },
        },
      });
    }
  }

  onMount(() => {
    buildChart();
    return () => {
      if (chart) chart.destroy();
    };
  });

  $effect(() => {
    // Rebuild when data/type/color change
    void data;
    void type;
    void color;
    buildChart();
  });
</script>

<div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
  <h3 class="mb-3 text-sm font-semibold text-slate-700">{title}</h3>
  {#if !data.length}
    <p class="py-10 text-center text-sm text-slate-400">Sin datos</p>
  {:else}
    <div style="height: {height}px">
      <canvas bind:this={canvas}></canvas>
    </div>
  {/if}
</div>
