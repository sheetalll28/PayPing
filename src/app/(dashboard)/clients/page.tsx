import Link from "next/link";
import { Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getClients } from "@/actions/client.actions";

export default async function ClientsPage() {
  const result = await getClients();
  const clients = (result.success ? result.data : []) ?? [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Clients</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {clients.length} client{clients.length !== 1 ? "s" : ""} total
          </p>
        </div>
        <Button asChild>
          <Link href="/clients/new">
            <Plus className="mr-2 h-4 w-4" />
            New Client
          </Link>
        </Button>
      </div>

      {/* Empty State */}
      {clients.length === 0 ? (
        <div className="flex h-64 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
            <Users className="h-6 w-6 text-muted-foreground" />
          </div>
          <div className="text-center">
            <p className="font-medium">No clients yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add your first client to start creating invoices.
            </p>
          </div>
          <Button asChild size="sm">
            <Link href="/clients/new">Add First Client</Link>
          </Button>
        </div>
      ) : (
        /* Client Grid */
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {clients.map((client) => (
            <Link key={client.id} href={`/clients/${client.id}`}>
              <Card className="h-full cursor-pointer border border-border transition-all hover:border-primary/30 hover:shadow-md">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    {/* Avatar */}
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                      {client.name.charAt(0).toUpperCase()}
                    </div>
                    {/* Invoice count badge */}
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                      {client._count.invoices} invoice
                      {client._count.invoices !== 1 ? "s" : ""}
                    </span>
                  </div>

                  <div className="mt-3">
                    <p className="font-semibold leading-tight">{client.name}</p>
                    {client.company && (
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {client.company}
                      </p>
                    )}
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {client.email}
                    </p>
                    {client.phone && (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {client.phone}
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
