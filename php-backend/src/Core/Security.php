<?php
declare(strict_types=1);

namespace Portal\Core;

use Portal\Config\Env;

final class Security
{
    public static function applyCorsHeaders(): void
    {
        $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
        $allowedRaw = Env::get('ALLOWED_ORIGINS', '');
        $allowedOrigins = array_values(array_filter(array_map('trim', explode(',', $allowedRaw))));

        if ($origin !== '' && in_array($origin, $allowedOrigins, true)) {
            header('Access-Control-Allow-Origin: ' . $origin);
            header('Vary: Origin');
            header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
            header('Access-Control-Allow-Headers: Content-Type, X-Requested-With, Accept');
            header('Access-Control-Expose-Headers: Content-Disposition, Content-Length');
            header('Access-Control-Max-Age: 600');
        }
    }

    public static function enforceCorsAndHttps(): void
    {
        $forceHttps = Env::getBool('FORCE_HTTPS', true);
        $appEnv = Env::get('APP_ENV', 'production');
        $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');

        self::applyCorsHeaders();

        if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
            $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
            $allowedRaw = Env::get('ALLOWED_ORIGINS', '');
            $allowedOrigins = array_values(array_filter(array_map('trim', explode(',', $allowedRaw))));
            if ($origin !== '' && !in_array($origin, $allowedOrigins, true)) {
                Response::error('Origin not permitted.', 403);
            }
            http_response_code(204);
            exit;
        }

        if ($forceHttps && $appEnv === 'production' && !$isHttps) {
            $host = $_SERVER['HTTP_HOST'] ?? '';
            if (!str_starts_with($host, 'localhost') && !str_starts_with($host, '127.0.0.1')) {
                Response::error('HTTPS is required in production.', 403);
            }
        }
    }

    public static function resolveSafePath(string $baseDir, string $relativeTarget): ?string
    {
        $realBase = realpath($baseDir);
        if ($realBase === false) {
            return null;
        }
        $cleanTarget = ltrim(str_replace(['\\', "\0"], ['/', ''], $relativeTarget), '/');
        $candidate = $realBase . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $cleanTarget);
        $resolved = realpath($candidate);
        if ($resolved === false) {
            return null;
        }
        $prefix = rtrim($realBase, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR;
        if (!str_starts_with($resolved, $prefix)) {
            return null;
        }
        return $resolved;
    }

    public static function sanitizeRichTextHtml(string $html): string
    {
        $clean = preg_replace('#<(script|iframe|object|embed|style|link|meta)[^>]*>.*?</\1>#is', '', $html) ?? '';
        $clean = preg_replace('#<(script|iframe|object|embed|style|link|meta)[^>]*/?>#is', '', $clean) ?? '';
        $clean = preg_replace('/\son\w+\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]+)/i', '', $clean) ?? '';
        $clean = preg_replace('/(href|src)\s*=\s*("|\')\s*(javascript|vbscript|data:text\/html):[^"\']*\2/i', '$1="#"', $clean) ?? '';
        return strip_tags($clean, '<p><br><b><strong><i><em><u><s><strike><del><mark><font><ul><ol><li><a><span><h1><h2><h3><h4><div>');
    }

    public static function escapeHtml(string $value): string
    {
        return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
}
