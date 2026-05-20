"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { resend, FROM_EMAIL } from "@/lib/email";
import { createRazorpayPaymentLink } from "@/lib/razorpay";

// ── Email Template ────────────────────────────────────────────
// Plain HTML email — no React Email dependency needed for MVP
// In production you'd use React Email for beautiful templates

function buildReminderEmail(data: {
  clientName: string;
  invoiceNumber: string;
  amount: number;
  currency: string;
  dueDate: Date;
  description?: string | null;
  businessName: string;
  paymentLink?: string | null;
}): { subject: string; html: string } {
  const formattedAmount = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: data.currency,
  }).format(data.amount);

  const formattedDueDate = new Intl.DateTimeFormat("en-IN", {
    dateStyle: "long",
  }).format(new Date(data.dueDate));

  const isOverdue = new Date(data.dueDate) < new Date();

  const subject = isOverdue
    ? `[OVERDUE] Invoice ${data.invoiceNumber} — Payment Required`
    : `Friendly Reminder: Invoice ${data.invoiceNumber} Due ${formattedDueDate}`;

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f9fafb; margin: 0; padding: 40px 20px;">
        <div style="max-width: 560px; margin: 0 auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.07);">
          
          <!-- Header -->
          <div style="background: ${isOverdue ? "#ef4444" : "#6366f1"}; padding: 32px; text-align: center;">
            <h1 style="color: white; margin: 0; font-size: 24px; font-weight: 700;">💸 PayPing</h1>
            <p style="color: rgba(255,255,255,0.85); margin: 8px 0 0; font-size: 14px;">
              ${isOverdue ? "⚠️ Payment Overdue" : "Payment Reminder"}
            </p>
          </div>

          <!-- Body -->
          <div style="padding: 32px;">
            <p style="font-size: 16px; color: #374151; margin: 0 0 24px;">
              Hi <strong>${data.clientName}</strong>,
            </p>
            <p style="font-size: 15px; color: #6b7280; line-height: 1.6; margin: 0 0 24px;">
              ${
                isOverdue
                  ? `This is a notice that payment for invoice <strong>${data.invoiceNumber}</strong> was due on <strong>${formattedDueDate}</strong> and is now overdue.`
                  : `This is a friendly reminder that invoice <strong>${data.invoiceNumber}</strong> is due on <strong>${formattedDueDate}</strong>.`
              }
            </p>

            <!-- Invoice Box -->
            <div style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; margin: 0 0 24px;">
              <div style="display: flex; justify-content: space-between; margin-bottom: 12px;">
                <span style="color: #6b7280; font-size: 14px;">Invoice Number</span>
                <span style="color: #111827; font-weight: 600; font-size: 14px;">${data.invoiceNumber}</span>
              </div>
              <div style="display: flex; justify-content: space-between; margin-bottom: 12px;">
                <span style="color: #6b7280; font-size: 14px;">Due Date</span>
                <span style="color: #111827; font-weight: 600; font-size: 14px;">${formattedDueDate}</span>
              </div>
              ${
                data.description
                  ? `<div style="margin-bottom: 12px;">
                      <span style="color: #6b7280; font-size: 14px;">Description</span><br/>
                      <span style="color: #111827; font-size: 14px;">${data.description}</span>
                    </div>`
                  : ""
              }
              <div style="border-top: 1px solid #e5e7eb; padding-top: 12px; margin-top: 4px; display: flex; justify-content: space-between; align-items: center;">
                <span style="color: #374151; font-size: 16px; font-weight: 600;">Amount Due</span>
                <span style="color: ${isOverdue ? "#ef4444" : "#6366f1"}; font-size: 22px; font-weight: 700;">${formattedAmount}</span>
              </div>
            </div>

            ${/* Payment section — Razorpay button only */
              data.paymentLink ? `
            <!-- Payment Actions -->
            <div style="text-align: center; margin: 28px 0;">

              ${data.paymentLink ? `
              <!-- Razorpay Primary Button (https link — works in all email clients) -->
              <a
                href="${data.paymentLink}"
                style="
                  display: inline-block;
                  background: ${isOverdue ? '#ef4444' : '#6366f1'};
                  color: white;
                  text-decoration: none;
                  padding: 14px 36px;
                  border-radius: 8px;
                  font-size: 16px;
                  font-weight: 700;
                  letter-spacing: 0.01em;
                "
              >
                💳 Pay Now — ${formattedAmount}
              </a>
              <p style="margin: 8px 0 0; font-size: 11px; color: #9ca3af;">
                Card · UPI · Netbanking · EMI — all accepted
              </p>` : ''}

            </div>` : ''
            }



            <p style="font-size: 14px; color: #9ca3af; text-align: center; margin: 0;">
              Questions? Reply to this email.
            </p>
          </div>

          <!-- Footer -->
          <div style="background: #f9fafb; padding: 20px 32px; border-top: 1px solid #f3f4f6; text-align: center;">
            <p style="font-size: 12px; color: #9ca3af; margin: 0;">
              Sent by <strong>${data.businessName}</strong> via PayPing
            </p>
          </div>
        </div>
      </body>
    </html>
  `;

  return { subject, html };
}

// ── Main Action ───────────────────────────────────────────────

export async function sendPaymentReminder(invoiceId: string) {
  // 1. Fetch the invoice with all related data we need for the email
  const invoice = await db.invoice.findUnique({
    where: { id: invoiceId },
    include: { client: true },
  });

  if (!invoice) {
    return { success: false, error: "Invoice not found." };
  }

  if (invoice.status === "PAID") {
    return { success: false, error: "Cannot send reminder for a paid invoice." };
  }

  // 2. Create Razorpay payment link (non-blocking — email sends even if this fails)
  const paymentLink = await createRazorpayPaymentLink({
    invoiceId: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    amount: invoice.amount,
    clientName: invoice.client.name,
    clientEmail: invoice.client.email,
    description: invoice.description,
  });

  // 3. Build the email content with payment link embedded
  const { subject, html } = buildReminderEmail({
    clientName: invoice.client.name,
    invoiceNumber: invoice.invoiceNumber,
    amount: invoice.amount,
    currency: invoice.currency,
    dueDate: invoice.dueDate,
    description: invoice.description,
    businessName: process.env.BUSINESS_NAME ?? "PayPing Business",
    paymentLink, // null if Razorpay keys not set or API failed
  });

  // 4. Send via Resend
  let emailSuccess = false;
  let emailError = "";

  try {
    const { error } = await resend.emails.send({
      from: FROM_EMAIL,
      to: invoice.client.email,
      subject,
      html,
    });

    if (error) {
      emailError = error.message;
    } else {
      emailSuccess = true;
    }
  } catch (err: unknown) {
    emailError = err instanceof Error ? err.message : "Unknown email error";
  }

  // 4. Log the reminder attempt in the database — regardless of success/failure
  // This is the audit trail — you always want to know what was sent and when
  try {
    await db.reminder.create({
      data: {
        invoiceId,
        subject,
        body: html,
        success: emailSuccess,
      },
    });
  } catch {
    // Logging failure shouldn't block the response
    console.error("Failed to log reminder to database");
  }

  revalidatePath(`/invoices/${invoiceId}`);
  revalidatePath("/invoices");

  if (!emailSuccess) {
    return {
      success: false,
      error: `Email failed to send: ${emailError}`,
    };
  }

  return {
    success: true,
    data: { message: `Reminder sent to ${invoice.client.email}` },
  };
}

// ── Reminder History ──────────────────────────────────────────

export async function getRemindersByInvoice(invoiceId: string) {
  try {
    const reminders = await db.reminder.findMany({
      where: { invoiceId },
      orderBy: { sentAt: "desc" },
    });
    return { success: true, data: reminders };
  } catch {
    return { success: false, error: "Failed to fetch reminders." };
  }
}

// ── Scheduled Reminders ───────────────────────────────────────

import {
  getScheduledReminders,
  toggleScheduledReminders,
} from "@/lib/reminder-scheduler";

export async function getScheduledRemindersForInvoice(invoiceId: string) {
  try {
    const scheduled = await getScheduledReminders(invoiceId);
    return { success: true, data: scheduled };
  } catch {
    return {
      success: false,
      error: "Failed to fetch scheduled reminders.",
    };
  }
}

export async function toggleScheduledRemindersForInvoice(
  invoiceId: string,
  enabled: boolean
) {
  try {
    const result = await toggleScheduledReminders(invoiceId, enabled);
    if (!result.success) {
      throw result.error;
    }
    revalidatePath(`/invoices/${invoiceId}`);
    return { success: true, data: { enabled } };
  } catch {
    return {
      success: false,
      error: "Failed to toggle scheduled reminders.",
    };
  }
}
