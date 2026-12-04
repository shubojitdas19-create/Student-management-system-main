import type { RowDataPacket } from "mysql2/promise";
import { dbQuery } from "@/lib/mysql";

const globalForSchema = globalThis as typeof globalThis & {
  __studentflowSchemaPromise?: Promise<void> | null;
};

interface ColumnRow extends RowDataPacket {
  COLUMN_NAME: string;
}

async function ensureTableColumns(
  table: string,
  columns: { name: string; definition: string }[]
) {
  const existingRows = await dbQuery<ColumnRow[]>(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
    [table]
  );
  const existing = new Set(existingRows.map((row) => row.COLUMN_NAME.toLowerCase()));
  const missing = columns.filter((col) => !existing.has(col.name.toLowerCase()));

  if (missing.length > 0) {
    const clauses = missing.map(
      (col) => `ADD COLUMN \`${col.name}\` ${col.definition}`
    );
    await dbQuery(`ALTER TABLE \`${table}\` ${clauses.join(", ")}`);
  }
}

async function initializeMysqlSchema(): Promise<void> {
  // Fast single-query check so warm/existing databases skip 40 DDL round-trips on boot
  const checkRows = await dbQuery<RowDataPacket[]>(
    `SELECT
      (SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('families','enquiries','finance_transactions','finance_accounts','staff_attendance','staff_leaves','staff_payroll','exam_question_papers','learning_records','calendar_events','notifications','ops_schedules','ops_tasks','ops_resources','resources_inventory','resources_assets','document_templates','issued_documents','gallery_items','app_roles','app_role_permissions','audit_logs','system_backups','module_records')) AS tbl_count,
      (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'institutes' AND COLUMN_NAME = 'reg_next_number') AS has_inst_reg_cfg,
      (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'notices' AND COLUMN_NAME = 'publish_at') AS has_notice_pub`
  ).catch(() => []);
  const check = checkRows[0];
  if (
    check &&
    Number(check.tbl_count || 0) >= 24 &&
    Number(check.has_inst_reg_cfg || 0) >= 1 &&
    Number(check.has_notice_pub || 0) >= 1
  ) {
    return;
  }

  // 1. Ensure new relational & module tables exist
  const createStatements = [
    `CREATE TABLE IF NOT EXISTS families (
      id INT AUTO_INCREMENT PRIMARY KEY,
      institute_id INT NOT NULL DEFAULT 1,
      family_name VARCHAR(150) NOT NULL,
      father_name VARCHAR(150) NULL,
      mother_name VARCHAR(150) NULL,
      guardian_name VARCHAR(150) NULL,
      phone VARCHAR(50) NULL,
      alternate_phone VARCHAR(50) NULL,
      email VARCHAR(150) NULL,
      address TEXT NULL,
      city VARCHAR(100) NULL,
      state VARCHAR(100) NULL,
      pincode VARCHAR(20) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY idx_families_inst (institute_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS enquiries (
      id INT AUTO_INCREMENT PRIMARY KEY,
      institute_id INT NOT NULL DEFAULT 1,
      student_name VARCHAR(150) NOT NULL,
      phone VARCHAR(50) NULL,
      email VARCHAR(150) NULL,
      interested_course VARCHAR(150) NULL,
      source VARCHAR(80) NOT NULL DEFAULT 'Website',
      status VARCHAR(40) NOT NULL DEFAULT 'New',
      notes TEXT NULL,
      follow_up_date VARCHAR(20) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY idx_enquiries_inst (institute_id, status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS finance_transactions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      institute_id INT NOT NULL DEFAULT 1,
      type VARCHAR(20) NOT NULL DEFAULT 'expense',
      category VARCHAR(100) NOT NULL,
      description TEXT NOT NULL,
      amount DECIMAL(12,2) NOT NULL DEFAULT 0,
      tx_date VARCHAR(20) NOT NULL,
      method VARCHAR(50) NOT NULL DEFAULT 'Cash',
      reference VARCHAR(120) NULL,
      source VARCHAR(30) NOT NULL DEFAULT 'manual',
      payment_id INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      KEY idx_fin_tx_inst (institute_id, tx_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS finance_accounts (
      id INT AUTO_INCREMENT PRIMARY KEY,
      institute_id INT NOT NULL DEFAULT 1,
      entry_date VARCHAR(20) NOT NULL,
      account_name VARCHAR(100) NOT NULL DEFAULT 'Cash',
      description TEXT NOT NULL,
      entry_type VARCHAR(20) NOT NULL DEFAULT 'debit',
      amount DECIMAL(12,2) NOT NULL DEFAULT 0,
      reference VARCHAR(120) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      KEY idx_fin_acc_inst (institute_id, entry_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS staff_attendance (
      id INT AUTO_INCREMENT PRIMARY KEY,
      institute_id INT NOT NULL DEFAULT 1,
      staff_id INT NOT NULL,
      att_date VARCHAR(20) NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'Present',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uniq_staff_att (institute_id, staff_id, att_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS staff_leaves (
      id INT AUTO_INCREMENT PRIMARY KEY,
      institute_id INT NOT NULL DEFAULT 1,
      staff_id INT NOT NULL,
      from_date VARCHAR(20) NOT NULL,
      to_date VARCHAR(20) NOT NULL,
      days INT NOT NULL DEFAULT 1,
      batch_name VARCHAR(150) NULL,
      reason TEXT NULL,
      status VARCHAR(30) NOT NULL DEFAULT 'Pending',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      KEY idx_staff_leaves_inst (institute_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS staff_payroll (
      id INT AUTO_INCREMENT PRIMARY KEY,
      institute_id INT NOT NULL DEFAULT 1,
      staff_id INT NOT NULL,
      month VARCHAR(20) NOT NULL,
      batch_name VARCHAR(150) NULL,
      payable DECIMAL(12,2) NOT NULL DEFAULT 0,
      paid DECIMAL(12,2) NOT NULL DEFAULT 0,
      paid_date VARCHAR(20) NULL,
      note TEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY idx_staff_pay_inst (institute_id, month)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS exam_question_papers (
      id INT AUTO_INCREMENT PRIMARY KEY,
      institute_id INT NOT NULL DEFAULT 1,
      exam_id INT NOT NULL,
      title VARCHAR(200) NOT NULL,
      file_name VARCHAR(255) NOT NULL,
      file_type VARCHAR(120) NULL,
      file_data MEDIUMTEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      KEY idx_eqp_exam (institute_id, exam_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS learning_records (
      id INT AUTO_INCREMENT PRIMARY KEY,
      institute_id INT NOT NULL DEFAULT 1,
      section VARCHAR(40) NOT NULL,
      title VARCHAR(200) NOT NULL,
      status VARCHAR(40) NOT NULL DEFAULT 'Published',
      file_name VARCHAR(255) NULL,
      file_type VARCHAR(120) NULL,
      file_size BIGINT NULL DEFAULT 0,
      file_data MEDIUMTEXT NULL,
      payload_json MEDIUMTEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY idx_learning_inst_sec (institute_id, section)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS calendar_events (
      id INT AUTO_INCREMENT PRIMARY KEY,
      institute_id INT NOT NULL DEFAULT 1,
      title VARCHAR(200) NOT NULL,
      description TEXT NULL,
      event_type VARCHAR(50) NOT NULL DEFAULT 'Event',
      start_at VARCHAR(40) NOT NULL,
      end_at VARCHAR(40) NOT NULL,
      all_day TINYINT(1) NOT NULL DEFAULT 1,
      location VARCHAR(200) NULL,
      audience_type VARCHAR(50) NOT NULL DEFAULT 'All',
      audience_id VARCHAR(100) NULL,
      status VARCHAR(30) NOT NULL DEFAULT 'Active',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY idx_cal_inst (institute_id, start_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS notifications (
      id INT AUTO_INCREMENT PRIMARY KEY,
      institute_id INT NOT NULL DEFAULT 1,
      title VARCHAR(200) NOT NULL,
      message TEXT NULL,
      category VARCHAR(60) NOT NULL DEFAULT 'System',
      status VARCHAR(20) NOT NULL DEFAULT 'Unread',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      KEY idx_notif_inst (institute_id, status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS ops_schedules (
      id INT AUTO_INCREMENT PRIMARY KEY,
      institute_id INT NOT NULL DEFAULT 1,
      title VARCHAR(200) NOT NULL,
      category VARCHAR(80) NOT NULL DEFAULT 'Class',
      schedule_date VARCHAR(20) NOT NULL,
      start_time VARCHAR(20) NULL,
      end_time VARCHAR(20) NULL,
      room VARCHAR(120) NULL,
      assigned VARCHAR(150) NULL,
      status VARCHAR(40) NOT NULL DEFAULT 'Scheduled',
      notes TEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      KEY idx_ops_sched_inst (institute_id, schedule_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS ops_tasks (
      id INT AUTO_INCREMENT PRIMARY KEY,
      institute_id INT NOT NULL DEFAULT 1,
      title VARCHAR(200) NOT NULL,
      department VARCHAR(100) NULL,
      due_date VARCHAR(20) NULL,
      priority VARCHAR(30) NOT NULL DEFAULT 'Medium',
      assigned VARCHAR(150) NULL,
      status VARCHAR(40) NOT NULL DEFAULT 'Pending',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      KEY idx_ops_tasks_inst (institute_id, status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS ops_resources (
      id INT AUTO_INCREMENT PRIMARY KEY,
      institute_id INT NOT NULL DEFAULT 1,
      name VARCHAR(150) NOT NULL,
      type VARCHAR(80) NULL,
      capacity INT NOT NULL DEFAULT 0,
      location VARCHAR(150) NULL,
      status VARCHAR(40) NOT NULL DEFAULT 'Available',
      class_name VARCHAR(120) NULL,
      batch_id VARCHAR(64) NULL,
      batch_name VARCHAR(150) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      KEY idx_ops_res_inst (institute_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS resources_inventory (
      id INT AUTO_INCREMENT PRIMARY KEY,
      institute_id INT NOT NULL DEFAULT 1,
      name VARCHAR(150) NOT NULL,
      category VARCHAR(100) NOT NULL DEFAULT 'General',
      quantity INT NOT NULL DEFAULT 0,
      unit VARCHAR(40) NOT NULL DEFAULT 'pcs',
      purchase_price DECIMAL(12,2) NOT NULL DEFAULT 0,
      supplier VARCHAR(150) NULL,
      purchase_date VARCHAR(20) NULL,
      item_condition VARCHAR(60) NULL,
      location VARCHAR(150) NULL,
      notes TEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      KEY idx_res_inv_inst (institute_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS resources_assets (
      id INT AUTO_INCREMENT PRIMARY KEY,
      institute_id INT NOT NULL DEFAULT 1,
      asset_code VARCHAR(80) NULL,
      name VARCHAR(150) NOT NULL,
      category VARCHAR(100) NOT NULL DEFAULT 'Equipment',
      location VARCHAR(150) NULL,
      purchase_cost DECIMAL(12,2) NOT NULL DEFAULT 0,
      purchase_date VARCHAR(20) NULL,
      supplier VARCHAR(150) NULL,
      assigned_to VARCHAR(150) NULL,
      item_condition VARCHAR(60) NULL,
      status VARCHAR(40) NOT NULL DEFAULT 'Available',
      warranty VARCHAR(120) NULL,
      notes TEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      KEY idx_res_ast_inst (institute_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS document_templates (
      id INT AUTO_INCREMENT PRIMARY KEY,
      institute_id INT NOT NULL DEFAULT 1,
      kind VARCHAR(30) NOT NULL,
      name VARCHAR(150) NOT NULL,
      payload_json MEDIUMTEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY idx_doc_tpl_inst (institute_id, kind)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS issued_documents (
      id INT AUTO_INCREMENT PRIMARY KEY,
      institute_id INT NOT NULL DEFAULT 1,
      kind VARCHAR(30) NOT NULL,
      student_id VARCHAR(64) NOT NULL,
      student_name VARCHAR(150) NOT NULL,
      template_id VARCHAR(64) NULL,
      issue_date VARCHAR(20) NULL,
      payload_json MEDIUMTEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      KEY idx_doc_iss_inst (institute_id, kind)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS gallery_items (
      id INT AUTO_INCREMENT PRIMARY KEY,
      institute_id INT NOT NULL DEFAULT 1,
      title VARCHAR(200) NOT NULL,
      category VARCHAR(100) NULL,
      status VARCHAR(40) NOT NULL DEFAULT 'Published',
      image_data MEDIUMTEXT NOT NULL,
      payload_json MEDIUMTEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      KEY idx_gal_inst (institute_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS app_roles (
      id INT AUTO_INCREMENT PRIMARY KEY,
      institute_id INT NOT NULL DEFAULT 1,
      role_key VARCHAR(80) NOT NULL,
      role_name VARCHAR(80) NOT NULL,
      description VARCHAR(255) NULL,
      is_system TINYINT(1) NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uniq_role_inst_key (institute_id, role_key)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS app_role_permissions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      institute_id INT NOT NULL DEFAULT 1,
      role_id INT NOT NULL,
      module_key VARCHAR(80) NOT NULL,
      can_view TINYINT(1) NOT NULL DEFAULT 0,
      can_add TINYINT(1) NOT NULL DEFAULT 0,
      can_edit TINYINT(1) NOT NULL DEFAULT 0,
      can_delete TINYINT(1) NOT NULL DEFAULT 0,
      UNIQUE KEY uniq_role_perm (institute_id, role_id, module_key)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS audit_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      institute_id INT NOT NULL DEFAULT 1,
      actor VARCHAR(150) NULL,
      action VARCHAR(120) NOT NULL,
      module_key VARCHAR(80) NULL,
      details TEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      KEY idx_audit_inst (institute_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS system_backups (
      id INT AUTO_INCREMENT PRIMARY KEY,
      institute_id INT NOT NULL DEFAULT 1,
      name VARCHAR(180) NOT NULL,
      size_bytes INT NOT NULL DEFAULT 0,
      payload_json LONGTEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      KEY idx_backups_inst (institute_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS module_records (
      id INT AUTO_INCREMENT PRIMARY KEY,
      institute_id INT NOT NULL DEFAULT 1,
      module_key VARCHAR(80) NOT NULL,
      title VARCHAR(200) NULL,
      status VARCHAR(40) NULL,
      payload_json MEDIUMTEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY idx_mod_rec_inst (institute_id, module_key)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  ];

  await Promise.all(createStatements.map((sql) => dbQuery(sql)));

  // 2. Extend existing core tables cleanly
  await ensureTableColumns("institutes", [
    { name: "registration_number", definition: "VARCHAR(100) NULL" },
    { name: "website", definition: "VARCHAR(255) NULL" },
    { name: "country", definition: "VARCHAR(100) NULL" },
    { name: "academic_year", definition: "VARCHAR(50) NULL" },
    { name: "timezone", definition: "VARCHAR(100) NULL" },
    { name: "currency", definition: "VARCHAR(20) NULL" },
    { name: "attendance_mode", definition: "VARCHAR(50) NULL" },
    { name: "theme", definition: "VARCHAR(20) NULL" },
    { name: "reg_prefix", definition: "VARCHAR(30) NULL DEFAULT 'SIE'" },
    { name: "reg_suffix", definition: "VARCHAR(30) NULL" },
    { name: "reg_separator", definition: "VARCHAR(10) NULL DEFAULT '-'" },
    { name: "reg_year_format", definition: "VARCHAR(20) NULL DEFAULT 'YYYY'" },
    { name: "reg_digits", definition: "INT NOT NULL DEFAULT 4" },
    { name: "reg_next_number", definition: "INT NOT NULL DEFAULT 1" },
  ]);

  await ensureTableColumns("batches", [
    { name: "course", definition: "VARCHAR(150) NULL" },
    { name: "class_name", definition: "VARCHAR(150) NULL" },
    { name: "subject", definition: "VARCHAR(150) NULL" },
    { name: "teacher_id", definition: "VARCHAR(64) NULL" },
    { name: "days", definition: "VARCHAR(200) NULL" },
    { name: "weekly_schedule", definition: "TEXT NULL" },
    { name: "fee", definition: "DECIMAL(10,2) NOT NULL DEFAULT 0" },
    { name: "admission_fee", definition: "DECIMAL(10,2) NOT NULL DEFAULT 0" },
    { name: "late_fee_type", definition: "VARCHAR(30) NOT NULL DEFAULT 'fixed'" },
    { name: "late_fee_amount", definition: "DECIMAL(10,2) NOT NULL DEFAULT 0" },
    { name: "grace_days", definition: "INT NOT NULL DEFAULT 0" },
    { name: "due_day", definition: "INT NOT NULL DEFAULT 10" },
    { name: "start_date", definition: "VARCHAR(20) NULL" },
    { name: "end_date", definition: "VARCHAR(20) NULL" },
    { name: "academic_year", definition: "VARCHAR(30) NULL" },
  ]);

  await ensureTableColumns("students", [
    { name: "first_name", definition: "VARCHAR(100) NULL" },
    { name: "middle_name", definition: "VARCHAR(100) NULL" },
    { name: "last_name", definition: "VARCHAR(100) NULL" },
    { name: "portal_login_id", definition: "VARCHAR(100) NULL" },
    { name: "portal_password", definition: "VARCHAR(100) NULL" },
    { name: "family_id", definition: "INT NULL" },
  ]);

  await ensureTableColumns("fee_invoices", [
    { name: "student_name", definition: "VARCHAR(150) NULL" },
    { name: "admission_no", definition: "VARCHAR(50) NULL" },
    { name: "batch_name", definition: "VARCHAR(100) NULL" },
    { name: "fine_per_day", definition: "DECIMAL(10,2) NOT NULL DEFAULT 0" },
    { name: "grace_days", definition: "INT NOT NULL DEFAULT 0" },
  ]);

  await ensureTableColumns("staff", [
    { name: "address", definition: "TEXT NULL" },
    { name: "qualification", definition: "VARCHAR(150) NULL" },
    { name: "batches_json", definition: "TEXT NULL" },
    { name: "login_id", definition: "VARCHAR(100) NULL" },
    { name: "portal_password", definition: "VARCHAR(100) NULL" },
    { name: "portal_enabled", definition: "TINYINT(1) NOT NULL DEFAULT 1" },
  ]);

  await ensureTableColumns("exams", [
    { name: "mode", definition: "VARCHAR(20) NOT NULL DEFAULT 'Offline'" },
    { name: "batch_name", definition: "VARCHAR(100) NULL" },
    { name: "passing_marks", definition: "DECIMAL(6,2) NOT NULL DEFAULT 0" },
    { name: "duration", definition: "INT NOT NULL DEFAULT 60" },
  ]);

  await ensureTableColumns("exam_results", [
    { name: "student_name", definition: "VARCHAR(150) NULL" },
    { name: "admission_no", definition: "VARCHAR(50) NULL" },
    { name: "batch_id", definition: "INT NULL" },
    { name: "batch_name", definition: "VARCHAR(100) NULL" },
    { name: "total_marks", definition: "DECIMAL(6,2) NOT NULL DEFAULT 100" },
    { name: "exam_date", definition: "VARCHAR(20) NULL" },
  ]);

  await ensureTableColumns("notices", [
    { name: "audience_data", definition: "TEXT NULL" },
    { name: "status", definition: "VARCHAR(30) NOT NULL DEFAULT 'Published'" },
    { name: "publish_at", definition: "VARCHAR(40) NULL" },
  ]);

  // 3. Relax strict ENUM columns to flexible VARCHAR so valid UI values always save
  await dbQuery(
    "ALTER TABLE students MODIFY COLUMN status VARCHAR(30) NOT NULL DEFAULT 'Active', MODIFY COLUMN gender VARCHAR(20) NULL DEFAULT 'Male'"
  );
  await dbQuery(
    "ALTER TABLE batches MODIFY COLUMN status VARCHAR(30) NOT NULL DEFAULT 'Active'"
  );
  await dbQuery(
    "ALTER TABLE fee_invoices MODIFY COLUMN student_id INT NULL, MODIFY COLUMN status VARCHAR(30) NOT NULL DEFAULT 'Pending'"
  );
  await dbQuery(
    "ALTER TABLE fee_payments MODIFY COLUMN student_id INT NULL, MODIFY COLUMN payment_method VARCHAR(50) NOT NULL DEFAULT 'Cash'"
  );
  await dbQuery(
    "ALTER TABLE notices MODIFY COLUMN target_audience VARCHAR(50) NOT NULL DEFAULT 'All', MODIFY COLUMN priority VARCHAR(30) NOT NULL DEFAULT 'Normal'"
  );
  await dbQuery(
    "ALTER TABLE exams MODIFY COLUMN status VARCHAR(30) NOT NULL DEFAULT 'Scheduled', MODIFY COLUMN batch_id INT NULL"
  );
  await dbQuery(
    "ALTER TABLE staff MODIFY COLUMN status VARCHAR(30) NOT NULL DEFAULT 'Active'"
  );
  await dbQuery(
    "ALTER TABLE users MODIFY COLUMN role VARCHAR(40) NOT NULL DEFAULT 'admin', MODIFY COLUMN status VARCHAR(30) NOT NULL DEFAULT 'active'"
  );
}

export async function ensureMysqlSchema(): Promise<void> {
  if (!globalForSchema.__studentflowSchemaPromise) {
    globalForSchema.__studentflowSchemaPromise = initializeMysqlSchema().catch(
      (err) => {
        globalForSchema.__studentflowSchemaPromise = null;
        throw err;
      }
    );
  }
  return globalForSchema.__studentflowSchemaPromise;
}
