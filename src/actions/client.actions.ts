"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";

// ── Zod Schemas ───────────────────────────────────────────────

const CreateClientSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  phone: z.string().optional(),
  company: z.string().optional(),
});

// .partial() makes all fields optional, then we add required id
const UpdateClientSchema = CreateClientSchema.partial().extend({
  id: z.string(),
});

// ── Action Return Type ────────────────────────────────────────
// Consistent shape for every action response — never throw raw errors
type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

// ── Actions ───────────────────────────────────────────────────

export async function createClient(
  formData: z.infer<typeof CreateClientSchema>
): Promise<ActionResult<{ id: string }>> {
  // 1. Validate input — never trust data coming from the client
  const parsed = CreateClientSchema.safeParse(formData);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  try {
    const client = await db.client.create({
      data: parsed.data,
      select: { id: true }, // only fetch what we need
    });

    revalidatePath("/clients"); // tell Next.js to refresh the clients page
    return { success: true, data: { id: client.id } };
  } catch (error: unknown) {
    // Handle unique constraint violation (duplicate email)
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code: string }).code === "P2002"
    ) {
      return { success: false, error: "A client with this email already exists." };
    }
    return { success: false, error: "Failed to create client. Please try again." };
  }
}

export async function getClients() {
  try {
    const clients = await db.client.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        // count invoices without fetching all invoice data
        _count: { select: { invoices: true } },
      },
    });
    return { success: true, data: clients };
  } catch {
    return { success: false, error: "Failed to fetch clients." };
  }
}

export async function getClientById(id: string) {
  try {
    const client = await db.client.findUnique({
      where: { id },
      include: { invoices: { orderBy: { createdAt: "desc" } } },
    });

    if (!client) return { success: false, error: "Client not found." };
    return { success: true, data: client };
  } catch {
    return { success: false, error: "Failed to fetch client." };
  }
}

export async function updateClient(
  formData: z.infer<typeof UpdateClientSchema>
): Promise<ActionResult<void>> {
  const parsed = UpdateClientSchema.safeParse(formData);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { id, ...data } = parsed.data;

  try {
    await db.client.update({ where: { id }, data });
    revalidatePath("/clients");
    return { success: true, data: undefined };
  } catch {
    return { success: false, error: "Failed to update client." };
  }
}

export async function deleteClient(id: string): Promise<ActionResult<void>> {
  try {
    // CASCADE in schema means all invoices + reminders are deleted automatically
    await db.client.delete({ where: { id } });
    revalidatePath("/clients");
    return { success: true, data: undefined };
  } catch {
    return { success: false, error: "Failed to delete client." };
  }
}
