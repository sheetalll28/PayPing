import { NextRequest } from "next/server";
import crypto from "crypto";
import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";

// ── Razorpay Webhook Handler ─────────────────────────────────────
// Endpoint: POST /api/webhooks/razorpay
//
// Flow:
//   Client pays via Razorpay payment link
//   → Razorpay sends this webhook
//   → We verify the signature (prevent spoofing)
//   → We find the invoice from payment link notes
//   → We mark it PAID automatically
//
// Razorpay docs: https://razorpay.com/docs/webhooks/

export async function POST(request: NextRequest) {
  // 1. Read raw body — MUST use text(), not json()
  //    Signature verification requires the exact raw bytes
  const rawBody = await request.text();

  // 2. Verify the webhook signature
  //    Razorpay signs every webhook with HMAC SHA256 using your secret
  const signature = request.headers.get("x-razorpay-signature");
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

  if (!secret) {
    console.error("RAZORPAY_WEBHOOK_SECRET not set");
    return new Response("Webhook secret not configured", { status: 500 });
  }

  if (!signature) {
    return new Response("Missing signature", { status: 400 });
  }

  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");

  if (signature !== expectedSignature) {
    // Never process webhooks with invalid signatures — could be spoofed
    console.warn("Invalid Razorpay webhook signature — request rejected");
    return new Response("Invalid signature", { status: 400 });
  }

  // 3. Parse the verified payload
  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }

  const event = payload.event as string;
  console.log(`Razorpay webhook received: ${event}`);

  // 4. Handle payment_link.paid event
  if (event === "payment_link.paid") {
    try {
      const paymentLinkEntity = (
        payload.payload as Record<string, unknown>
      )?.payment_link as Record<string, unknown> | undefined;

      const entity = paymentLinkEntity?.entity as Record<string, unknown> | undefined;
      const notes = entity?.notes as Record<string, string> | undefined;
      const invoiceId = notes?.invoice_id;

      if (!invoiceId) {
        console.error("No invoice_id in payment link notes:", notes);
        // Return 200 so Razorpay doesn't retry — this isn't a transient error
        return new Response("No invoice_id in notes", { status: 200 });
      }

      // 5. Mark the invoice as PAID
      const invoice = await db.invoice.findUnique({ where: { id: invoiceId } });

      if (!invoice) {
        console.error(`Invoice ${invoiceId} not found`);
        return new Response("Invoice not found", { status: 200 });
      }

      if (invoice.status === "PAID") {
        // Already paid — idempotent, return 200
        return new Response("Already paid", { status: 200 });
      }

      await db.invoice.update({
        where: { id: invoiceId },
        data: { status: "PAID" },
      });

      // 6. Revalidate pages so UI reflects the change immediately
      revalidatePath(`/invoices/${invoiceId}`);
      revalidatePath("/invoices");
      revalidatePath("/");

      console.log(`✅ Invoice ${invoiceId} automatically marked as PAID via Razorpay webhook`);
    } catch (error) {
      console.error("Error processing payment_link.paid webhook:", error);
      // Return 500 so Razorpay retries (this IS a transient error)
      return new Response("Internal error", { status: 500 });
    }
  }

  // Return 200 for all other events (we just ignore them)
  return new Response("OK", { status: 200 });
}
