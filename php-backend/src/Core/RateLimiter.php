<?php
declare(strict_types=1);

namespace Portal\Core;

use Portal\Config\Env;

final class RateLimiter
{
    public static function enforce(string $clientIp): void
    {
        $limit = Env::getInt('RATE_LIMIT_MAX_PER_MINUTE', 120);
        if ($limit <= 0) {
            return;
        }

        $dir = Env::get('RATE_LIMIT_DIR', dirname(__DIR__, 2) . '/storage/ratelimit');
        if (!is_dir($dir) && !@mkdir($dir, 0750, true) && !is_dir($dir)) {
            return;
        }

        $bucketKey = hash('sha256', $clientIp);
        $filePath = rtrim($dir, '/\\') . DIRECTORY_SEPARATOR . $bucketKey . '.json';
        $now = time();
        $windowStart = $now - 60;

        $fp = @fopen($filePath, 'c+');
        if ($fp === false) {
            return;
        }

        if (flock($fp, LOCK_EX)) {
            $raw = stream_get_contents($fp);
            $timestamps = [];
            if ($raw !== false && trim($raw) !== '') {
                $decoded = json_decode($raw, true);
                if (is_array($decoded)) {
                    $timestamps = array_values(array_filter($decoded, static fn($ts) => is_int($ts) && $ts >= $windowStart));
                }
            }

            if (count($timestamps) >= $limit) {
                flock($fp, LOCK_UN);
                fclose($fp);
                Response::error('Rate limit exceeded. Please wait before sending more requests.', 429);
            }

            $timestamps[] = $now;
            ftruncate($fp, 0);
            rewind($fp);
            fwrite($fp, json_encode($timestamps));
            fflush($fp);
            flock($fp, LOCK_UN);
        }
        fclose($fp);
    }
}
