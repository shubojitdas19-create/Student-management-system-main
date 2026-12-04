import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import { ensureMysqlSchema } from "@/lib/mysql-schema";
import { requireAdminApiSession } from "@/lib/mysql-session";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";

export async function GET(request: Request) {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const { searchParams } = new URL(request.url);
    const kind = searchParams.get("kind");

    const [tplRows, issRows, galRows] = await Promise.all([
      kind
        ? dbQuery<RowDataPacket[]>(
            "SELECT * FROM document_templates WHERE institute_id = 1 AND kind = ? ORDER BY id DESC",
            [kind]
          )
        : dbQuery<RowDataPacket[]>(
            "SELECT * FROM document_templates WHERE institute_id = 1 ORDER BY id DESC"
          ),
      kind
        ? dbQuery<RowDataPacket[]>(
            "SELECT * FROM issued_documents WHERE institute_id = 1 AND kind = ? ORDER BY id DESC",
            [kind]
          )
        : dbQuery<RowDataPacket[]>(
            "SELECT * FROM issued_documents WHERE institute_id = 1 ORDER BY id DESC"
          ),
      dbQuery<RowDataPacket[]>(
        "SELECT * FROM gallery_items WHERE institute_id = 1 ORDER BY id DESC"
      ),
    ]);

    const parseJson = (str: unknown) => {
      try {
        return typeof str === "string" ? JSON.parse(str) : {};
      } catch {
        return {};
      }
    };

    return NextResponse.json({
      success: true,
      templates: tplRows.map((t) => ({
        ...parseJson(t.payload_json),
        id: String(t.id),
        kind: t.kind,
        name: t.name,
        createdAt: t.created_at,
        updatedAt: t.updated_at,
      })),
      issued: issRows.map((i) => ({
        ...parseJson(i.payload_json),
        id: String(i.id),
        kind: i.kind,
        studentId: i.student_id,
        studentName: i.student_name,
        templateId: i.template_id,
        issueDate: i.issue_date,
        createdAt: i.created_at,
      })),
      gallery: galRows.map((g) => ({
        ...parseJson(g.payload_json),
        id: String(g.id),
        title: g.title,
        category: g.category || "Achievement",
        status: g.status || "Published",
        imageData: g.image_data,
        image: g.image_data,
        createdAt: g.created_at,
      })),
    });
  } catch (error) {
    console.error("Error loading documents & gallery:", error);
    return NextResponse.json(
      { error: "Failed to load documents and achievements." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const body = await request.json();
    const type = String(body.type || "template");

    if (type === "issued") {
      const items = Array.isArray(body.items) ? body.items : [body];
      for (const item of items) {
        await dbQuery<ResultSetHeader>(
          `INSERT INTO issued_documents (
            institute_id, kind, student_id, student_name, template_id, issue_date, payload_json
          ) VALUES (1, ?, ?, ?, ?, ?, ?)`,
          [
            item.kind || "id-cards",
            String(item.studentId || ""),
            String(item.studentName || "Student"),
            String(item.templateId || ""),
            item.issueDate || new Date().toISOString().slice(0, 10),
            JSON.stringify(item),
          ]
        );
      }
      return NextResponse.json({ success: true });
    }

    if (type === "gallery") {
      const title = String(body.title || "").trim();
      const imageData = String(body.imageData || body.image || "");
      if (!title || !imageData) {
        return NextResponse.json(
          { error: "Title and photo are required." },
          { status: 400 }
        );
      }
      const rest = { ...body };
      delete rest.imageData;
      delete rest.image;
      const res = await dbQuery<ResultSetHeader>(
        `INSERT INTO gallery_items (
          institute_id, title, category, status, image_data, payload_json
        ) VALUES (1, ?, ?, ?, ?, ?)`,
        [
          title,
          body.category || "Achievement",
          body.status || "Published",
          imageData,
          JSON.stringify(rest),
        ]
      );
      return NextResponse.json({ success: true, id: String(res.insertId) });
    }

    // Template
    const kind = String(body.kind || "id-cards");
    const name = String(body.name || body.title || "Untitled Template").trim();
    const existingId = Number(body.id);

    if (existingId > 0) {
      await dbQuery<ResultSetHeader>(
        `UPDATE document_templates SET name = ?, payload_json = ? WHERE id = ? AND institute_id = 1`,
        [name, JSON.stringify(body), existingId]
      );
      return NextResponse.json({ success: true, id: String(existingId) });
    }

    const res = await dbQuery<ResultSetHeader>(
      `INSERT INTO document_templates (institute_id, kind, name, payload_json)
       VALUES (1, ?, ?, ?)`,
      [kind, name, JSON.stringify(body)]
    );
    return NextResponse.json({ success: true, id: String(res.insertId) });
  } catch (error) {
    console.error("Error saving document/gallery item:", error);
    return NextResponse.json(
      { error: "Failed to save document or achievement." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const body = await request.json();
    const id = Number(body.id);
    if (!id) return NextResponse.json({ error: "ID required." }, { status: 400 });

    if (body.type === "gallery") {
      const { imageData, image, ...rest } = body;
      await dbQuery<ResultSetHeader>(
        `UPDATE gallery_items SET
          title = COALESCE(?, title), category = COALESCE(?, category),
          status = COALESCE(?, status), image_data = COALESCE(?, image_data), payload_json = ?
         WHERE id = ? AND institute_id = 1`,
        [
          body.title,
          body.category,
          body.status,
          imageData || image,
          JSON.stringify(rest),
          id,
        ]
      );
      return NextResponse.json({ success: true });
    }

    await dbQuery<ResultSetHeader>(
      `UPDATE document_templates SET name = ?, payload_json = ? WHERE id = ? AND institute_id = 1`,
      [String(body.name || "Untitled"), JSON.stringify(body), id]
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating document/gallery:", error);
    return NextResponse.json(
      { error: "Failed to update record." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type") || "template";
    const id = Number(searchParams.get("id"));
    if (!id) return NextResponse.json({ error: "ID required." }, { status: 400 });

    const table =
      type === "gallery"
        ? "gallery_items"
        : type === "issued"
          ? "issued_documents"
          : "document_templates";
    await dbQuery<ResultSetHeader>(
      `DELETE FROM ${table} WHERE id = ? AND institute_id = 1`,
      [id]
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting document/gallery item:", error);
    return NextResponse.json(
      { error: "Failed to delete record." },
      { status: 500 }
    );
  }
}
