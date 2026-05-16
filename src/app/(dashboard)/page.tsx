import { getDashboardStats } from "@/actions/invoice.actions";
import { markOverdueInvoices } from "@/actions/invoice.actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusChart } from "@/components/charts/status-chart";
import { RevenueChart } from "@/components/charts/revenue-chart";
import { CollectionMetrics } from "@/components/charts/collection-metrics";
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
      <div className="pt-2">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Dashboard</h1>
        <p className="mt-2 text-base text-muted-foreground">
          Overview of your payment activity and recent invoices
        </p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((stat) => (
          <Card key={stat.title} className="border-0 bg-gradient-to-br from-card to-card/50 shadow-md hover:shadow-lg transition-all duration-300">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {stat.title}
              </CardTitle>
              <div className={`rounded-lg p-2 ${stat.bg} backdrop-blur-sm`}>
                <stat.icon className={`h-4 w-4 ${stat.color}`} />
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-foreground">{stat.value}</p>
              <p className="mt-2 text-xs text-muted-foreground font-medium">
                {stat.description}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <StatusChart paid={paid} pending={pending} overdue={overdue} />
        </div>
        <div>
          <RevenueChart paid={paid} pending={pending} overdue={overdue} />
        </div>
      </div>

      {/* Collection Metrics */}
      <CollectionMetrics paid={paid} pending={pending} overdue={overdue} />

      {/* Recent Invoices */}
      <Card className="border-0 shadow-md">
        <CardHeader className="flex flex-row items-center justify-between pb-4 border-b border-border/50">
          <CardTitle className="text-lg font-semibold text-foreground">
            Recent Invoices
          </CardTitle>
          <Link
            href="/invoices"
            className="flex items-center gap-1 text-sm font-medium text-primary transition-all hover:gap-2 hover:text-primary/80"
          >
            View all <ArrowRight className="h-4 w-4" />
          </Link>
        </CardHeader>
        <CardContent className="pt-4">
          {recentInvoices.length === 0 ? (
            <div className="flex h-32 flex-col items-center justify-center gap-3 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                <FileText className="h-6 w-6 text-primary/60" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">No invoices yet</p>
                <p className="mt-1 text-xs text-muted-foreground">Create your first invoice to get started</p>
              </div>
              <Link
                href="/invoices/new"
                className="mt-2 inline-flex items-center gap-1 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition-all hover:bg-primary/90 hover:shadow-md"
              >
                + Create Invoice
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              {recentInvoices.map((invoice: (typeof recentInvoices)[number]) => (
                <Link
                  key={invoice.id}
                  href={`/invoices/${invoice.id}`}
                  className="flex items-center justify-between rounded-lg border border-border/50 bg-gradient-to-r from-transparent to-primary/5 px-4 py-3 transition-all duration-200 hover:border-primary/30 hover:bg-primary/10 hover:shadow-sm"
                >
                  <div className="flex items-center gap-3 flex-1">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                      <FileText className="h-5 w-5 text-primary/60" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-foreground truncate">
                        {invoice.invoiceNumber}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {invoice.client.name}
                        {invoice.client.company
                          ? ` · ${invoice.client.company}`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors ${statusColors[invoice.status as keyof typeof statusColors]}`}
                      >
                        {invoice.status}
                      </span>
                    </div>
                    <div className="text-right min-w-fit">
                      <p className="text-sm font-bold text-foreground">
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
