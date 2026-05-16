"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Bell, Trash2, CheckCircle, Loader2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { sendPaymentReminder } from "@/actions/reminder.actions";
import { updateInvoiceStatus, deleteInvoice } from "@/actions/invoice.actions";

type Props = {
  invoice: {
    id: string;
    status: "PENDING" | "PAID" | "OVERDUE";
    invoiceNumber: string;
  };
  clients: { id: string; name: string; company: string | null }[];
};

export function InvoiceDetailActions({ invoice }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleSendReminder = () => {
    startTransition(async () => {
      const result = await sendPaymentReminder(invoice.id);
      if (result.success) {
        toast.success(`Reminder sent! Check your email.`);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  };

  const handleStatusChange = (status: "PENDING" | "PAID" | "OVERDUE") => {
    startTransition(async () => {
      const result = await updateInvoiceStatus(invoice.id, status);
      if (result.success) {
        toast.success(`Invoice marked as ${status.toLowerCase()}`);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  };

  const handleDelete = () => {
    if (
      !confirm(
        `Delete invoice ${invoice.invoiceNumber}? This cannot be undone.`
      )
    )
      return;

    startTransition(async () => {
      const result = await deleteInvoice(invoice.id);
      if (result.success) {
        toast.success("Invoice deleted");
        router.push("/invoices");
      } else {
        toast.error(result.error);
      }
    });
  };

  return (
    <div className="flex shrink-0 items-center gap-2">
      {/* Send Reminder */}
      {invoice.status !== "PAID" && (
        <Button
          variant="outline"
          onClick={handleSendReminder}
          disabled={isPending}
        >
          {isPending ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Bell className="mr-2 h-4 w-4" />
          )}
          Send Reminder
        </Button>
      )}

      {/* Status + Delete Menu */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" disabled={isPending}>
            Actions
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          {invoice.status !== "PAID" && (
            <DropdownMenuItem onClick={() => handleStatusChange("PAID")}>
              <CheckCircle className="mr-2 h-4 w-4 text-green-500" />
              Mark as Paid
            </DropdownMenuItem>
          )}
          {invoice.status !== "PENDING" && (
            <DropdownMenuItem onClick={() => handleStatusChange("PENDING")}>
              <RotateCcw className="mr-2 h-4 w-4 text-yellow-500" />
              Mark as Pending
            </DropdownMenuItem>
          )}
          {invoice.status !== "OVERDUE" && (
            <DropdownMenuItem onClick={() => handleStatusChange("OVERDUE")}>
              <Bell className="mr-2 h-4 w-4 text-red-500" />
              Mark as Overdue
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={handleDelete}
            className="text-red-500 focus:text-red-500"
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Delete Invoice
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
