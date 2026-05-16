import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp } from "lucide-react";

interface CollectionMetricsProps {
  paid: { count: number; amount: number };
  pending: { count: number; amount: number };
  overdue: { count: number; amount: number };
}

export function CollectionMetrics({
  paid,
  pending,
  overdue,
}: CollectionMetricsProps) {
  const totalAmount = paid.amount + pending.amount + overdue.amount;
  const totalCount = paid.count + pending.count + overdue.count;
  const collectionRate = totalCount > 0 ? (paid.count / totalCount) * 100 : 0;
  const collectionAmount = totalAmount > 0 ? (paid.amount / totalAmount) * 100 : 0;

  return (
    <Card className="border-0 shadow-md">
      <CardHeader>
        <CardTitle className="text-lg font-semibold">Collection Metrics</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {/* Invoice Collection Rate */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-primary" />
                <span className="text-sm font-medium text-foreground">
                  Invoice Collection Rate
                </span>
              </div>
              <span className="text-lg font-bold text-primary">
                {collectionRate.toFixed(1)}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-border overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-primary to-accent transition-all duration-500 ease-out"
                style={{ width: `${collectionRate}%` }}
              />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {paid.count} of {totalCount} invoices paid
            </p>
          </div>

          {/* Amount Collection Rate */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-secondary" />
                <span className="text-sm font-medium text-foreground">
                  Amount Collection Rate
                </span>
              </div>
              <span className="text-lg font-bold text-secondary">
                {collectionAmount.toFixed(1)}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-border overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-secondary to-primary transition-all duration-500 ease-out"
                style={{ width: `${collectionAmount}%` }}
              />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              ₹{paid.amount.toLocaleString("en-IN")} of ₹{totalAmount.toLocaleString("en-IN")}
            </p>
          </div>

          {/* Outstanding Amount */}
          <div className="rounded-lg bg-gradient-to-br from-red-500/10 to-red-500/5 p-4 border border-red-500/20">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-foreground">
                Outstanding Amount
              </span>
              <span className="text-lg font-bold text-red-600 dark:text-red-400">
                ₹{(pending.amount + overdue.amount).toLocaleString("en-IN")}
              </span>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {pending.count} pending + {overdue.count} overdue
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
