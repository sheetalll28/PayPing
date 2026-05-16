import { getDashboardStats } from "@/actions/invoice.actions";
import { markOverdueInvoices } from "@/actions/invoice.actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  FileText,
  TrendingUp,
  AlertTriangle,
  Clock,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";

// Format currency helper
function formatCurrency(amount: number, currency = "INR") {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

const statusColors = {
  PAID: "bg-green-500/10 text-green-600 border-green-500/20",
  PENDING: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
  OVERDUE: "bg-red-500/10 text-red-600 border-red-500/20",
} as const;

export default async function DashboardPage() {
  // Auto-mark overdue invoices every time dashboard is visited
  await markOverdueInvoices();

  const result = await getDashboardStats();

  if (!result.success) {
    return (
      <div className="flex h-64 items-center justify-center">
        <p className="text-muted-foreground">Failed to load dashboard data.</p>
      </div>
    );
  }

  const { totalInvoices, paid, overdue, pending, recentInvoices } = result.data!;

  const statCards = [
    {
      title: "Total Invoices",
      value: totalInvoices,
      icon: FileText,
      description: "All time",
      color: "text-blue-500",
      bg: "bg-blue-500/10",
    },
    {
      title: "Collected",
      value: formatCurrency(paid.amount),
      icon: TrendingUp,
      description: `${paid.count} paid invoices`,
      color: "text-green-500",
      bg: "bg-green-500/10",
    },
    {
      title: "Overdue",
      value: formatCurrency(overdue.amount),
      icon: AlertTriangle,
      description: `${overdue.count} overdue invoices`,
      color: "text-red-500",
      bg: "bg-red-500/10",
    },
    {
      title: "Pending",
      value: formatCurrency(pending.amount),
      icon: Clock,
      description: `${pending.count} awaiting payment`,
      color: "text-yellow-500",
      bg: "bg-yellow-500/10",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Overview of your payment activity
        </p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((stat) => (
          <Card key={stat.title} className="border border-border">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {stat.title}
              </CardTitle>
              <div className={`rounded-lg p-2 ${stat.bg}`}>
                <stat.icon className={`h-4 w-4 ${stat.color}`} />
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{stat.value}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {stat.description}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent Invoices */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base font-semibold">
            Recent Invoices
          </CardTitle>
          <Link
            href="/invoices"
            className="flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            View all <ArrowRight className="h-3 w-3" />
          </Link>
        </CardHeader>
        <CardContent>
          {recentInvoices.length === 0 ? (
            <div className="flex h-32 flex-col items-center justify-center gap-2 text-center">
              <FileText className="h-8 w-8 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">No invoices yet</p>
              <Link
                href="/invoices/new"
                className="text-xs font-medium text-primary hover:underline"
              >
                Create your first invoice →
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {recentInvoices.map((invoice: (typeof recentInvoices)[number]) => (
                <Link
                  key={invoice.id}
                  href={`/invoices/${invoice.id}`}
                  className="flex items-center justify-between py-3 transition-colors hover:bg-muted/50 -mx-2 px-2 rounded-lg"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
                      <FileText className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">
                        {invoice.invoiceNumber}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {invoice.client.name}
                        {invoice.client.company
                          ? ` · ${invoice.client.company}`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${statusColors[invoice.status as keyof typeof statusColors]}`}
                    >
                      {invoice.status}
                    </span>
                    <div className="text-right">
                      <p className="text-sm font-semibold">
                        {formatCurrency(invoice.amount, invoice.currency)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(invoice.createdAt), {
                          addSuffix: true,
                        })}
                      </p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
