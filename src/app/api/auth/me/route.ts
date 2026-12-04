import { NextResponse } from "next/server";
import { ensureMysqlSchema } from "@/lib/mysql-schema";
import { getAuthenticatedMysqlUser } from "@/lib/mysql-session";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureMysqlSchema();
    const user = await getAuthenticatedMysqlUser();
    if (!user) {
      return NextResponse.json({ authenticated: false, user: null });
    }
    return NextResponse.json({ authenticated: true, user });
  } catch (error) {
    console.error("Error loading current user:", error);
    return NextResponse.json(
      { error: "Unable to load profile." },
      { status: 500 }
    );
  }
}
