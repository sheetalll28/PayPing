"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { initializeScheduledReminders } from "@/lib/reminder-scheduler";
import { InvoiceStatus } from "@/generated/prisma";

// ── Zod Schemas ───────────────────────────────────────────────

const CreateInvoiceSchema = z.object({
  invoiceNumber: z.string().min(1, "Invoice number is required"),
  amount: z.number().positive("Amount must be greater than 0"),
  currency: z.string(),
  dueDate: z.string().min(1, "Due date is required"), // string from form, converted to Date below
  description: z.string().optional(),
  notes: z.string().optional(),
  clientId: z.string().min(1, "Client is required"),
});

const UpdateInvoiceSchema = CreateInvoiceSchema.partial().extend({
  id: z.string(),
});

// ── Actions ───────────────────────────────────────────────────

export async function createInvoice(
  formData: z.infer<typeof CreateInvoiceSchema>
) {
  const parsed = CreateInvoiceSchema.safeParse(formData);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  try {
    const invoice = await db.invoice.create({
      data: {
        ...parsed.data,
        dueDate: new Date(parsed.data.dueDate), // convert string → Date here
      },
      select: { id: true },
    });

    // Initialize scheduled reminders for this invoice
    await initializeScheduledReminders(invoice.id);

    revalidatePath("/invoices");
    revalidatePath("/");
    return { success: true, data: { id: invoice.id } };
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code: string }).code === "P2002"
    ) {
      return { success: false, error: "An invoice with this number already exists." };
    }
    return { success: false, error: "Failed to create invoice." };
  }
}

export async function getInvoices(filters?: {
  status?: InvoiceStatus;
  search?: string;
}) {
  try {
    const invoices = await db.invoice.findMany({
      where: {
        // Only apply filters if they are provided
        ...(filters?.status && { status: filters.status }),
        ...(filters?.search && {
          OR: [
            { invoiceNumber: { contains: filters.search, mode: "insensitive" } },
            { client: { name: { contains: filters.search, mode: "insensitive" } } },
            { client: { email: { contains: filters.search, mode: "insensitive" } } },
          ],
        }),
      },
      include: {
        client: { select: { id: true, name: true, email: true, company: true } },
        _count: { select: { reminders: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return { success: true, data: invoices };
  } catch {
    return { success: false, error: "Failed to fetch invoices." };
  }
}

export async function getInvoiceById(id: string) {
  try {
    const invoice = await db.invoice.findUnique({
      where: { id },
      include: {
        client: true,
        reminders: { orderBy: { sentAt: "desc" } },
      },
    });

    if (!invoice) return { success: false, error: "Invoice not found." };
    return { success: true, data: invoice };
  } catch {
    return { success: false, error: "Failed to fetch invoice." };
  }
}

export async function updateInvoiceStatus(
  id: string,
  status: InvoiceStatus
) {
  try {
    await db.invoice.update({ where: { id }, data: { status } });
    revalidatePath("/invoices");
    revalidatePath("/");
    return { success: true, data: undefined };
  } catch {
    return { success: false, error: "Failed to update invoice status." };
  }
}

export async function updateInvoice(
  formData: z.infer<typeof UpdateInvoiceSchema>
) {
  const parsed = UpdateInvoiceSchema.safeParse(formData);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { id, dueDate, ...rest } = parsed.data;
  const updateData = {
    ...rest,
    ...(dueDate && { dueDate: new Date(dueDate) }),
  };

  try {
    await db.invoice.update({ where: { id }, data: updateData });
    revalidatePath("/invoices");
    return { success: true, data: undefined };
  } catch {
    return { success: false, error: "Failed to update invoice." };
  }
}

export async function deleteInvoice(id: string) {
  try {
    await db.invoice.delete({ where: { id } });
    revalidatePath("/invoices");
    revalidatePath("/");
    return { success: true, data: undefined };
  } catch {
    return { success: false, error: "Failed to delete invoice." };
  }
}

// ── Dashboard Stats ───────────────────────────────────────────
// This is a read-heavy query that aggregates data for the summary dashboard

export async function getDashboardStats() {
  try {
    const [totalInvoices, paid, overdue, pending, recentInvoices] =
      await Promise.all([
        db.invoice.count(),
        db.invoice.aggregate({
          where: { status: "PAID" },
          _sum: { amount: true },
          _count: true,
        }),
        db.invoice.aggregate({
          where: { status: "OVERDUE" },
          _sum: { amount: true },
          _count: true,
        }),
        db.invoice.aggregate({
          where: { status: "PENDING" },
          _sum: { amount: true },
          _count: true,
        }),
        db.invoice.findMany({
          take: 5,
          orderBy: { createdAt: "desc" },
          include: {
            client: { select: { name: true, company: true } },
          },
        }),
      ]);

    return {
      success: true,
      data: {
        totalInvoices,
        paid: { count: paid._count, amount: paid._sum.amount ?? 0 },
        overdue: { count: overdue._count, amount: overdue._sum.amount ?? 0 },
        pending: { count: pending._count, amount: pending._sum.amount ?? 0 },
        recentInvoices,
      },
    };
  } catch {
    return { success: false, error: "Failed to fetch dashboard stats." };
  }
}

// ── Overdue Auto-Update ───────────────────────────────────────
// Call this periodically (e.g., in a cron job or on page load)
// to automatically mark past-due invoices as OVERDUE

export async function markOverdueInvoices() {
  try {
    const result = await db.invoice.updateMany({
      where: {
        status: "PENDING",
        dueDate: { lt: new Date() }, // lt = less than = before today
      },
      data: { status: "OVERDUE" },
    });

    revalidatePath("/invoices");
    revalidatePath("/");
    return { success: true, data: { updated: result.count } };
  } catch {
    return { success: false, error: "Failed to mark overdue invoices." };
  }
}
