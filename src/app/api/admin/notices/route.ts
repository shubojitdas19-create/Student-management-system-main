import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import type { RowDataPacket, ResultSetHeader } from "mysql2/promise";

interface NoticeRow extends RowDataPacket {
  id: number;
  title: string;
  content: string;
  target_audience: string;
  priority: string;
  publish_date: string;
  created_at: string;
}

export async function GET() {
  try {
    const notices = await dbQuery<NoticeRow[]>(
      "SELECT * FROM notices WHERE institute_id = 1 ORDER BY id DESC"
    );

    return NextResponse.json({ success: true, notices });
  } catch (error) {
    console.error("Error fetching notices:", error);
    return NextResponse.json(
      { error: "Failed to load notices" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { title, content, target_audience, priority } = body;

    if (!title || !content) {
      return NextResponse.json(
        { error: "Notice title and content are required" },
        { status: 400 }
      );
    }

    const result = await dbQuery<ResultSetHeader>(
      `INSERT INTO notices (
        institute_id, title, content, target_audience, priority, publish_date
      ) VALUES (1, ?, ?, ?, ?, CURDATE())`,
      [
        title,
        content,
        target_audience || "All",
        priority || "Normal",
      ]
    );

    return NextResponse.json({
      success: true,
      noticeId: result.insertId,
      message: "Notice published successfully",
    });
  } catch (error) {
    console.error("Error creating notice:", error);
    return NextResponse.json(
      { error: "Failed to publish notice" },
      { status: 500 }
    );
  }
}
