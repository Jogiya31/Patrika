<?php
declare(strict_types=1);

namespace Portal\Core;

use PDO;
use Portal\Config\Database;
use Throwable;

final class AuditLogger
{
    public static function log(string $entityType, ?string $entityId, string $action, array $details, Request $request): void
    {
        try {
            $pdo = Database::connection();
            $stmt = $pdo->prepare(
                'INSERT INTO dbo.AuditLogs (EntityType, EntityId, Action, DetailsJson, ClientIp, UserAgent)
                 VALUES (:entityType, :entityId, :action, :detailsJson, :clientIp, :userAgent)'
            );
            $stmt->execute([
                ':entityType' => substr($entityType, 0, 50),
                ':entityId' => $entityId !== null ? substr($entityId, 0, 100) : null,
                ':action' => substr($action, 0, 80),
                ':detailsJson' => json_encode($details, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ':clientIp' => $request->clientIp(),
                ':userAgent' => $request->userAgent(),
            ]);
        } catch (Throwable $e) {
            error_log('AuditLogger failure: ' . $e->getMessage());
        }
    }
}
