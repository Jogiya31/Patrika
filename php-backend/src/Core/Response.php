<?php
declare(strict_types=1);

namespace Portal\Core;

final class Response
{
    public static function applySecurityHeaders(): void
    {
        header_remove('X-Powered-By');
        header('X-Content-Type-Options: nosniff');
        header('Referrer-Policy: strict-origin-when-cross-origin');
        header('X-XSS-Protection: 1; mode=block');
        header("Content-Security-Policy: default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline';");
    }

    public static function json(mixed $data, int $statusCode = 200): never
    {
        self::applySecurityHeaders();
        http_response_code($statusCode);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    public static function error(string $message, int $statusCode = 400, array $details = []): never
    {
        $payload = ['error' => $message, 'status' => $statusCode];
        if ($details !== []) {
            $payload['details'] = $details;
        }
        self::json($payload, $statusCode);
    }

    public static function download(string $binaryContent, string $filename, string $contentType): never
    {
        self::applySecurityHeaders();
        $safeName = preg_replace('/[^A-Za-z0-9._-]/', '_', $filename) ?: 'document';
        http_response_code(200);
        header('Content-Type: ' . $contentType);
        header('Content-Disposition: attachment; filename="' . $safeName . '"');
        header('Content-Length: ' . strlen($binaryContent));
        header('Cache-Control: no-store, no-cache, must-revalidate');
        echo $binaryContent;
        exit;
    }

    public static function html(string $htmlContent, bool $download = false, string $filename = 'document.html'): never
    {
        self::applySecurityHeaders();
        http_response_code(200);
        header('Content-Type: text/html; charset=utf-8');
        if ($download) {
            $safeName = preg_replace('/[^A-Za-z0-9._-]/', '_', $filename) ?: 'document.html';
            header('Content-Disposition: attachment; filename="' . $safeName . '"');
        }
        echo $htmlContent;
        exit;
    }
}
