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
-- SEED DATA: STARTER INSTITUTE & DEMO ACCOUNTS
-- ========================================================

-- Insert Sample Institute
INSERT INTO `institutes` (
  `id`, `code`, `name`, `tagline`, `primary_color`, `secondary_color`, `accent_color`,
  `phone`, `email`, `address`, `city`, `state`, `pincode`, `principal_name`, `status`
) VALUES (
  1, 'APEX01', 'Apex Coaching Academy', 'Empowering Minds, Shaping Futures',
  '#4f46e5', '#06b6d4', '#10b981', '+91 98765 43210', 'admin@apexacademy.edu',
  'Plot 42, Knowledge Park, Central Avenue', 'New Delhi', 'Delhi', '110001',
  'Dr. Rajesh Sharma', 'active'
) ON DUPLICATE KEY UPDATE `name`=VALUES(`name`);

-- Insert Admin User (Password: admin123)
INSERT INTO `users` (
  `id`, `institute_id`, `email`, `password_hash`, `full_name`, `role`, `phone`, `status`
) VALUES (
  1, 1, 'admin@apexacademy.edu', 'admin123', 'Director Rajesh Sharma', 'admin', '+91 98765 43210', 'active'
) ON DUPLICATE KEY UPDATE `email`=VALUES(`email`);

-- Insert Sample Batches
INSERT INTO `batches` (`id`, `institute_id`, `name`, `code`, `teacher_name`, `room`, `capacity`, `schedule_timing`, `status`) VALUES
(1, 1, 'Class 10 - Mathematics (Target 2026)', 'MTH-10A', 'Prof. Verma', 'Room 101', 40, 'Mon, Wed, Fri (04:00 PM - 05:30 PM)', 'Active'),
(2, 1, 'Class 12 - Physics (NEET / JEE)', 'PHY-12A', 'Dr. Mehra', 'Room 204', 35, 'Tue, Thu, Sat (05:30 PM - 07:00 PM)', 'Active'),
(3, 1, 'Foundation Science (Class 9)', 'FND-09', 'Ms. Anjali Sen', 'Room 102', 30, 'Daily (03:00 PM - 04:00 PM)', 'Active')
ON DUPLICATE KEY UPDATE `name`=VALUES(`name`);

-- Insert Sample Students
INSERT INTO `students` (
  `id`, `institute_id`, `admission_no`, `full_name`, `roll_no`, `gender`, `dob`,
  `batch_id`, `batch_name`, `phone`, `email`, `guardian_name`, `guardian_phone`, `pending_fees`, `status`
) VALUES
(1, 1, 'STU-2026-001', 'Aarav Sharma', '101', 'Male', '2008-05-14', 1, 'Class 10 - Mathematics (Target 2026)', '+91 98111 22334', 'aarav@gmail.com', 'Vikram Sharma', '+91 98111 22330', 2500.00, 'Active'),
(2, 1, 'STU-2026-002', 'Diya Patel', '102', 'Female', '2008-08-22', 1, 'Class 10 - Mathematics (Target 2026)', '+91 98222 33445', 'diya@gmail.com', 'Nilesh Patel', '+91 98222 33440', 0.00, 'Active'),
(3, 1, 'STU-2026-003', 'Rohan Sengupta', '201', 'Male', '2006-11-03', 2, 'Class 12 - Physics (NEET / JEE)', '+91 98333 44556', 'rohan@gmail.com', 'Subir Sengupta', '+91 98333 44550', 5000.00, 'Active')
ON DUPLICATE KEY UPDATE `full_name`=VALUES(`full_name`);

-- Insert Student Logins (Login with Admission No & Password)
INSERT INTO `users` (`id`, `institute_id`, `email`, `password_hash`, `full_name`, `role`, `status`) VALUES
(2, 1, 'aarav@gmail.com', 'student123', 'Aarav Sharma', 'student', 'active'),
(3, 1, 'diya@gmail.com', 'student123', 'Diya Patel', 'student', 'active')
ON DUPLICATE KEY UPDATE `full_name`=VALUES(`full_name`);

-- Insert Sample Fee Invoices & Payments
INSERT INTO `fee_invoices` (`id`, `institute_id`, `student_id`, `invoice_no`, `title`, `amount`, `paid_amount`, `due_date`, `status`) VALUES
(1, 1, 1, 'INV-2026-001', 'Term 1 Tuition Fee', 7500.00, 5000.00, '2026-11-30', 'Partial'),
(2, 1, 2, 'INV-2026-002', 'Term 1 Tuition Fee', 7500.00, 7500.00, '2026-11-15', 'Paid')
ON DUPLICATE KEY UPDATE `invoice_no`=VALUES(`invoice_no`);

INSERT INTO `fee_payments` (`id`, `institute_id`, `invoice_id`, `student_id`, `receipt_no`, `amount`, `payment_method`, `payment_date`, `collected_by`, `notes`) VALUES
(1, 1, 1, 1, 'RCPT-2026-001', 5000.00, 'UPI', '2026-11-10', 'Accounts Office', 'Paid via PhonePe'),
(2, 1, 2, 2, 'RCPT-2026-002', 7500.00, 'Cash', '2026-11-12', 'Accounts Office', 'Full term fee payment')
ON DUPLICATE KEY UPDATE `receipt_no`=VALUES(`receipt_no`);

-- Insert Sample Notices
INSERT INTO `notices` (`id`, `institute_id`, `title`, `content`, `target_audience`, `priority`, `publish_date`) VALUES
(1, 1, 'Upcoming Mock Test Schedule', 'The Term 1 mock exams will commence from 5th December. Students are advised to collect admit cards.', 'All', 'Urgent', '2026-11-25'),
(2, 1, 'Winter Timetable Revision', 'Starting next week, evening batches will begin 15 minutes earlier due to winter schedule adjustments.', 'Students', 'Normal', '2026-11-26')
ON DUPLICATE KEY UPDATE `title`=VALUES(`title`);

SET FOREIGN_KEY_CHECKS = 1;
