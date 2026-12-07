<?php
declare(strict_types=1);

namespace Portal\Config;

final class Env
{
    private static bool $loaded = false;

    public static function load(string $envPath): void
    {
        if (self::$loaded || !is_file($envPath)) {
            self::$loaded = true;
            return;
        }

        $lines = file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        if ($lines === false) {
            return;
        }

        foreach ($lines as $line) {
            $trimmed = trim($line);
            if ($trimmed === '' || str_starts_with($trimmed, '#')) {
                continue;
            }
            $eqPos = strpos($trimmed, '=');
            if ($eqPos === false) {
                continue;
            }
            $key = trim(substr($trimmed, 0, $eqPos));
            $val = trim(substr($trimmed, $eqPos + 1));
            $val = trim($val, "\"'");
            if ($key !== '' && getenv($key) === false) {
                putenv("{$key}={$val}");
                $_ENV[$key] = $val;
            }
        }
        self::$loaded = true;
    }

    public static function get(string $key, string $default = ''): string
    {
        $val = $_ENV[$key] ?? getenv($key);
        if ($val === false || $val === null || $val === '') {
            return $default;
        }
        return (string)$val;
    }

    public static function getInt(string $key, int $default): int
    {
        $raw = self::get($key, '');
        return is_numeric($raw) ? (int)$raw : $default;
    }

    public static function getBool(string $key, bool $default): bool
    {
        $raw = strtolower(self::get($key, ''));
        if ($raw === '') {
            return $default;
        }
        return in_array($raw, ['1', 'true', 'yes', 'on'], true);
    }
}
