<?php
declare(strict_types=1);

namespace Portal\Services;

use Portal\Config\Database;

final class SettingsService
{
    public function get(): array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT SettingValue, UpdatedAt FROM dbo.AppSettings WHERE SettingKey = :key');
        $stmt->execute([':key' => 'portal_settings']);
        $row = $stmt->fetch();
        if (!$row) {
            return [
                'organizationName' => 'Data Analytics Informatics Division',
                'organizationNameHi' => 'डेटा एनालिटिक्स इंफॉर्मेटिक्स डिवीजन',
                'phone' => '011-24305708',
                'email' => 'nic-davd@nic.in',
                'defaultLanguageMode' => 'bilingual',
                'defaultPageSize' => 'A4',
                'autosaveIntervalMs' => 2000,
                'pdfDpi' => 300,
                'enableAuditLogging' => true,
            ];
        }
        $data = json_decode((string)$row['SettingValue'], true) ?: [];
        $data['updatedAt'] = $row['UpdatedAt'];
        return $data;
    }

    public function update(array $payload): array
    {
        $current = $this->get();
        unset($current['updatedAt']);
        $merged = array_merge($current, array_intersect_key($payload, array_flip([
            'organizationName',
            'organizationNameHi',
            'phone',
            'email',
            'defaultLanguageMode',
            'defaultPageSize',
            'autosaveIntervalMs',
            'pdfDpi',
            'enableAuditLogging',
        ])));

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'MERGE dbo.AppSettings AS target
             USING (SELECT :key AS SettingKey, :val AS SettingValue) AS src
             ON target.SettingKey = src.SettingKey
             WHEN MATCHED THEN UPDATE SET SettingValue = src.SettingValue, UpdatedAt = SYSUTCDATETIME()
             WHEN NOT MATCHED THEN INSERT (SettingKey, SettingValue) VALUES (src.SettingKey, src.SettingValue);'
        );
        $stmt->execute([
            ':key' => 'portal_settings',
            ':val' => json_encode($merged, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        ]);

        return $this->get();
    }
}
