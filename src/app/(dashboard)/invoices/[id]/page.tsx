import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getInvoiceById } from "@/actions/invoice.actions";
import { getClients } from "@/actions/client.actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { InvoiceDetailActions } from "./_components/invoice-detail-actions";
import { format } from "date-fns";

function formatCurrency(amount: number, currency = "INR") {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

const statusConfig = {
  PAID: { label: "Paid", className: "bg-green-500/10 text-green-600 border-green-500/20" },
  PENDING: { label: "Pending", className: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20" },
  OVERDUE: { label: "Overdue", className: "bg-red-500/10 text-red-600 border-red-500/20" },
} as const;

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [invoiceResult, clientsResult] = await Promise.all([
    getInvoiceById(id),
    getClients(),
  ]);

  if (!invoiceResult.success || !invoiceResult.data) {
    notFound();
  }

  const invoice = invoiceResult.data;
  const clients = (clientsResult.success ? clientsResult.data : []) ?? [];
  const config = statusConfig[invoice.status];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Back */}
      <Link
        href="/invoices"
        className="flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Invoices
      </Link>

      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">{invoice.invoiceNumber}</h1>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${config.className}`}
            >
              {config.label}
            </span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Created {format(new Date(invoice.createdAt), "MMM d, yyyy")}
          </p>
        </div>
        {/* Client-side action buttons */}
        <InvoiceDetailActions invoice={invoice} clients={clients.map(c => ({ id: c.id, name: c.name, company: c.company }))} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left — invoice details */}
        <div className="space-y-6 lg:col-span-2">
          {/* Invoice Info Card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Invoice Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground">Amount</p>
                  <p className="text-2xl font-bold">
                    {formatCurrency(invoice.amount, invoice.currency)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Due Date</p>
                  <p className="text-sm font-semibold">
                    {format(new Date(invoice.dueDate), "MMM d, yyyy")}
                  </p>
                </div>
                {invoice.description && (
                  <div className="col-span-2">
                    <p className="text-xs text-muted-foreground">Description</p>
                    <p className="text-sm">{invoice.description}</p>
                  </div>
                )}
                {invoice.notes && (
                  <div className="col-span-2">
                    <p className="text-xs text-muted-foreground">Notes</p>
                    <p className="text-sm text-muted-foreground">{invoice.notes}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Reminder History */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Reminder History
                <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">
                  {invoice.reminders.length}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {invoice.reminders.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No reminders sent yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {invoice.reminders.map((reminder) => (
                    <div
                      key={reminder.id}
                      className="flex items-start gap-3 rounded-lg border border-border p-3"
                    >
                      <div
                        className={`mt-0.5 h-2 w-2 shrink-0 rounded-full ${reminder.success ? "bg-green-500" : "bg-red-500"}`}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{reminder.subject}</p>
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(reminder.sentAt), "MMM d, yyyy · h:mm a")}
                          {!reminder.success && (
                            <span className="ml-2 text-red-500">Failed</span>
                          )}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right — client info */}
        <div>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Client</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <p className="font-semibold">{invoice.client.name}</p>
                {invoice.client.company && (
                  <p className="text-sm text-muted-foreground">
                    {invoice.client.company}
                  </p>
                )}
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Email</p>
                <a
                  href={`mailto:${invoice.client.email}`}
                  className="text-sm text-primary hover:underline"
                >
                  {invoice.client.email}
                </a>
              </div>
              {invoice.client.phone && (
                <div>
                  <p className="text-xs text-muted-foreground">Phone</p>
                  <p className="text-sm">{invoice.client.phone}</p>
                </div>
              )}
              <Link
                href={`/clients/${invoice.client.id}`}
                className="block text-xs text-muted-foreground hover:text-foreground hover:underline"
              >
                View client profile →
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
