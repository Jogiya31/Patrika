<?php
declare(strict_types=1);

namespace Portal\Core;

use Portal\Config\Env;

final class Request
{
    private array $jsonBody;

    public function __construct(
        public readonly string $method,
        public readonly string $path,
        public readonly array $query,
        array $jsonBody
    ) {
        $this->jsonBody = $jsonBody;
    }

    public static function capture(): self
    {
        $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
        $rawUri = $_SERVER['REQUEST_URI'] ?? '/';
        $path = parse_url($rawUri, PHP_URL_PATH) ?: '/';
        $path = '/' . trim($path, '/');

        $jsonBody = [];
        $contentType = $_SERVER['CONTENT_TYPE'] ?? '';
        if (in_array($method, ['POST', 'PUT', 'PATCH'], true) && str_contains(strtolower($contentType), 'application/json')) {
            $maxBytes = Env::getInt('MAX_REQUEST_BODY_BYTES', 10485760);
            $contentLength = (int)($_SERVER['CONTENT_LENGTH'] ?? 0);
            if ($contentLength > $maxBytes) {
                Response::error('Request payload exceeds maximum allowed size.', 413);
            }

            $raw = file_get_contents('php://input', false, null, 0, $maxBytes + 1);
            if ($raw !== false && strlen($raw) > $maxBytes) {
                Response::error('Request payload exceeds maximum allowed size.', 413);
            }
            if ($raw !== false && trim($raw) !== '') {
                $decoded = json_decode($raw, true);
                if (!is_array($decoded)) {
                    Response::error('Malformed JSON request body.', 400);
                }
                $jsonBody = $decoded;
            }
        }

        return new self($method, $path, $_GET, $jsonBody);
    }

    public function body(): array
    {
        return $this->jsonBody;
    }

    public function clientIp(): string
    {
        return substr((string)($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0'), 0, 64);
    }

    public function userAgent(): string
    {
        return substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 400);
    }
}
