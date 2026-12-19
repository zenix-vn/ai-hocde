<?php
declare(strict_types=1);

// Front controller: mọi trang động đi qua đây (xem rewrite trong vhost / README).
require dirname(__DIR__) . '/app/bootstrap.php';

$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$path = '/' . ltrim(rawurldecode($path), '/');

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');

try {
    if ($path === '/admin' || str_starts_with($path, '/admin/')) {
        header('X-Frame-Options: DENY');
        require APP_DIR . '/admin.php';
        route_admin($path);
    } else {
        header('X-Frame-Options: SAMEORIGIN');
        require APP_DIR . '/public.php';
        route_public($path);
    }
} catch (Throwable $ex) {
    error_log('[ai.hocde.vn] ' . $ex);
    http_response_code(500);
    echo '<!doctype html><meta charset="utf-8"><title>Lỗi</title><p style="font-family:sans-serif">Có lỗi xảy ra, vui lòng thử lại sau.</p>';
}
