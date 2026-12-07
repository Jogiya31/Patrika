<?php
declare(strict_types=1);

namespace Portal\Services;

use PDO;
use Portal\Config\Database;
use Portal\Core\Response;
use Throwable;

final class TemplateService
{
    public function list(array $query): array
    {
        $pdo = Database::connection();
        $search = trim((string)($query['search'] ?? ''));
        $category = trim((string)($query['category'] ?? ''));
        $builtInOnly = $query['builtIn'] ?? '';

        $where = ['1=1'];
        $params = [];

        if ($search !== '') {
            $where[] = '(t.TemplateName LIKE :search OR t.Description LIKE :search2)';
            $params[':search'] = '%' . $search . '%';
            $params[':search2'] = '%' . $search . '%';
        }
        if ($category !== '') {
            $where[] = 'c.Slug = :category';
            $params[':category'] = $category;
        }
        if ($builtInOnly === 'true' || $builtInOnly === '1') {
            $where[] = 't.IsBuiltIn = 1';
        } elseif ($builtInOnly === 'false' || $builtInOnly === '0') {
            $where[] = 't.IsBuiltIn = 0';
        }

        $whereSql = implode(' AND ', $where);
        $sql = "SELECT t.*, c.Slug AS CategorySlug, c.Name AS CategoryName
                FROM dbo.Templates t
                INNER JOIN dbo.TemplateCategories c ON c.CategoryId = t.CategoryId
                WHERE {$whereSql}
                ORDER BY t.IsBuiltIn DESC, t.IsDefault DESC, t.UpdatedAt DESC";

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);

        return array_map([$this, 'hydrate'], $stmt->fetchAll());
    }

    public function get(string $id): array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT t.*, c.Slug AS CategorySlug, c.Name AS CategoryName
             FROM dbo.Templates t
             INNER JOIN dbo.TemplateCategories c ON c.CategoryId = t.CategoryId
             WHERE t.TemplateId = :id'
        );
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::error('Template not found.', 404);
        }
        return $this->hydrate($row);
    }

    public function create(array $payload): array
    {
        $pdo = Database::connection();
        $pdo->beginTransaction();
        try {
            $categoryId = $this->resolveCategoryId($pdo, (string)($payload['categorySlug'] ?? 'administrative'));
            $slug = $this->generateUniqueSlug($pdo, (string)$payload['templateName']);

            if (!empty($payload['isDefault'])) {
                $pdo->exec('UPDATE dbo.Templates SET IsDefault = 0 WHERE IsDefault = 1');
            }

            $stmt = $pdo->prepare(
                'INSERT INTO dbo.Templates
                 (Slug, TemplateName, CategoryId, DocumentType, Description, SupportedLanguages, LayoutStructure, DefaultContent, PageConfiguration, ThumbnailData, TemplateVersion, IsBuiltIn, IsDefault)
                 OUTPUT INSERTED.TemplateId
                 VALUES (:slug, :name, :categoryId, :docType, :description, :supportedLangs, :layout, :defaultContent, :pageCfg, :thumb, 1, 0, :isDefault)'
            );
            $stmt->execute([
                ':slug' => $slug,
                ':name' => trim((string)$payload['templateName']),
                ':categoryId' => $categoryId,
                ':docType' => (string)($payload['documentType'] ?? 'Custom Template'),
                ':description' => (string)($payload['description'] ?? ''),
                ':supportedLangs' => json_encode($payload['supportedLanguages'] ?? ['hi', 'en', 'bilingual']),
                ':layout' => json_encode($payload['layoutStructure'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ':defaultContent' => json_encode($payload['defaultContent'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ':pageCfg' => json_encode($payload['pageConfiguration'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ':thumb' => $payload['thumbnailData'] ?? null,
                ':isDefault' => !empty($payload['isDefault']) ? 1 : 0,
            ]);
            $newId = (string)$stmt->fetchColumn();
            $pdo->commit();
            return $this->get($newId);
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    public function update(string $id, array $payload): array
    {
        $pdo = Database::connection();
        $existing = $this->get($id);
        if ($existing['isBuiltIn']) {
            Response::error('Built-in templates cannot be modified directly. Duplicate or save as a custom template instead.', 403);
        }

        $pdo->beginTransaction();
        try {
            if (!empty($payload['isDefault'])) {
                $pdo->exec('UPDATE dbo.Templates SET IsDefault = 0 WHERE IsDefault = 1');
            }
            $categoryId = isset($payload['categorySlug'])
                ? $this->resolveCategoryId($pdo, (string)$payload['categorySlug'])
                : (int)$existing['categoryId'];

            $stmt = $pdo->prepare(
                'UPDATE dbo.Templates
                 SET TemplateName = :name,
                     CategoryId = :categoryId,
                     DocumentType = :docType,
                     Description = :description,
                     SupportedLanguages = :supportedLangs,
                     LayoutStructure = :layout,
                     DefaultContent = :defaultContent,
                     PageConfiguration = :pageCfg,
                     IsDefault = :isDefault,
                     TemplateVersion = TemplateVersion + 1,
                     UpdatedAt = SYSUTCDATETIME()
                 WHERE TemplateId = :id AND IsBuiltIn = 0'
            );
            $stmt->execute([
                ':name' => isset($payload['templateName']) ? trim((string)$payload['templateName']) : $existing['templateName'],
                ':categoryId' => $categoryId,
                ':docType' => (string)($payload['documentType'] ?? $existing['documentType']),
                ':description' => (string)($payload['description'] ?? $existing['description']),
                ':supportedLangs' => json_encode($payload['supportedLanguages'] ?? $existing['supportedLanguages']),
                ':layout' => json_encode($payload['layoutStructure'] ?? $existing['layoutStructure'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ':defaultContent' => json_encode($payload['defaultContent'] ?? $existing['defaultContent'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ':pageCfg' => json_encode($payload['pageConfiguration'] ?? $existing['pageConfiguration'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ':isDefault' => array_key_exists('isDefault', $payload) ? (!empty($payload['isDefault']) ? 1 : 0) : ($existing['isDefault'] ? 1 : 0),
                ':id' => $id,
            ]);
            $pdo->commit();
            return $this->get($id);
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    public function delete(string $id): void
    {
        $existing = $this->get($id);
        if ($existing['isBuiltIn']) {
            Response::error('Built-in templates are protected and cannot be deleted.', 403);
        }
        $pdo = Database::connection();
        $stmt = $pdo->prepare('DELETE FROM dbo.Templates WHERE TemplateId = :id AND IsBuiltIn = 0');
        $stmt->execute([':id' => $id]);
    }

    public function duplicate(string $id): array
    {
        $source = $this->get($id);
        return $this->create([
            'templateName' => $source['templateName'] . ' (Custom Copy)',
            'categorySlug' => $source['categorySlug'],
            'documentType' => $source['documentType'],
            'description' => $source['description'],
            'supportedLanguages' => $source['supportedLanguages'],
            'layoutStructure' => $source['layoutStructure'],
            'defaultContent' => $source['defaultContent'],
            'pageConfiguration' => $source['pageConfiguration'],
            'thumbnailData' => $source['thumbnailData'],
            'isDefault' => false,
        ]);
    }

    public function createDocument(string $templateId, array $payload): array
    {
        $tpl = $this->get($templateId);
        $title = trim((string)($payload['title'] ?? '')) ?: ($tpl['templateName'] . ' — ' . date('d M Y'));
        $requestedLang = (string)($payload['languageMode'] ?? ($tpl['supportedLanguages'][0] ?? 'en'));
        if (!in_array($requestedLang, ['hi', 'en', 'bilingual'], true)) {
            $requestedLang = 'en';
        }

        $docService = new DocumentService();
        return $docService->create([
            'title' => $title,
            'templateId' => $tpl['id'],
            'documentType' => $tpl['documentType'],
            'languageMode' => $requestedLang,
            'status' => 'draft',
            'editableContent' => $tpl['defaultContent'],
            'layoutStructure' => $tpl['layoutStructure'],
            'pageConfiguration' => $tpl['pageConfiguration'],
        ]);
    }

    private function resolveCategoryId(PDO $pdo, string $slug): int
    {
        $stmt = $pdo->prepare('SELECT CategoryId FROM dbo.TemplateCategories WHERE Slug = :slug');
        $stmt->execute([':slug' => $slug]);
        $row = $stmt->fetch();
        if ($row) {
            return (int)$row['CategoryId'];
        }
        $fallback = $pdo->query('SELECT TOP 1 CategoryId FROM dbo.TemplateCategories ORDER BY SortOrder ASC')->fetch();
        return (int)($fallback['CategoryId'] ?? 1);
    }

    private function generateUniqueSlug(PDO $pdo, string $name): string
    {
        $base = strtolower(trim(preg_replace('/[^A-Za-z0-9-]+/', '-', $name) ?: 'template', '-'));
        return substr($base, 0, 75) . '-' . bin2hex(random_bytes(4));
    }

    private function hydrate(array $row): array
    {
        return [
            'id' => $row['TemplateId'],
            'slug' => $row['Slug'],
            'templateName' => $row['TemplateName'],
            'categoryId' => (int)$row['CategoryId'],
            'categorySlug' => $row['CategorySlug'],
            'categoryName' => $row['CategoryName'],
            'documentType' => $row['DocumentType'],
            'description' => $row['Description'],
            'supportedLanguages' => json_decode((string)$row['SupportedLanguages'], true) ?: ['en'],
            'layoutStructure' => json_decode((string)$row['LayoutStructure'], true) ?: [],
            'defaultContent' => json_decode((string)$row['DefaultContent'], true) ?: [],
            'pageConfiguration' => json_decode((string)$row['PageConfiguration'], true) ?: [],
            'thumbnailData' => $row['ThumbnailData'],
            'templateVersion' => (int)$row['TemplateVersion'],
            'isBuiltIn' => (bool)$row['IsBuiltIn'],
            'isDefault' => (bool)$row['IsDefault'],
            'createdAt' => $row['CreatedAt'],
            'updatedAt' => $row['UpdatedAt'],
        ];
    }
}
