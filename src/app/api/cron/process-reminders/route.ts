import { processDueReminders } from "@/lib/reminder-scheduler";
import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/cron/process-reminders
 *
 * This endpoint processes all overdue reminders.
 * Should be called by an external cron service (e.g., EasyCron, cron-job.org, Vercel Cron)
 *
 * Security: Protected by a secret token in Authorization header
 * Deploy-time: Add CRON_SECRET to environment variables
 */
export async function POST(request: NextRequest) {
  try {
    // Verify the cron secret
    const authHeader = request.headers.get("authorization");
    const expectedSecret = process.env.CRON_SECRET;

    if (!expectedSecret) {
      console.warn(
        "CRON_SECRET not set in environment variables. Endpoint is unprotected!"
      );
    }

    if (expectedSecret && authHeader !== `Bearer ${expectedSecret}`) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    console.log("[Cron] Processing due reminders...");

    const result = await processDueReminders();

    console.log("[Cron] Processing complete:", result);

    return NextResponse.json(
      {
        success: true,
        message: "Reminders processed successfully",
        ...result,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[Cron] Error processing reminders:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Failed to process reminders",
        details: String(error),
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/cron/process-reminders
 *
 * Health check endpoint
 */
export async function GET(request: NextRequest) {
  try {
    // Verify the cron secret
    const authHeader = request.headers.get("authorization");
    const expectedSecret = process.env.CRON_SECRET;

    if (expectedSecret && authHeader !== `Bearer ${expectedSecret}`) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Cron endpoint is ready. Use POST to process reminders.",
        endpoint: "POST /api/cron/process-reminders",
        required_header: "Authorization: Bearer <CRON_SECRET>",
      },
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: String(error) },
      { status: 500 }
    );
  }
}
