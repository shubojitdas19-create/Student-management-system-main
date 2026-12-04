-- ========================================================
-- STUDENTFLOW / STUDIFY — PRODUCTION MYSQL SCHEMA
-- Target Database: cfacjgr_studentflow
-- ========================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- 1. INSTITUTES (White-Label & Tenant Core)
CREATE TABLE IF NOT EXISTS `institutes` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `code` VARCHAR(50) NOT NULL UNIQUE,
  `name` VARCHAR(255) NOT NULL,
  `tagline` VARCHAR(255) DEFAULT 'Excellence in Education',
  `logo_url` TEXT NULL,
  `favicon_url` TEXT NULL,
  `primary_color` VARCHAR(20) DEFAULT '#4f46e5',
  `secondary_color` VARCHAR(20) DEFAULT '#06b6d4',
  `accent_color` VARCHAR(20) DEFAULT '#10b981',
  `phone` VARCHAR(50) NULL,
  `email` VARCHAR(100) NULL,
  `address` TEXT NULL,
  `city` VARCHAR(100) NULL,
  `state` VARCHAR(100) NULL,
  `pincode` VARCHAR(20) NULL,
  `principal_name` VARCHAR(150) NULL,
  `principal_signature_url` TEXT NULL,
  `receipt_header` TEXT NULL,
  `receipt_footer` TEXT NULL,
  `status` ENUM('active', 'inactive', 'suspended') DEFAULT 'active',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. USERS (Authentication & Role Base)
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `institute_id` INT NOT NULL,
  `email` VARCHAR(150) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `full_name` VARCHAR(150) NOT NULL,
  `role` ENUM('superadmin', 'admin', 'teacher', 'student', 'staff') NOT NULL DEFAULT 'admin',
  `phone` VARCHAR(50) NULL,
  `avatar_url` TEXT NULL,
  `status` ENUM('active', 'inactive') DEFAULT 'active',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY `idx_inst_user` (`institute_id`, `email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. BATCHES (Classrooms & Batches)
CREATE TABLE IF NOT EXISTS `batches` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `institute_id` INT NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `code` VARCHAR(50) NULL,
  `teacher_name` VARCHAR(150) NULL,
  `room` VARCHAR(50) NULL,
  `capacity` INT DEFAULT 40,
  `schedule_timing` VARCHAR(100) NULL,
  `status` ENUM('Active', 'Inactive', 'Completed') DEFAULT 'Active',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. STUDENTS (Comprehensive Student Directory)
CREATE TABLE IF NOT EXISTS `students` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `institute_id` INT NOT NULL,
  `user_id` INT NULL,
  `admission_no` VARCHAR(50) NOT NULL,
  `full_name` VARCHAR(150) NOT NULL,
  `roll_no` VARCHAR(50) NULL,
  `gender` ENUM('Male', 'Female', 'Other') DEFAULT 'Male',
  `dob` DATE NULL,
  `batch_id` INT NULL,
  `batch_name` VARCHAR(100) NULL,
  `phone` VARCHAR(50) NULL,
  `email` VARCHAR(100) NULL,
  `guardian_name` VARCHAR(150) NULL,
  `father_name` VARCHAR(150) NULL,
  `mother_name` VARCHAR(150) NULL,
  `guardian_phone` VARCHAR(50) NULL,
  `guardian_email` VARCHAR(100) NULL,
  `address` TEXT NULL,
  `photo_url` MEDIUMTEXT NULL,
  `admission_date` DATE NULL,
  `pending_fees` DECIMAL(10,2) DEFAULT 0.00,
  `status` ENUM('Active', 'Inactive', 'Graduated') DEFAULT 'Active',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `idx_inst_admission` (`institute_id`, `admission_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. ATTENDANCE (Daily Student Attendance)
CREATE TABLE IF NOT EXISTS `attendance` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `institute_id` INT NOT NULL,
  `student_id` INT NOT NULL,
  `batch_id` INT NULL,
  `date` DATE NOT NULL,
  `status` ENUM('Present', 'Absent', 'Late', 'Leave') NOT NULL DEFAULT 'Present',
  `remarks` VARCHAR(255) NULL,
  `marked_by` VARCHAR(150) NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `idx_student_date` (`institute_id`, `student_id`, `date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. FEE INVOICES (Billing & Invoicing)
CREATE TABLE IF NOT EXISTS `fee_invoices` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `institute_id` INT NOT NULL,
  `student_id` INT NOT NULL,
  `invoice_no` VARCHAR(50) NOT NULL,
  `title` VARCHAR(150) NOT NULL,
  `amount` DECIMAL(10,2) NOT NULL,
  `paid_amount` DECIMAL(10,2) DEFAULT 0.00,
  `due_date` DATE NULL,
  `status` ENUM('Paid', 'Partial', 'Pending', 'Cancelled') DEFAULT 'Pending',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. FEE PAYMENTS (Receipts & Cashbook)
CREATE TABLE IF NOT EXISTS `fee_payments` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `institute_id` INT NOT NULL,
  `invoice_id` INT NULL,
  `student_id` INT NOT NULL,
  `receipt_no` VARCHAR(50) NOT NULL,
  `amount` DECIMAL(10,2) NOT NULL,
  `payment_method` ENUM('Cash', 'UPI', 'Bank Transfer', 'Card', 'Cheque') DEFAULT 'Cash',
  `transaction_id` VARCHAR(100) NULL,
  `payment_date` DATE NOT NULL,
  `collected_by` VARCHAR(100) NULL,
  `notes` TEXT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. EXAMS (Exam Scheduler)
CREATE TABLE IF NOT EXISTS `exams` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `institute_id` INT NOT NULL,
  `batch_id` INT NULL,
  `name` VARCHAR(150) NOT NULL,
  `subject` VARCHAR(100) NOT NULL,
  `exam_date` DATE NULL,
  `max_marks` DECIMAL(6,2) DEFAULT 100.00,
  `status` ENUM('Draft', 'Scheduled', 'Completed') DEFAULT 'Scheduled',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. EXAM RESULTS (Student Marks & Grades)
CREATE TABLE IF NOT EXISTS `exam_results` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `institute_id` INT NOT NULL,
  `exam_id` INT NOT NULL,
  `student_id` INT NOT NULL,
  `marks_obtained` DECIMAL(6,2) NOT NULL,
  `grade` VARCHAR(10) NULL,
  `remarks` VARCHAR(255) NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `idx_exam_student` (`exam_id`, `student_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. HOMEWORK & ASSIGNMENTS
CREATE TABLE IF NOT EXISTS `homework` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `institute_id` INT NOT NULL,
  `batch_id` INT NULL,
  `subject` VARCHAR(100) NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `description` TEXT NULL,
  `due_date` DATE NULL,
  `attachment_url` TEXT NULL,
  `status` ENUM('Published', 'Draft', 'Closed') DEFAULT 'Published',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. NOTICES (Broadcasts & Announcements)
CREATE TABLE IF NOT EXISTS `notices` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `institute_id` INT NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `content` TEXT NOT NULL,
  `target_audience` ENUM('All', 'Students', 'Teachers', 'Batch') DEFAULT 'All',
  `batch_id` INT NULL,
  `priority` ENUM('Low', 'Normal', 'Urgent') DEFAULT 'Normal',
  `publish_date` DATE NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. STAFF (Staff & Teacher Management)
CREATE TABLE IF NOT EXISTS `staff` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `institute_id` INT NOT NULL,
  `user_id` INT NULL,
  `employee_no` VARCHAR(50) NULL,
  `name` VARCHAR(150) NOT NULL,
  `role` VARCHAR(50) DEFAULT 'Teacher',
  `phone` VARCHAR(50) NULL,
  `email` VARCHAR(100) NULL,
  `joining_date` DATE NULL,
  `salary` DECIMAL(10,2) DEFAULT 0.00,
  `status` ENUM('Active', 'Inactive', 'On Leave') DEFAULT 'Active',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- PRODUCTION INITIALIZATION (CLEAN TENANT BASE)
-- ========================================================

-- Insert Base Clean Institute
INSERT INTO `institutes` (
  `id`, `code`, `name`, `tagline`, `primary_color`, `secondary_color`, `accent_color`,
  `phone`, `email`, `address`, `city`, `state`, `pincode`, `principal_name`, `status`
) VALUES (
  1, 'INST01', 'Your Educational Institute', 'Excellence in Education',
  '#4f46e5', '#06b6d4', '#10b981', '', '',
  '', '', '', '',
  '', 'active'
) ON DUPLICATE KEY UPDATE `id`=VALUES(`id`);

-- Insert Default Administrator Account (Change password after first login)
INSERT INTO `users` (
  `id`, `institute_id`, `email`, `password_hash`, `full_name`, `role`, `phone`, `status`
) VALUES (
  1, 1, 'admin@institute.com', 'admin123', 'Administrator', 'admin', '', 'active'
) ON DUPLICATE KEY UPDATE `id`=VALUES(`id`);

SET FOREIGN_KEY_CHECKS = 1;
