import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { dbQuery } from "@/lib/mysql";
import {
  extractRegConfigFromInstitute,
  formatRegistrationNumber,
  type RegistrationNumberConfig,
} from "@/lib/registration-number";

interface InstituteRegRow extends RowDataPacket {
  reg_prefix: string | null;
  reg_suffix: string | null;
  reg_separator: string | null;
  reg_year_format: string | null;
  reg_digits: number | null;
  reg_next_number: number | null;
  academic_year: string | null;
}

export async function getInstituteRegConfig(instituteId = 1): Promise<{
  config: RegistrationNumberConfig;
  academicYear: string | null;
}> {
  const rows = await dbQuery<InstituteRegRow[]>(
    `SELECT reg_prefix, reg_suffix, reg_separator, reg_year_format, reg_digits, reg_next_number, academic_year
     FROM institutes WHERE id = ? LIMIT 1`,
    [instituteId]
  );
  const row = rows[0] || null;
  return {
    config: extractRegConfigFromInstitute(row),
    academicYear: row?.academic_year || null,
  };
}

export async function allocateRegistrationNumber(
  options: {
    manualNumber?: string | null;
    autoGenerate?: boolean;
    instituteId?: number;
  } = {}
): Promise<{
  registrationNo: string;
  usedAutoSequence: number | null;
}> {
  const instituteId = options.instituteId ?? 1;
  const manual = String(options.manualNumber || "").trim();
  const { config, academicYear } = await getInstituteRegConfig(instituteId);

  if (manual && !options.autoGenerate) {
    const previewCurrent = formatRegistrationNumber(config, config.nextNumber, academicYear);
    return {
      registrationNo: manual,
      usedAutoSequence: manual === previewCurrent ? config.nextNumber : null,
    };
  }

  let seq = config.nextNumber;
  for (let guard = 0; guard < 500; guard += 1) {
    const candidate = formatRegistrationNumber(config, seq, academicYear);
    const existing = await dbQuery<RowDataPacket[]>(
      "SELECT id FROM students WHERE institute_id = ? AND admission_no = ? LIMIT 1",
      [instituteId, candidate]
    );
    if (existing.length === 0) {
      return { registrationNo: candidate, usedAutoSequence: seq };
    }
    seq += 1;
  }

  const fallback = `${formatRegistrationNumber(config, seq, academicYear)}-${Date.now().toString().slice(-4)}`;
  return { registrationNo: fallback, usedAutoSequence: seq };
}

export async function commitRegistrationSequence(
  usedSequence: number | null,
  instituteId = 1
): Promise<void> {
  if (!usedSequence || usedSequence < 1) return;
  await dbQuery<ResultSetHeader>(
    "UPDATE institutes SET reg_next_number = GREATEST(COALESCE(reg_next_number, 1), ?) WHERE id = ?",
    [usedSequence + 1, instituteId]
  );
}
