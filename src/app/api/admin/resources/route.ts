import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import { ensureMysqlSchema } from "@/lib/mysql-schema";
import { requireAdminApiSession } from "@/lib/mysql-session";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";

export async function GET() {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const [invRows, astRows] = await Promise.all([
      dbQuery<RowDataPacket[]>(
        "SELECT * FROM resources_inventory WHERE institute_id = 1 ORDER BY id DESC"
      ),
      dbQuery<RowDataPacket[]>(
        "SELECT * FROM resources_assets WHERE institute_id = 1 ORDER BY id DESC"
      ),
    ]);

    return NextResponse.json({
      success: true,
      inventory: invRows.map((x) => ({
        id: String(x.id),
        name: x.name,
        category: x.category || "General",
        quantity: Number(x.quantity || 0),
        unit: x.unit || "pcs",
        purchasePrice: Number(x.purchase_price || 0),
        supplier: x.supplier || "",
        purchaseDate: x.purchase_date || "",
        condition: x.item_condition || "Good",
        location: x.location || "",
        notes: x.notes || "",
        createdAt: x.created_at,
      })),
      assets: astRows.map((a) => ({
        id: String(a.id),
        assetCode: a.asset_code || "",
        name: a.name,
        category: a.category || "Equipment",
        location: a.location || "",
        purchaseCost: Number(a.purchase_cost || 0),
        purchaseDate: a.purchase_date || "",
        supplier: a.supplier || "",
        assignedTo: a.assigned_to || "",
        condition: a.item_condition || "Good",
        status: a.status || "Available",
        warranty: a.warranty || "",
        notes: a.notes || "",
        createdAt: a.created_at,
      })),
    });
  } catch (error) {
    console.error("Error loading resources/assets:", error);
    return NextResponse.json(
      { error: "Failed to load resources & assets." },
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
    const kind = String(body.kind || "inventory");

    if (kind === "asset") {
      const name = String(body.name || "").trim();
      if (!name) return NextResponse.json({ error: "Asset name required." }, { status: 400 });
      const res = await dbQuery<ResultSetHeader>(
        `INSERT INTO resources_assets (
          institute_id, asset_code, name, category, location, purchase_cost,
          purchase_date, supplier, assigned_to, item_condition, status, warranty, notes
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          body.assetCode || "",
          name,
          body.category || "Equipment",
          body.location || "",
          Number(body.purchaseCost || 0),
          body.purchaseDate || "",
          body.supplier || "",
          body.assignedTo || "",
          body.condition || "Good",
          body.status || "Available",
          body.warranty || "",
          body.notes || "",
        ]
      );
      return NextResponse.json({ success: true, id: String(res.insertId) });
    }

    const name = String(body.name || "").trim();
    if (!name) return NextResponse.json({ error: "Item name required." }, { status: 400 });
    const res = await dbQuery<ResultSetHeader>(
      `INSERT INTO resources_inventory (
        institute_id, name, category, quantity, unit, purchase_price,
        supplier, purchase_date, item_condition, location, notes
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name,
        body.category || "General",
        Number(body.quantity || 0),
        body.unit || "pcs",
        Number(body.purchasePrice || 0),
        body.supplier || "",
        body.purchaseDate || "",
        body.condition || "Good",
        body.location || "",
        body.notes || "",
      ]
    );
    return NextResponse.json({ success: true, id: String(res.insertId) });
  } catch (error) {
    console.error("Error saving resource/asset:", error);
    return NextResponse.json(
      { error: "Failed to save resource or asset." },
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
    const kind = String(body.kind || "inventory");
    const id = Number(body.id);
    if (!id) return NextResponse.json({ error: "ID required." }, { status: 400 });

    if (kind === "asset") {
      await dbQuery<ResultSetHeader>(
        `UPDATE resources_assets SET
          asset_code = ?, name = ?, category = ?, location = ?, purchase_cost = ?,
          purchase_date = ?, supplier = ?, assigned_to = ?, item_condition = ?,
          status = ?, warranty = ?, notes = ?
         WHERE id = ? AND institute_id = 1`,
        [
          body.assetCode || "",
          String(body.name || "").trim(),
          body.category || "Equipment",
          body.location || "",
          Number(body.purchaseCost || 0),
          body.purchaseDate || "",
          body.supplier || "",
          body.assignedTo || "",
          body.condition || "Good",
          body.status || "Available",
          body.warranty || "",
          body.notes || "",
          id,
        ]
      );
      return NextResponse.json({ success: true });
    }

    await dbQuery<ResultSetHeader>(
      `UPDATE resources_inventory SET
        name = ?, category = ?, quantity = ?, unit = ?, purchase_price = ?,
        supplier = ?, purchase_date = ?, item_condition = ?, location = ?, notes = ?
       WHERE id = ? AND institute_id = 1`,
      [
        String(body.name || "").trim(),
        body.category || "General",
        Number(body.quantity || 0),
        body.unit || "pcs",
        Number(body.purchasePrice || 0),
        body.supplier || "",
        body.purchaseDate || "",
        body.condition || "Good",
        body.location || "",
        body.notes || "",
        id,
      ]
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating resource/asset:", error);
    return NextResponse.json(
      { error: "Failed to update resource or asset." },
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
    const kind = searchParams.get("kind") || "inventory";
    const id = Number(searchParams.get("id"));
    if (!id) return NextResponse.json({ error: "ID required." }, { status: 400 });

    const table = kind === "asset" ? "resources_assets" : "resources_inventory";
    await dbQuery<ResultSetHeader>(
      `DELETE FROM ${table} WHERE id = ? AND institute_id = 1`,
      [id]
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting resource/asset:", error);
    return NextResponse.json(
      { error: "Failed to delete resource or asset." },
      { status: 500 }
    );
  }
}
