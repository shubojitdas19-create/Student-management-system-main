import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/mysql";
import { ensureMysqlSchema } from "@/lib/mysql-schema";
import { requireAdminApiSession } from "@/lib/mysql-session";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";

function parseNumericId(val: unknown, prefix: string): number | null {
  if (val === null || val === undefined || val === "") return null;
  const num = Number(String(val).replace(prefix, "").trim());
  return Number.isFinite(num) && num > 0 ? num : null;
}

export async function GET(request: Request) {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const { searchParams } = new URL(request.url);
    const paperId = searchParams.get("paperId");

    if (paperId) {
      const rows = await dbQuery<RowDataPacket[]>(
        "SELECT id, title, file_name, file_type, file_data FROM exam_question_papers WHERE id = ? AND institute_id = 1 LIMIT 1",
        [Number(paperId)]
      );
      const row = rows[0];
      if (!row || !row.file_data) {
        return NextResponse.json({ error: "Question paper file not found." }, { status: 404 });
      }
      return NextResponse.json({
        success: true,
        fileName: row.file_name,
        fileType: row.file_type || "application/pdf",
        fileData: row.file_data,
      });
    }

    const [examRows, paperRows, resultRows] = await Promise.all([
      dbQuery<RowDataPacket[]>(
        "SELECT * FROM exams WHERE institute_id = 1 ORDER BY id DESC"
      ),
      dbQuery<RowDataPacket[]>(
        "SELECT id, exam_id, title, file_name, file_type, created_at FROM exam_question_papers WHERE institute_id = 1 ORDER BY id DESC"
      ),
      dbQuery<RowDataPacket[]>(
        "SELECT * FROM exam_results WHERE institute_id = 1 ORDER BY id DESC"
      ),
    ]);

    const exams = examRows.map((e) => ({
      id: String(e.id),
      name: e.name,
      mode: e.mode || "Offline",
      batchId: e.batch_id ? `BAT-${e.batch_id}` : "",
      batchName: e.batch_name || "",
      subject: e.subject || "",
      examDate: e.exam_date ? String(e.exam_date).slice(0, 10) : "",
      totalMarks: Number(e.max_marks || 100),
      passingMarks: Number(e.passing_marks || 0),
      duration: Number(e.duration || 60),
      status: e.status || "Scheduled",
      createdAt: e.created_at,
    }));

    const papers = paperRows.map((p) => ({
      id: String(p.id),
      examId: String(p.exam_id),
      title: p.title,
      fileName: p.file_name,
      createdAt: p.created_at,
    }));

    const results = resultRows.map((r) => ({
      id: String(r.id),
      examId: String(r.exam_id),
      studentId: `STU-${r.student_id}`,
      studentName: r.student_name || "Student",
      admissionNo: r.admission_no || "",
      batchId: r.batch_id ? `BAT-${r.batch_id}` : "",
      batchName: r.batch_name || "",
      date: r.exam_date ? String(r.exam_date).slice(0, 10) : "",
      marks: Number(r.marks_obtained || 0),
      totalMarks: Number(r.total_marks || 100),
      remarks: r.remarks || "",
    }));

    return NextResponse.json({ success: true, exams, papers, results });
  } catch (error) {
    console.error("Error loading examinations:", error);
    return NextResponse.json(
      { error: "Failed to load examination data." },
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
    const kind = String(body.kind || "exam");

    if (kind === "paper") {
      const examId = Number(body.examId);
      const title = String(body.title || "").trim();
      const fileName = String(body.fileName || "paper.pdf").trim();
      if (!examId || !title || !body.fileData) {
        return NextResponse.json(
          { error: "Exam, paper title, and file data are required." },
          { status: 400 }
        );
      }
      const res = await dbQuery<ResultSetHeader>(
        `INSERT INTO exam_question_papers (institute_id, exam_id, title, file_name, file_type, file_data)
         VALUES (1, ?, ?, ?, ?, ?)`,
        [examId, title, fileName, body.fileType || "application/pdf", body.fileData]
      );
      return NextResponse.json({ success: true, id: String(res.insertId) });
    }

    if (kind === "result") {
      const examId = Number(body.examId);
      const studentId = parseNumericId(body.studentId, "STU-");
      const marks = Number(body.marks ?? 0);
      const totalMarks = Number(body.totalMarks ?? 100);
      if (!examId || !studentId) {
        return NextResponse.json(
          { error: "Exam and student are required." },
          { status: 400 }
        );
      }
      const pct = totalMarks > 0 ? (marks / totalMarks) * 100 : 0;
      const grade =
        pct >= 90
          ? "A+"
          : pct >= 80
            ? "A"
            : pct >= 70
              ? "B+"
              : pct >= 60
                ? "B"
                : pct >= 50
                  ? "C"
                  : pct >= 40
                    ? "D"
                    : "F";

      const existing = await dbQuery<RowDataPacket[]>(
        "SELECT id FROM exam_results WHERE institute_id = 1 AND exam_id = ? AND student_id = ? LIMIT 1",
        [examId, studentId]
      );

      if (existing[0]) {
        await dbQuery<ResultSetHeader>(
          `UPDATE exam_results SET
            marks_obtained = ?, grade = ?, remarks = ?, student_name = ?,
            admission_no = ?, batch_id = ?, batch_name = ?, total_marks = ?, exam_date = ?
           WHERE id = ? AND institute_id = 1`,
          [
            marks,
            grade,
            body.remarks || null,
            body.studentName || null,
            body.admissionNo || null,
            parseNumericId(body.batchId, "BAT-"),
            body.batchName || null,
            totalMarks,
            body.date || new Date().toISOString().slice(0, 10),
            existing[0].id,
          ]
        );
        return NextResponse.json({ success: true, id: String(existing[0].id) });
      }

      const res = await dbQuery<ResultSetHeader>(
        `INSERT INTO exam_results (
          institute_id, exam_id, student_id, student_name, admission_no,
          batch_id, batch_name, marks_obtained, total_marks, grade, remarks, exam_date
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          examId,
          studentId,
          body.studentName || null,
          body.admissionNo || null,
          parseNumericId(body.batchId, "BAT-"),
          body.batchName || null,
          marks,
          totalMarks,
          grade,
          body.remarks || null,
          body.date || new Date().toISOString().slice(0, 10),
        ]
      );
      return NextResponse.json({ success: true, id: String(res.insertId) });
    }

    // Create exam
    const name = String(body.name || "").trim();
    const subject = String(body.subject || "").trim();
    if (!name || !subject) {
      return NextResponse.json(
        { error: "Exam name and subject are required." },
        { status: 400 }
      );
    }

    const res = await dbQuery<ResultSetHeader>(
      `INSERT INTO exams (
        institute_id, batch_id, batch_name, name, subject, mode, exam_date,
        max_marks, passing_marks, duration, status
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        parseNumericId(body.batchId, "BAT-"),
        body.batchName || null,
        name,
        subject,
        body.mode === "Online" ? "Online" : "Offline",
        body.examDate || new Date().toISOString().slice(0, 10),
        Number(body.totalMarks || 100),
        Number(body.passingMarks || 0),
        Number(body.duration || 60),
        body.status || "Scheduled",
      ]
    );

    return NextResponse.json({ success: true, id: String(res.insertId) });
  } catch (error) {
    console.error("Error in exams POST:", error);
    return NextResponse.json(
      { error: "Failed to save examination data." },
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
    if (!id) {
      return NextResponse.json({ error: "Exam ID required." }, { status: 400 });
    }
    await dbQuery<ResultSetHeader>(
      `UPDATE exams SET
        batch_id = ?, batch_name = ?, name = ?, subject = ?, mode = ?,
        exam_date = ?, max_marks = ?, passing_marks = ?, duration = ?, status = ?
       WHERE id = ? AND institute_id = 1`,
      [
        parseNumericId(body.batchId, "BAT-"),
        body.batchName || null,
        String(body.name || "").trim(),
        String(body.subject || "").trim(),
        body.mode === "Online" ? "Online" : "Offline",
        body.examDate || new Date().toISOString().slice(0, 10),
        Number(body.totalMarks || 100),
        Number(body.passingMarks || 0),
        Number(body.duration || 60),
        body.status || "Scheduled",
        id,
      ]
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating exam:", error);
    return NextResponse.json({ error: "Failed to update exam." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    await ensureMysqlSchema();
    const auth = await requireAdminApiSession();
    if ("response" in auth) return auth.response;
    const { searchParams } = new URL(request.url);
    const kind = searchParams.get("kind") || "exam";
    const id = Number(searchParams.get("id"));
    if (!id) {
      return NextResponse.json({ error: "ID required." }, { status: 400 });
    }

    if (kind === "paper") {
      await dbQuery<ResultSetHeader>(
        "DELETE FROM exam_question_papers WHERE id = ? AND institute_id = 1",
        [id]
      );
    } else if (kind === "result") {
      await dbQuery<ResultSetHeader>(
        "DELETE FROM exam_results WHERE id = ? AND institute_id = 1",
        [id]
      );
    } else {
      await dbQuery<ResultSetHeader>(
        "DELETE FROM exam_question_papers WHERE exam_id = ? AND institute_id = 1",
        [id]
      );
      await dbQuery<ResultSetHeader>(
        "DELETE FROM exam_results WHERE exam_id = ? AND institute_id = 1",
        [id]
      );
      await dbQuery<ResultSetHeader>(
        "DELETE FROM exams WHERE id = ? AND institute_id = 1",
        [id]
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting exam item:", error);
    return NextResponse.json(
      { error: "Failed to delete examination record." },
      { status: 500 }
    );
  }
}
