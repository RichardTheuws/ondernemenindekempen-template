import { db } from "@/lib/db";
import { businesses } from "@/lib/db/schema";
import { count } from "drizzle-orm";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
	try {
		db.select({ total: count() }).from(businesses).get();
		return NextResponse.json({
			status: "ok",
			timestamp: new Date().toISOString(),
		});
	} catch (_error) {
		return NextResponse.json({ status: "error", message: "Database unavailable" }, { status: 503 });
	}
}
