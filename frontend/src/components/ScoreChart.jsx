import { useEffect, useMemo, useRef, memo } from "react";
import Chart from "chart.js/auto";

function ScoreChart({ data }) {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);

  // Derive the arrays Chart.js needs once per `data` change, not on every
  // render (e.g. when a sibling component re-renders this stays cached).
  const chartData = useMemo(() => {
    if (!data?.length) return null;
    return {
      labels: data.map((d) => new Date(d.date).toLocaleDateString()),
      scores: data.map((d) => d.score),
    };
  }, [data]);

  useEffect(() => {
    if (!canvasRef.current || !chartData) return;

    if (chartRef.current) {
      chartRef.current.destroy();
    }

    chartRef.current = new Chart(canvasRef.current, {
      type: "line",
      data: {
        labels: chartData.labels,
        datasets: [
          {
            label: "Score",
            data: chartData.scores,
            borderColor: "#6c5ce7",
            backgroundColor: "rgba(108, 92, 231, 0.15)",
            tension: 0.3,
            fill: true,
            pointBackgroundColor: "#6c5ce7",
          },
        ],
      },
      options: {
        responsive: true,
        plugins: {
          legend: { display: false },
        },
        scales: {
          y: {
            min: 0,
            max: 100,
            ticks: { color: "#9a9ca8" },
            grid: { color: "#262834" },
          },
          x: {
            ticks: { color: "#9a9ca8" },
            grid: { display: false },
          },
        },
      },
    });

    return () => chartRef.current?.destroy();
  }, [chartData]);

  if (!chartData) {
    return <p className="muted">Complete a few interviews to see your progress here.</p>;
  }

  return <canvas ref={canvasRef} height={220}></canvas>;
}

export default memo(ScoreChart);
