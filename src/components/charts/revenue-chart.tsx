"use client";

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import { Bar } from "react-chartjs-2";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
);

interface RevenueChartProps {
  paid: { count: number; amount: number };
  pending: { count: number; amount: number };
  overdue: { count: number; amount: number };
}

export function RevenueChart({
  paid,
  pending,
  overdue,
}: RevenueChartProps) {
  const { theme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const data = {
    labels: ["Paid", "Pending", "Overdue"],
    datasets: [
      {
        label: "Amount (₹)",
        data: [paid.amount, pending.amount, overdue.amount],
        backgroundColor: ["#10b981", "#f59e0b", "#ef4444"],
        borderRadius: 8,
        borderSkipped: false,
      },
    ],
  };

  const textColor = theme === "dark" ? "#e5e7eb" : "#1f2937";
  const gridColor = theme === "dark" ? "#374151" : "#e5e7eb";

  const options = {
    indexAxis: "x" as const,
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
        callbacks: {
          label: function (context: any) {
            return `₹${context.parsed.y.toLocaleString("en-IN")}`;
          },
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          color: textColor,
          font: {
            size: 12,
          },
          callback: function (value: any) {
            return `₹${(value / 100000).toFixed(1)}L`;
          },
        },
        grid: {
          color: gridColor,
          drawBorder: false,
        },
      },
      x: {
        ticks: {
          color: textColor,
          font: {
            size: 12,
            weight: "normal" as const,
          },
        },
        grid: {
          display: false,
          drawBorder: false,
        },
      },
    },
  };

  const totalAmount = paid.amount + pending.amount + overdue.amount;

  if (totalAmount === 0) {
    return (
      <Card className="border-0 shadow-md">
        <CardHeader>
          <CardTitle className="text-lg font-semibold">Revenue by Status</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex h-64 items-center justify-center text-muted-foreground">
            No revenue data to display
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!mounted) return null;

  return (
    <Card className="border-0 shadow-md">
      <CardHeader>
        <CardTitle className="text-lg font-semibold">Revenue by Status</CardTitle>
      </CardHeader>
      <CardContent>
        <div style={{ height: 300, width: "100%" }}>
          <Bar data={data} options={options} />
        </div>
      </CardContent>
    </Card>
  );
}
