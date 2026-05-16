import Link from "next/link";
import { formatDistanceToNow, isPast } from "date-fns";
import { FileText, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";

type Invoice = {
  id: string;
  invoiceNumber: string;
  amount: number;
  currency: string;
  status: "PENDING" | "PAID" | "OVERDUE";
  dueDate: Date;
  createdAt: Date;
  client: {
    name: string;
    email: string;
    company: string | null;
  };
  _count: { reminders: number };
};

const statusConfig = {
  PAID: {
    label: "Paid",
    className: "bg-green-500/10 text-green-600 border-green-500/20",
  },
  PENDING: {
    label: "Pending",
    className: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
  },
  OVERDUE: {
    label: "Overdue",
    className: "bg-red-500/10 text-red-600 border-red-500/20",
  },
};

function formatCurrency(amount: number, currency = "INR") {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function InvoiceTable({ invoices }: { invoices: Invoice[] }) {
  if (invoices.length === 0) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
          <FileText className="h-6 w-6 text-muted-foreground" />
        </div>
        <div className="text-center">
          <p className="font-medium">No invoices found</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Try adjusting your search or filter.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border">
      {/* Table Header */}
      <div className="hidden grid-cols-12 gap-4 border-b border-border bg-muted/50 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground sm:grid">
        <div className="col-span-3">Invoice</div>
        <div className="col-span-3">Client</div>
        <div className="col-span-2 text-right">Amount</div>
        <div className="col-span-2">Due Date</div>
        <div className="col-span-1">Status</div>
        <div className="col-span-1"></div>
      </div>

      {/* Rows */}
      <div className="divide-y divide-border">
        {invoices.map((invoice) => {
          const config = statusConfig[invoice.status];
          const isDueSoon =
            invoice.status === "PENDING" &&
            !isPast(invoice.dueDate) &&
            new Date(invoice.dueDate).getTime() - Date.now() <
              3 * 24 * 60 * 60 * 1000; // 3 days

          return (
            <div
              key={invoice.id}
              className={cn(
                "grid grid-cols-1 gap-2 px-4 py-4 transition-colors hover:bg-muted/30 sm:grid-cols-12 sm:items-center sm:gap-4"
              )}
            >
              {/* Invoice Number */}
              <div className="col-span-3 flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-sm font-semibold">{invoice.invoiceNumber}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDistanceToNow(new Date(invoice.createdAt), {
                      addSuffix: true,
                    })}
                  </p>
                </div>
              </div>

              {/* Client */}
              <div className="col-span-3">
                <p className="text-sm font-medium">{invoice.client.name}</p>
                <p className="text-xs text-muted-foreground">
                  {invoice.client.company ?? invoice.client.email}
                </p>
              </div>

              {/* Amount */}
              <div className="col-span-2 text-right">
                <p className="text-sm font-bold">
                  {formatCurrency(invoice.amount, invoice.currency)}
                </p>
              </div>

              {/* Due Date */}
              <div className="col-span-2">
                <p
                  className={cn(
                    "text-sm",
                    invoice.status === "OVERDUE" && "font-semibold text-red-500",
                    isDueSoon && "font-semibold text-yellow-600"
                  )}
                >
                  {new Date(invoice.dueDate).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
                {isDueSoon && (
                  <p className="text-xs text-yellow-600">Due soon</p>
                )}
              </div>

              {/* Status Badge */}
              <div className="col-span-1">
                <span
                  className={cn(
                    "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
                    config.className
                  )}
                >
                  {config.label}
                </span>
                {invoice._count.reminders > 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {invoice._count.reminders} reminder
                    {invoice._count.reminders !== 1 ? "s" : ""}
                  </p>
                )}
              </div>

              {/* Action */}
              <div className="col-span-1 flex justify-end">
                <Link
                  href={`/invoices/${invoice.id}`}
                  className="flex items-center gap-1 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <ExternalLink className="h-4 w-4" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
