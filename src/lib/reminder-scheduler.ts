import { db } from "@/lib/db";
import { resend, FROM_EMAIL } from "@/lib/email";
import { InvoiceStatus } from "@prisma/client";
import { addDays, format, isAfter, isBefore } from "date-fns";

// Reminder schedule: send reminders on due date, +3 days, +7 days, +14 days
const REMINDER_SCHEDULES = [0, 3, 7, 14]; // days offset from due date

interface ScheduleReminderResult {
  success: boolean;
  message: string;
  remindersScheduled?: number;
}

interface SendReminderResult {
  success: boolean;
  reminderId?: string;
  error?: string;
}

/**
 * Initialize scheduled reminders for a new invoice
 * Call this when an invoice is created
 */
export async function initializeScheduledReminders(
  invoiceId: string
): Promise<ScheduleReminderResult> {
  try {
    // Create scheduled reminder records for each offset
    const created = await Promise.all(
      REMINDER_SCHEDULES.map((daysOffset) =>
        db.scheduledReminder.create({
          data: {
            invoiceId,
            daysOffset,
            isEnabled: true,
          },
        })
      )
    );

    return {
      success: true,
      message: `Created ${created.length} scheduled reminders`,
      remindersScheduled: created.length,
    };
  } catch (error) {
    console.error("Error initializing scheduled reminders:", error);
    return {
      success: false,
      message: `Failed to initialize scheduled reminders: ${error}`,
    };
  }
}

/**
 * Process all due reminders
 * Call this from a cron job (daily recommended)
 */
export async function processDueReminders(): Promise<{
  totalProcessed: number;
  successful: number;
  failed: number;
  details: SendReminderResult[];
}> {
  const results: SendReminderResult[] = [];
  let successful = 0;
  let failed = 0;

  try {
    // Find all scheduled reminders that are enabled
    const scheduledReminders = await db.scheduledReminder.findMany({
      where: { isEnabled: true },
      include: {
        invoice: {
          include: {
            client: true,
            reminders: true,
          },
        },
      },
    });

    const now = new Date();

    for (const scheduled of scheduledReminders) {
      // Calculate when this reminder should be sent
      const scheduleDate = addDays(scheduled.invoice.dueDate, scheduled.daysOffset);

      // Check if it's time to send (should be sent if we're past the schedule date)
      const shouldSend =
        isBefore(scheduleDate, now) &&
        (!scheduled.lastSentAt || isAfter(now, addDays(scheduled.lastSentAt, 1))); // Don't send more than once per day

      if (!shouldSend) {
        continue;
      }

      // Check if invoice is not already paid
      if (scheduled.invoice.status === "PAID") {
        continue;
      }

      // Send the reminder email
      const sendResult = await sendScheduledReminder(scheduled, now);
      results.push(sendResult);

      if (sendResult.success) {
        successful++;
      } else {
        failed++;
      }
    }

    return {
      totalProcessed: results.length,
      successful,
      failed,
      details: results,
    };
  } catch (error) {
    console.error("Error processing due reminders:", error);
    return {
      totalProcessed: 0,
      successful: 0,
      failed: 1,
      details: [
        {
          success: false,
          error: `Error processing reminders: ${error}`,
        },
      ],
    };
  }
}

/**
 * Send an individual scheduled reminder
 */
async function sendScheduledReminder(
  scheduled: any,
  sentAt: Date
): Promise<SendReminderResult> {
  try {
    const invoice = scheduled.invoice;
    const client = invoice.client;

    // Determine if overdue
    const isOverdue = isBefore(invoice.dueDate, new Date());

    // Build email
    const subject = isOverdue
      ? `[OVERDUE] Invoice ${invoice.invoiceNumber} — Payment Required`
      : `Reminder: Invoice ${invoice.invoiceNumber} Due ${format(invoice.dueDate, "MMM d, yyyy")}`;

    const formattedAmount = new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: invoice.currency,
    }).format(invoice.amount);

    const formattedDueDate = new Intl.DateTimeFormat("en-IN", {
      dateStyle: "long",
    }).format(invoice.dueDate);

    const body = `
Hi ${client.name},

${
  isOverdue
    ? `This is a notice that payment for invoice ${invoice.invoiceNumber} was due on ${formattedDueDate} and is now overdue.`
    : `This is a friendly reminder that invoice ${invoice.invoiceNumber} is due on ${formattedDueDate}.`
}

Invoice Details:
- Invoice Number: ${invoice.invoiceNumber}
- Amount: ${formattedAmount}
- Due Date: ${formattedDueDate}
${invoice.description ? `- Description: ${invoice.description}` : ""}

Please arrange payment at your earliest convenience. If payment has already been made, please disregard this message.

Thank you,
PayPing Team
    `;

    // Send via Resend
    let emailSuccess = false;
    try {
      await resend.emails.send({
        from: FROM_EMAIL,
        to: client.email,
        subject,
        html: body,
      });
      emailSuccess = true;
    } catch (emailError) {
      console.error(
        `Failed to send email to ${client.email}:`,
        emailError
      );
      emailSuccess = false;
    }

    // Record the reminder in database
    const reminder = await db.reminder.create({
      data: {
        invoiceId: invoice.id,
        subject,
        body,
        success: emailSuccess,
        sentAt,
      },
    });

    // Update scheduled reminder's lastSentAt
    await db.scheduledReminder.update({
      where: { id: scheduled.id },
      data: { lastSentAt: sentAt },
    });

    return {
      success: emailSuccess,
      reminderId: reminder.id,
    };
  } catch (error) {
    console.error("Error sending scheduled reminder:", error);
    return {
      success: false,
      error: String(error),
    };
  }
}

/**
 * Enable/disable automatic reminders for an invoice
 */
export async function toggleScheduledReminders(
  invoiceId: string,
  enabled: boolean
) {
  try {
    await db.scheduledReminder.updateMany({
      where: { invoiceId },
      data: { isEnabled: enabled },
    });
    return { success: true };
  } catch (error) {
    console.error("Error toggling scheduled reminders:", error);
    return { success: false, error };
  }
}

/**
 * Get scheduled reminders for an invoice
 */
export async function getScheduledReminders(invoiceId: string) {
  try {
    return await db.scheduledReminder.findMany({
      where: { invoiceId },
      orderBy: { daysOffset: "asc" },
    });
  } catch (error) {
    console.error("Error fetching scheduled reminders:", error);
    return [];
  }
}
