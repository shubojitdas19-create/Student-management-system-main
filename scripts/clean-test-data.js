process.loadEnvFile('.env.local');
const mysql = require('mysql2/promise');

(async () => {
  try {
    const conn = await mysql.createConnection({
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      connectTimeout: 10000
    });
    
    console.log('Connected to MySQL:', process.env.DB_NAME);

    // Disable foreign key checks for clean truncation
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');

    const tablesToWipe = [
      'students',
      'batches',
      'attendance',
      'fee_invoices',
      'fee_payments',
      'exams',
      'exam_results',
      'homework',
      'notices',
      'staff'
    ];

    for (const t of tablesToWipe) {
      await conn.query('TRUNCATE TABLE `' + t + '`');
      console.log('✅ Truncated table: ' + t);
    }

    // Clean dummy student users and normalize default admin
    await conn.query("DELETE FROM `users` WHERE `email` IN ('aarav@gmail.com', 'diya@gmail.com') OR `role` = 'student'");
    await conn.query("UPDATE `users` SET `email` = 'admin@institute.com', `full_name` = 'Administrator' WHERE `id` = 1");
    console.log('✅ Cleaned users table and set default administrator');

    // Reset default institute branding to clean state
    await conn.query(`UPDATE \`institutes\` SET 
      \`name\` = 'Your Educational Institute', 
      \`code\` = 'INST01', 
      \`tagline\` = 'Excellence in Education', 
      \`logo_url\` = NULL, 
      \`favicon_url\` = NULL, 
      \`principal_name\` = NULL, 
      \`principal_signature_url\` = NULL, 
      \`receipt_header\` = NULL, 
      \`receipt_footer\` = NULL 
      WHERE \`id\` = 1`);
    console.log('✅ Reset institute #1 to clean state');

    await conn.query('SET FOREIGN_KEY_CHECKS = 1');

    console.log('\n--- VERIFICATION OF LIVE DATABASE ---');
    for (const t of tablesToWipe) {
      const [r] = await conn.query('SELECT COUNT(*) as cnt FROM `' + t + '`');
      console.log(`${t}: ${r[0].cnt} records`);
    }
    const [u] = await conn.query('SELECT id, email, full_name, role FROM users');
    console.log('Remaining admin users:', u);

    await conn.end();
    console.log('\n✅ Database test data wipe complete!');
  } catch (e) {
    console.error('Error during cleanup:', e);
  }
})();
