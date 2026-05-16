import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getClients } from "@/actions/client.actions";
import { InvoiceForm } from "../_components/invoice-form";

export default async function NewInvoicePage() {
  const clientsResult = await getClients();
  const clients = (clientsResult.success ? clientsResult.data : []) ?? [];

  // Generate a default invoice number based on timestamp
  const invoiceNumber = `INV-${Date.now().toString().slice(-6)}`;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Back link */}
      <Link
        href="/invoices"
        className="flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Invoices
      </Link>

      <Card>
        <CardHeader>
          <CardTitle>Create New Invoice</CardTitle>
          <p className="text-sm text-muted-foreground">
            Fill in the details below. The invoice will be created with{" "}
            <span className="font-medium text-foreground">Pending</span> status.
          </p>
        </CardHeader>
        <CardContent>
          <InvoiceForm
            mode="create"
            clients={clients.map((c) => ({
              id: c.id,
              name: c.name,
              company: c.company,
            }))}
            defaultValues={{ invoiceNumber }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
