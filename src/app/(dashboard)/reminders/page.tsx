import { db } from "@/lib/db";
import { Bell, CheckCircle, XCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { format } from "date-fns";
import Link from "next/link";

async function getAllReminders() {
  try {
    return await db.reminder.findMany({
      orderBy: { sentAt: "desc" },
      include: {
        invoice: {
          select: {
            id: true,
            invoiceNumber: true,
            client: { select: { name: true, email: true } },
          },
        },
      },
    });
  } catch {
    return [];
  }
}

export default async function RemindersPage() {
  const reminders = await getAllReminders();

  const successCount = reminders.filter((r) => r.success).length;
  const failCount = reminders.filter((r) => !r.success).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Reminder History</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Full audit log of every payment reminder sent
        </p>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-4">
            <p className="text-2xl font-bold">{reminders.length}</p>
            <p className="text-xs text-muted-foreground">Total Sent</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-2xl font-bold text-green-600">{successCount}</p>
            <p className="text-xs text-muted-foreground">Delivered</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-2xl font-bold text-red-500">{failCount}</p>
            <p className="text-xs text-muted-foreground">Failed</p>
          </CardContent>
        </Card>
      </div>

      {/* Reminder List */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">All Reminders</CardTitle>
        </CardHeader>
        <CardContent>
          {reminders.length === 0 ? (
            <div className="flex h-40 flex-col items-center justify-center gap-2 text-center">
              <Bell className="h-8 w-8 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">
                No reminders sent yet.
              </p>
              <p className="text-xs text-muted-foreground">
                Open an invoice and click{" "}
                <span className="font-medium">"Send Reminder"</span>.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {reminders.map((reminder) => (
                <div key={reminder.id} className="flex items-start gap-4 py-4">
                  {/* Status icon */}
                  <div className="mt-0.5 shrink-0">
                    {reminder.success ? (
                      <CheckCircle className="h-4 w-4 text-green-500" />
                    ) : (
                      <XCircle className="h-4 w-4 text-red-500" />
                    )}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium leading-tight">
                          {reminder.subject}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          To:{" "}
                          <span className="font-medium">
                            {reminder.invoice.client.name}
                          </span>{" "}
                          ({reminder.invoice.client.email})
                        </p>
                      </div>
                      <Link
                        href={`/invoices/${reminder.invoice.id}`}
                        className="shrink-0 text-xs text-primary hover:underline"
                      >
                        {reminder.invoice.invoiceNumber}
                      </Link>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {format(
                        new Date(reminder.sentAt),
                        "MMM d, yyyy 'at' h:mm a"
                      )}
                      {!reminder.success && (
                        <span className="ml-2 font-medium text-red-500">
                          · Failed to deliver
                        </span>
                      )}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
