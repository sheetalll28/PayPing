import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ClientForm } from "../_components/client-form";

export default function NewClientPage() {
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <Link
        href="/clients"
        className="flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Clients
      </Link>

      <Card>
        <CardHeader>
          <CardTitle>Add New Client</CardTitle>
          <p className="text-sm text-muted-foreground">
            Add a client first — then you can create invoices for them.
          </p>
        </CardHeader>
        <CardContent>
          <ClientForm mode="create" />
        </CardContent>
      </Card>
    </div>
  );
}
