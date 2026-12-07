<?php
/* Career Buddha HRMS — API front controller. The portal calls  server/public/index.php/<endpoint>  (no rewrite rules needed). */
declare(strict_types=1);
require __DIR__ . '/../src/lib.php';
require __DIR__ . '/../src/api.php';
dispatch();
