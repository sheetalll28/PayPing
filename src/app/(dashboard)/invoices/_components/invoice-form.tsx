"use client";

import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createInvoice, updateInvoice } from "@/actions/invoice.actions";
import { format } from "date-fns";

// ── Form Schema (strings only — server action handles transforms) ──
// Using z.string() for amount so RHF handles it as a string input,
// then converting to number before calling the server action.
const InvoiceFormSchema = z.object({
  invoiceNumber: z.string().min(1, "Invoice number is required"),
  clientId: z.string().min(1, "Please select a client"),
  amount: z
    .string()
    .min(1, "Amount is required")
    .refine((v) => !isNaN(Number(v)) && Number(v) > 0, "Amount must be greater than 0"),
  currency: z.string(),
  dueDate: z.string().min(1, "Due date is required"),
  description: z.string().optional(),
  notes: z.string().optional(),
});

type InvoiceFormValues = z.infer<typeof InvoiceFormSchema>;

type Client = { id: string; name: string; company: string | null };

// Allow defaultValues in both modes (required in edit, optional in create)
type InvoiceFormProps =
  | {
      mode: "create";
      clients: Client[];
      defaultValues?: Partial<InvoiceFormValues>;
      invoiceId?: never;
    }
  | {
      mode: "edit";
      clients: Client[];
      defaultValues: Partial<InvoiceFormValues>;
      invoiceId: string;
    };

export function InvoiceForm({
  mode,
  clients,
  defaultValues,
  invoiceId,
}: InvoiceFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // useForm without explicit generic — TypeScript infers TFieldValues from zodResolver
  // This is required for Zod v4 + @hookform/resolvers v5 compatibility
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<InvoiceFormValues>({
    // Cast required: Zod v4 input/output types differ, causing Resolver<> generic mismatch
    // with @hookform/resolvers v5. This cast is the accepted workaround.
    resolver: zodResolver(InvoiceFormSchema) as Resolver<InvoiceFormValues>,
    defaultValues: {
      currency: "INR",
      ...defaultValues,
    },
  });

  const onSubmit = (data: InvoiceFormValues) => {
    startTransition(async () => {
      // Convert amount string → number and dueDate string → what server expects
      const payload = {
        ...data,
        amount: Number(data.amount),
      };

      const result =
        mode === "create"
          ? await createInvoice(payload)
          : await updateInvoice({ ...payload, id: invoiceId! });

      if (result.success) {
        toast.success(mode === "create" ? "Invoice created!" : "Invoice updated!");
        router.push("/invoices");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        {/* Invoice Number */}
        <div className="space-y-2">
          <Label htmlFor="invoiceNumber">Invoice Number *</Label>
          <Input
            id="invoiceNumber"
            placeholder="INV-001"
            {...register("invoiceNumber")}
          />
          {errors.invoiceNumber && (
            <p className="text-xs text-red-500">{errors.invoiceNumber.message}</p>
          )}
        </div>

        {/* Client */}
        <div className="space-y-2">
          <Label htmlFor="clientId">Client *</Label>
          <Select
            defaultValue={defaultValues?.clientId}
            onValueChange={(val) => setValue("clientId", val)}
          >
            <SelectTrigger id="clientId">
              <SelectValue placeholder="Select a client" />
            </SelectTrigger>
            <SelectContent>
              {clients.length === 0 ? (
                <SelectItem value="none" disabled>
                  No clients yet — create one first
                </SelectItem>
              ) : (
                clients.map((client) => (
                  <SelectItem key={client.id} value={client.id}>
                    {client.name}
                    {client.company ? ` · ${client.company}` : ""}
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
          {errors.clientId && (
            <p className="text-xs text-red-500">{errors.clientId.message}</p>
          )}
        </div>

        {/* Amount */}
        <div className="space-y-2">
          <Label htmlFor="amount">Amount *</Label>
          <div className="flex gap-2">
            <Select
              defaultValue={watch("currency") ?? "INR"}
              onValueChange={(val) => setValue("currency", val)}
            >
              <SelectTrigger className="w-24 shrink-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="INR">₹ INR</SelectItem>
                <SelectItem value="USD">$ USD</SelectItem>
                <SelectItem value="EUR">€ EUR</SelectItem>
                <SelectItem value="GBP">£ GBP</SelectItem>
              </SelectContent>
            </Select>
            <Input
              id="amount"
              type="number"
              step="0.01"
              placeholder="0.00"
              {...register("amount")}
            />
          </div>
          {errors.amount && (
            <p className="text-xs text-red-500">{errors.amount.message}</p>
          )}
        </div>

        {/* Due Date */}
        <div className="space-y-2">
          <Label htmlFor="dueDate">Due Date *</Label>
          <Input
            id="dueDate"
            type="date"
            min={format(new Date(), "yyyy-MM-dd")}
            {...register("dueDate")}
          />
          {errors.dueDate && (
            <p className="text-xs text-red-500">{errors.dueDate.message}</p>
          )}
        </div>

        {/* Description */}
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="description">Description</Label>
          <Input
            id="description"
            placeholder="Web development services, Q2 2025..."
            {...register("description")}
          />
        </div>

        {/* Notes */}
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="notes">Notes (internal)</Label>
          <Textarea
            id="notes"
            placeholder="Payment terms, bank details, follow-up notes..."
            rows={3}
            {...register("notes")}
          />
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-3 pt-2">
        <Button type="submit" disabled={isPending} className="min-w-32">
          {isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              {mode === "create" ? "Creating..." : "Saving..."}
            </>
          ) : mode === "create" ? (
            "Create Invoice"
          ) : (
            "Save Changes"
          )}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
          disabled={isPending}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
