<?php
declare(strict_types=1);

/**
 * CLI script to seed the 8 built-in templates into Microsoft SQL Server.
 * Usage: php bin/seed_templates.php
 * Reads template JSON definitions from php-backend/database/templates_seed.json (self-contained).
 */

require_once dirname(__DIR__) . '/vendor/autoload.php';

use Portal\Config\Database;
use Portal\Config\Env;

Env::load(dirname(__DIR__) . '/.env');

$localSeedFile = dirname(__DIR__) . '/database/templates_seed.json';
$rootSeedFile = dirname(__DIR__, 2) . '/database/sqlserver/templates_seed.json';
$seedFile = is_file($localSeedFile) ? $localSeedFile : $rootSeedFile;

if (!is_file($seedFile)) {
    fwrite(STDERR, "Seed file not found: {$localSeedFile}\n");
    exit(1);
}

$templates = json_decode((string)file_get_contents($seedFile), true);
if (!is_array($templates)) {
    fwrite(STDERR, "Invalid JSON in seed file.\n");
    exit(1);
}

$pdo = Database::connection();
$pdo->beginTransaction();

try {
    foreach ($templates as $tpl) {
        $catStmt = $pdo->prepare('SELECT CategoryId FROM dbo.TemplateCategories WHERE Slug = :slug');
        $catStmt->execute([':slug' => $tpl['categorySlug']]);
        $categoryId = (int)($catStmt->fetchColumn() ?: 1);

        $existsStmt = $pdo->prepare('SELECT TemplateId FROM dbo.Templates WHERE Slug = :slug');
        $existsStmt->execute([':slug' => $tpl['slug']]);
        $existingId = $existsStmt->fetchColumn();

        if ($existingId) {
            $upd = $pdo->prepare(
                'UPDATE dbo.Templates
                 SET TemplateName = :name,
                     CategoryId = :catId,
                     DocumentType = :docType,
                     Description = :desc,
                     SupportedLanguages = :langs,
                     LayoutStructure = :layout,
                     DefaultContent = :content,
                     PageConfiguration = :pageCfg,
                     IsBuiltIn = 1,
                     IsDefault = :isDefault,
                     UpdatedAt = SYSUTCDATETIME()
                 WHERE TemplateId = :id'
            );
            $upd->execute([
                ':name' => $tpl['templateName'],
                ':catId' => $categoryId,
                ':docType' => $tpl['documentType'],
                ':desc' => $tpl['description'],
                ':langs' => json_encode($tpl['supportedLanguages']),
                ':layout' => json_encode($tpl['layoutStructure'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ':content' => json_encode($tpl['defaultContent'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ':pageCfg' => json_encode($tpl['pageConfiguration'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ':isDefault' => !empty($tpl['isDefault']) ? 1 : 0,
                ':id' => $existingId,
            ]);
        } else {
            $ins = $pdo->prepare(
                'INSERT INTO dbo.Templates
                 (TemplateId, Slug, TemplateName, CategoryId, DocumentType, Description, SupportedLanguages, LayoutStructure, DefaultContent, PageConfiguration, TemplateVersion, IsBuiltIn, IsDefault)
                 VALUES (:id, :slug, :name, :catId, :docType, :desc, :langs, :layout, :content, :pageCfg, 1, 1, :isDefault)'
            );
            $ins->execute([
                ':id' => $tpl['id'],
                ':slug' => $tpl['slug'],
                ':name' => $tpl['templateName'],
                ':catId' => $categoryId,
                ':docType' => $tpl['documentType'],
                ':desc' => $tpl['description'],
                ':langs' => json_encode($tpl['supportedLanguages']),
                ':layout' => json_encode($tpl['layoutStructure'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ':content' => json_encode($tpl['defaultContent'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ':pageCfg' => json_encode($tpl['pageConfiguration'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ':isDefault' => !empty($tpl['isDefault']) ? 1 : 0,
            ]);
        }
    }

    $pdo->commit();
    echo "Seeded " . count($templates) . " built-in templates into SQL Server.\n";
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    fwrite(STDERR, "Seeding failed: " . $e->getMessage() . "\n");
    exit(1);
}
