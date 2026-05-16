"use client";

import { Chart as ChartJS, ArcElement, Tooltip, Legend } from "chart.js";
import { Doughnut } from "react-chartjs-2";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

ChartJS.register(ArcElement, Tooltip, Legend);

interface StatusChartProps {
  paid: { count: number; amount: number };
  pending: { count: number; amount: number };
  overdue: { count: number; amount: number };
}

export function StatusChart({
  paid,
  pending,
  overdue,
}: StatusChartProps) {
  const { theme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const data = {
    labels: ["Paid", "Pending", "Overdue"],
    datasets: [
      {
        data: [paid.count, pending.count, overdue.count],
        backgroundColor: ["#10b981", "#f59e0b", "#ef4444"],
        borderColor: theme === "dark" ? "#17153b" : "#ffffff",
        borderWidth: 2,
        tension: 0.4,
      },
    ],
  };

  const textColor = theme === "dark" ? "#e5e7eb" : "#1f2937";
  const gridColor = theme === "dark" ? "#374151" : "#e5e7eb";

  const options = {
    responsive: true,
    maintainAspectRatio: true,
    plugins: {
      legend: {
        position: "bottom" as const,
        labels: {
          color: textColor,
          padding: 15,
          font: {
            size: 12,
            weight: "normal" as const,
          },
        },
      },
      tooltip: {
        backgroundColor: theme === "dark" ? "#1f2937" : "#ffffff",
        titleColor: textColor,
        bodyColor: textColor,
        borderColor: gridColor,
        borderWidth: 1,
        padding: 12,
        displayColors: true,
        callbacks: {
          label: function (context: any) {
            return `${context.label}: ${context.parsed} invoices`;
          },
        },
      },
    },
  };

  const totalCount = paid.count + pending.count + overdue.count;

  if (totalCount === 0) {
    return (
      <Card className="border-0 shadow-md">
        <CardHeader>
          <CardTitle className="text-lg font-semibold">Invoice Status</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex h-64 items-center justify-center text-muted-foreground">
            No invoices to display
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!mounted) return null;

  return (
    <Card className="border-0 shadow-md">
      <CardHeader>
        <CardTitle className="text-lg font-semibold">Invoice Status Breakdown</CardTitle>
      </CardHeader>
      <CardContent>
        <div style={{ height: 300, width: "100%" }}>
          <Doughnut data={data} options={options} />
        </div>
      </CardContent>
    </Card>
  );
}
