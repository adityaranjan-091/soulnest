import { NextResponse, type NextRequest } from "next/server";
import { promoteDueScheduledPosts } from "@/lib/scheduled";

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const publishedCount = await promoteDueScheduledPosts();
  return NextResponse.json({ ok: true, publishedCount });
}
