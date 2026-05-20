import { db } from "@/lib/db";
import { resend, FROM_EMAIL } from "@/lib/email";
import { addDays } from "date-fns";

// Vercel Cron: runs every day at 2 AM UTC
export async function GET(request: Request) {
  // Verify the request is from Vercel
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Find all invoices that are overdue or will become overdue
    const invoices = await db.invoice.findMany({
      where: {
        status: { in: ["PENDING", "OVERDUE"] },
      },
      include: {
        client: true,
        scheduledReminders: true,
      },
    });

    let sentCount = 0;
    const now = new Date();

    for (const invoice of invoices) {
      // Check each scheduled reminder (0, 3, 7, 14 days after due date)
      const remindersToSend = [0, 3, 7, 14];

      for (const daysOffset of remindersToSend) {
        const reminderDate = addDays(invoice.dueDate, daysOffset);
        const reminderDateStart = new Date(reminderDate);
        reminderDateStart.setHours(0, 0, 0, 0);
        const reminderDateEnd = new Date(reminderDate);
        reminderDateEnd.setHours(23, 59, 59, 999);

        // Check if today is the reminder date
        if (now >= reminderDateStart && now < reminderDateEnd) {
          // Get or create scheduled reminder
          let scheduledReminder = invoice.scheduledReminders.find(
            (r) => r.daysOffset === daysOffset
          );

          if (!scheduledReminder) {
            scheduledReminder = await db.scheduledReminder.create({
              data: {
                invoiceId: invoice.id,
                daysOffset,
                lastSentAt: now,
              },
            });
          } else if (!scheduledReminder.lastSentAt) {
            // Mark as sent today
            await db.scheduledReminder.update({
              where: { id: scheduledReminder.id },
              data: { lastSentAt: now },
            });
          } else {
            // Check if already sent today
            const lastSent = new Date(scheduledReminder.lastSentAt);
            lastSent.setHours(0, 0, 0, 0);
            if (lastSent.getTime() === reminderDateStart.getTime()) {
              continue; // Already sent today
            }
            // Update last sent time
            await db.scheduledReminder.update({
              where: { id: scheduledReminder.id },
              data: { lastSentAt: now },
            });
          }

          // Send the reminder email
          try {
            const isOverdue = invoice.dueDate < now;
            const subject = isOverdue
              ? `[OVERDUE] Invoice ${invoice.invoiceNumber} — Payment Required`
              : `Friendly Reminder: Invoice ${invoice.invoiceNumber} Due Soon`;

            const html = `
              <!DOCTYPE html>
              <html>
                <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;">
                  <p>Hi ${invoice.client.name},</p>
                  <p>${
                    isOverdue
                      ? `This is a notice that payment for invoice <strong>${invoice.invoiceNumber}</strong> is now overdue.`
                      : `This is a friendly reminder that invoice <strong>${invoice.invoiceNumber}</strong> is due on <strong>${invoice.dueDate.toLocaleDateString()}</strong>.`
                  }</p>
                  <p><strong>Amount:</strong> ${new Intl.NumberFormat("en-IN", {
                    style: "currency",
                    currency: invoice.currency,
                  }).format(invoice.amount)}</p>
                  <p>Please arrange payment at your earliest convenience.</p>
                </body>
              </html>
            `;

            await resend.emails.send({
              from: FROM_EMAIL,
              to: invoice.client.email,
              subject,
              html,
            });

            sentCount++;
          } catch (emailError) {
            console.error(
              `Failed to send reminder for invoice ${invoice.id}:`,
              emailError
            );
          }
        }
      }
    }

    return Response.json({
      success: true,
      message: `Sent ${sentCount} reminders`,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Cron job error:", error);
    return Response.json(
      { error: "Failed to process reminders", details: String(error) },
      { status: 500 }
    );
  }
}
