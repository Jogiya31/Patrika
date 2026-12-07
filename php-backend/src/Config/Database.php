<?php
declare(strict_types=1);

namespace Portal\Config;

use PDO;
use PDOException;
use RuntimeException;

final class Database
{
    private static ?PDO $instance = null;

    public static function connection(): PDO
    {
        if (self::$instance instanceof PDO) {
            return self::$instance;
        }

        $host = Env::get('DB_HOST');
        $port = Env::get('DB_PORT', '1433');
        $dbName = Env::get('DB_NAME');
        $user = Env::get('DB_USER');
        $password = Env::get('DB_PASSWORD');
        $encrypt = Env::get('DB_ENCRYPT', 'yes');
        $trustCert = Env::get('DB_TRUST_SERVER_CERTIFICATE', 'no');

        if ($host === '' || $dbName === '' || $user === '') {
            throw new RuntimeException('Database configuration is incomplete. Check environment settings.');
        }

        $dsn = sprintf(
            'sqlsrv:Server=%s,%s;Database=%s;Encrypt=%s;TrustServerCertificate=%s',
            $host,
            $port,
            $dbName,
            $encrypt,
            $trustCert
        );

        try {
            $pdo = new PDO($dsn, $user, $password, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
                PDO::SQLSRV_ATTR_ENCODING => PDO::SQLSRV_ENCODING_UTF8,
            ]);
            self::$instance = $pdo;
            return $pdo;
        } catch (PDOException $e) {
            error_log('SQL Server connection error: ' . $e->getMessage());
            throw new RuntimeException('Unable to connect to database service.');
        }
    }
}
