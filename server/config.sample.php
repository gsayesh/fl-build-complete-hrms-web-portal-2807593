<?php
/* Copy to config.php and edit. Without a config.php the API uses this file as is (SQLite, good for a local trial). */
return [
    // Production (MySQL / MariaDB):
    // 'dsn'  => 'mysql:host=localhost;dbname=careerbuddha_hrms;charset=utf8mb4',
    // 'user' => 'hrms_user',
    // 'pass' => 'a-strong-password',
    'dsn'  => 'sqlite:' . __DIR__ . '/database/hrms.sqlite',
    'user' => null,
    'pass' => null,
    'timezone' => 'Asia/Kolkata',
    'initial_password' => 'welcome@123',   // first password for employees created in the portal
    'debug' => false,                      // true shows server error details in API responses — keep false in production
];
