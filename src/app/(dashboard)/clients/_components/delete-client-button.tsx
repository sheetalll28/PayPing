"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Trash2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { deleteClient } from "@/actions/client.actions";

export function DeleteClientButton({ clientId, clientName }: { clientId: string; clientName: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleDelete = () => {
    if (!confirm(`Delete "${clientName}"? All their invoices will also be deleted.`)) return;

    startTransition(async () => {
      const result = await deleteClient(clientId);
      if (result.success) {
        toast.success("Client deleted");
        router.push("/clients");
      } else {
        toast.error(result.error);
      }
    });
  };

  return (
    <Button
      variant="destructive"
      size="sm"
      onClick={handleDelete}
      disabled={isPending}
    >
      {isPending ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Trash2 className="h-4 w-4" />
      )}
      <span className="ml-2">Delete Client</span>
    </Button>
  );
}
