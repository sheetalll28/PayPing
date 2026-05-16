import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getInvoices } from "@/actions/invoice.actions";
import { markOverdueInvoices } from "@/actions/invoice.actions";
import { InvoiceFilters } from "./_components/invoice-filters";
import { InvoiceTable } from "./_components/invoice-table";
import { InvoiceStatus } from "@/generated/prisma";

interface InvoicesPageProps {
  searchParams: Promise<{ status?: string; search?: string }>;
}

export default async function InvoicesPage({ searchParams }: InvoicesPageProps) {
  // Auto-mark overdue on page visit
  await markOverdueInvoices();

  const params = await searchParams;
  const status = params.status as InvoiceStatus | undefined;
  const search = params.search;

  const result = await getInvoices({
    ...(status && { status }),
    ...(search && { search }),
  });

  const invoices = (result.success ? result.data : []) ?? [];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Invoices</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {invoices.length} invoice{invoices.length !== 1 ? "s" : ""}{" "}
            {status ? `· filtered by ${status.toLowerCase()}` : "total"}
          </p>
        </div>
        <Button asChild>
          <Link href="/invoices/new">
            <Plus className="mr-2 h-4 w-4" />
            New Invoice
          </Link>
        </Button>
      </div>

      {/* Filters — wrapped in Suspense because useSearchParams needs it */}
      <Suspense fallback={<Skeleton className="h-12 w-full" />}>
        <InvoiceFilters />
      </Suspense>

      {/* Table */}
      <InvoiceTable invoices={invoices as Parameters<typeof InvoiceTable>[0]["invoices"]} />
    </div>
  );
}
