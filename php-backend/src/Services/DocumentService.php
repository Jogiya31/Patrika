<?php
declare(strict_types=1);

namespace Portal\Services;

use PDO;
use Portal\Config\Database;
use Portal\Core\Response;
use Throwable;

final class DocumentService
{
    public function list(array $query): array
    {
        $pdo = Database::connection();
        $search = trim((string)($query['search'] ?? ''));
        $language = trim((string)($query['language'] ?? ''));
        $status = trim((string)($query['status'] ?? ''));
        $type = trim((string)($query['type'] ?? ''));
        $sortBy = (string)($query['sortBy'] ?? 'updatedAt');
        $sortDir = strtoupper((string)($query['sortDir'] ?? 'DESC')) === 'ASC' ? 'ASC' : 'DESC';
        $page = max(1, (int)($query['page'] ?? 1));
        $pageSize = min(100, max(1, (int)($query['pageSize'] ?? 12)));
        $offset = ($page - 1) * $pageSize;

        $sortColumnMap = [
            'title' => 'd.Title',
            'createdAt' => 'd.CreatedAt',
            'updatedAt' => 'd.UpdatedAt',
            'status' => 'd.Status',
            'languageMode' => 'd.LanguageMode',
        ];
        $orderColumn = $sortColumnMap[$sortBy] ?? 'd.UpdatedAt';

        $where = ['1=1'];
        $params = [];

        if ($search !== '') {
            $where[] = '(d.Title LIKE :search OR d.DocumentType LIKE :search2)';
            $params[':search'] = '%' . $search . '%';
            $params[':search2'] = '%' . $search . '%';
        }
        if ($language !== '' && in_array($language, ['hi', 'en', 'bilingual'], true)) {
            $where[] = 'd.LanguageMode = :language';
            $params[':language'] = $language;
        }
        if ($status !== '' && in_array($status, ['draft', 'review', 'final', 'archived'], true)) {
            $where[] = 'd.Status = :status';
            $params[':status'] = $status;
        }
        if ($type !== '') {
            $where[] = 'd.DocumentType = :docType';
            $params[':docType'] = $type;
        }

        $whereSql = implode(' AND ', $where);

        $countStmt = $pdo->prepare("SELECT COUNT(*) AS total FROM dbo.Documents d WHERE {$whereSql}");
        $countStmt->execute($params);
        $total = (int)($countStmt->fetch()['total'] ?? 0);

        $sql = "SELECT d.DocumentId, d.Title, d.TemplateId, d.DocumentType, d.LanguageMode, d.Status,
                       d.Version, d.CreatedAt, d.UpdatedAt, t.TemplateName
                FROM dbo.Documents d
                LEFT JOIN dbo.Templates t ON t.TemplateId = d.TemplateId
                WHERE {$whereSql}
                ORDER BY {$orderColumn} {$sortDir}
                OFFSET :offset ROWS FETCH NEXT :pageSize ROWS ONLY";

        $stmt = $pdo->prepare($sql);
        foreach ($params as $k => $v) {
            $stmt->bindValue($k, $v, PDO::PARAM_STR);
        }
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->bindValue(':pageSize', $pageSize, PDO::PARAM_INT);
        $stmt->execute();

        $items = array_map(static fn(array $row) => [
            'id' => $row['DocumentId'],
            'title' => $row['Title'],
            'templateId' => $row['TemplateId'],
            'templateName' => $row['TemplateName'],
            'documentType' => $row['DocumentType'],
            'languageMode' => $row['LanguageMode'],
            'status' => $row['Status'],
            'version' => (int)$row['Version'],
            'createdAt' => $row['CreatedAt'],
            'updatedAt' => $row['UpdatedAt'],
        ], $stmt->fetchAll());

        return [
            'items' => $items,
            'total' => $total,
            'page' => $page,
            'pageSize' => $pageSize,
            'totalPages' => max(1, (int)ceil($total / $pageSize)),
        ];
    }

    public function get(string $id): array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT d.*, t.TemplateName
             FROM dbo.Documents d
             LEFT JOIN dbo.Templates t ON t.TemplateId = d.TemplateId
             WHERE d.DocumentId = :id'
        );
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::error('Document not found.', 404);
        }
        return $this->hydrate($row);
    }

    public function create(array $payload): array
    {
        $pdo = Database::connection();
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare(
                'INSERT INTO dbo.Documents
                 (Title, TemplateId, DocumentType, LanguageMode, Status, EditableContent, LayoutStructure, PageConfiguration, Version)
                 OUTPUT INSERTED.DocumentId
                 VALUES (:title, :templateId, :docType, :langMode, :status, :editableContent, :layoutStructure, :pageConfig, 1)'
            );
            $stmt->execute([
                ':title' => trim((string)$payload['title']),
                ':templateId' => $payload['templateId'] ?? null,
                ':docType' => (string)($payload['documentType'] ?? 'Official Letter'),
                ':langMode' => (string)$payload['languageMode'],
                ':status' => (string)($payload['status'] ?? 'draft'),
                ':editableContent' => json_encode($payload['editableContent'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ':layoutStructure' => json_encode($payload['layoutStructure'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ':pageConfig' => json_encode($payload['pageConfiguration'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            ]);
            $newId = (string)$stmt->fetchColumn();

            $this->recordVersion($pdo, $newId, 1, trim((string)$payload['title']), (string)$payload['languageMode'], $payload['editableContent'], $payload['layoutStructure'], $payload['pageConfiguration'], 'Initial document created');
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
        $pdo->beginTransaction();
        try {
            $curStmt = $pdo->prepare('SELECT * FROM dbo.Documents WITH (UPDLOCK, ROWLOCK) WHERE DocumentId = :id');
            $curStmt->execute([':id' => $id]);
            $current = $curStmt->fetch();
            if (!$current) {
                $pdo->rollBack();
                Response::error('Document not found.', 404);
            }

            $currentVersion = (int)$current['Version'];
            if (isset($payload['version']) && (int)$payload['version'] !== $currentVersion) {
                $pdo->rollBack();
                Response::error('Document has a newer saved version. Please reload before saving to avoid overwriting newer edits.', 409, [
                    'serverVersion' => $currentVersion,
                ]);
            }

            $nextVersion = $currentVersion + 1;
            $title = isset($payload['title']) ? trim((string)$payload['title']) : $current['Title'];
            $langMode = (string)($payload['languageMode'] ?? $current['LanguageMode']);
            $status = (string)($payload['status'] ?? $current['Status']);
            $docType = (string)($payload['documentType'] ?? $current['DocumentType']);
            $templateId = array_key_exists('templateId', $payload) ? $payload['templateId'] : $current['TemplateId'];

            $editableContent = isset($payload['editableContent']) ? $payload['editableContent'] : json_decode($current['EditableContent'], true);
            $layoutStructure = isset($payload['layoutStructure']) ? $payload['layoutStructure'] : json_decode($current['LayoutStructure'], true);
            $pageConfig = isset($payload['pageConfiguration']) ? $payload['pageConfiguration'] : json_decode($current['PageConfiguration'], true);

            $updStmt = $pdo->prepare(
                'UPDATE dbo.Documents
                 SET Title = :title,
                     TemplateId = :templateId,
                     DocumentType = :docType,
                     LanguageMode = :langMode,
                     Status = :status,
                     EditableContent = :editableContent,
                     LayoutStructure = :layoutStructure,
                     PageConfiguration = :pageConfig,
                     Version = :nextVersion,
                     UpdatedAt = SYSUTCDATETIME()
                 WHERE DocumentId = :id AND Version = :expectedVersion'
            );
            $updStmt->execute([
                ':title' => $title,
                ':templateId' => $templateId,
                ':docType' => $docType,
                ':langMode' => $langMode,
                ':status' => $status,
                ':editableContent' => json_encode($editableContent, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ':layoutStructure' => json_encode($layoutStructure, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ':pageConfig' => json_encode($pageConfig, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ':nextVersion' => $nextVersion,
                ':id' => $id,
                ':expectedVersion' => $currentVersion,
            ]);

            if ($updStmt->rowCount() === 0) {
                $pdo->rollBack();
                Response::error('Concurrent edit detected. Reload and retry.', 409);
            }

            $createSnapshot = !empty($payload['createVersionSnapshot']) || ($nextVersion % 5 === 0);
            if ($createSnapshot) {
                $this->recordVersion(
                    $pdo,
                    $id,
                    $nextVersion,
                    $title,
                    $langMode,
                    $editableContent,
                    $layoutStructure,
                    $pageConfig,
                    (string)($payload['changeSummary'] ?? 'Saved revision v' . $nextVersion)
                );
            }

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
        $pdo = Database::connection();
        $stmt = $pdo->prepare('DELETE FROM dbo.Documents WHERE DocumentId = :id');
        $stmt->execute([':id' => $id]);
        if ($stmt->rowCount() === 0) {
            Response::error('Document not found.', 404);
        }
    }

    public function duplicate(string $id): array
    {
        $source = $this->get($id);
        return $this->create([
            'title' => $source['title'] . ' (Copy)',
            'templateId' => $source['templateId'],
            'documentType' => $source['documentType'],
            'languageMode' => $source['languageMode'],
            'status' => 'draft',
            'editableContent' => $source['editableContent'],
            'layoutStructure' => $source['layoutStructure'],
            'pageConfiguration' => $source['pageConfiguration'],
        ]);
    }

    public function versions(string $id): array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT VersionId, DocumentId, VersionNumber, Title, LanguageMode, ChangeSummary, CreatedAt
             FROM dbo.DocumentVersions
             WHERE DocumentId = :id
             ORDER BY VersionNumber DESC'
        );
        $stmt->execute([':id' => $id]);
        return array_map(static fn(array $r) => [
            'versionId' => (int)$r['VersionId'],
            'documentId' => $r['DocumentId'],
            'versionNumber' => (int)$r['VersionNumber'],
            'title' => $r['Title'],
            'languageMode' => $r['LanguageMode'],
            'changeSummary' => $r['ChangeSummary'],
            'createdAt' => $r['CreatedAt'],
        ], $stmt->fetchAll());
    }

    public function switchTemplate(string $id, array $payload): array
    {
        $targetTemplateId = (string)($payload['targetTemplateId'] ?? '');
        $saveMode = (string)($payload['saveMode'] ?? 'new_document'); // 'new_document' | 'replace_current'
        $contentStrategy = (string)($payload['contentStrategy'] ?? 'retain_compatible'); // 'retain_compatible' | 'use_template_defaults'

        $sourceDoc = $this->get($id);
        $templateService = new TemplateService();
        $targetTemplate = $templateService->get($targetTemplateId);

        $newLayout = $targetTemplate['layoutStructure'];
        $newPageConfig = $targetTemplate['pageConfiguration'];
        $newContent = $targetTemplate['defaultContent'];

        if ($contentStrategy === 'retain_compatible') {
            $newContent = $this->mergeCompatibleContent($sourceDoc['editableContent'], $targetTemplate['defaultContent']);
        }

        if ($saveMode === 'replace_current') {
            return $this->update($id, [
                'templateId' => $targetTemplate['id'],
                'documentType' => $targetTemplate['documentType'],
                'editableContent' => $newContent,
                'layoutStructure' => $newLayout,
                'pageConfiguration' => $newPageConfig,
                'createVersionSnapshot' => true,
                'changeSummary' => 'Switched template to ' . $targetTemplate['templateName'],
            ]);
        }

        return $this->create([
            'title' => $sourceDoc['title'] . ' — ' . $targetTemplate['templateName'],
            'templateId' => $targetTemplate['id'],
            'documentType' => $targetTemplate['documentType'],
            'languageMode' => $sourceDoc['languageMode'],
            'status' => 'draft',
            'editableContent' => $newContent,
            'layoutStructure' => $newLayout,
            'pageConfiguration' => $newPageConfig,
        ]);
    }

    private function mergeCompatibleContent(array $sourceContent, array $targetContent): array
    {
        $sourceTexts = [];
        $sourceImages = [];
        foreach (($sourceContent['pages'] ?? []) as $page) {
            foreach (($page['elements'] ?? []) as $el) {
                if (($el['type'] ?? '') === 'text' && !empty($el['html'])) {
                    $sourceTexts[] = ['role' => $el['semanticRole'] ?? 'body', 'html' => $el['html'], 'text' => $el['text'] ?? ''];
                }
                if (($el['type'] ?? '') === 'image' && !empty($el['src'])) {
                    $sourceImages[] = ['role' => $el['semanticRole'] ?? 'image', 'src' => $el['src'], 'alt' => $el['alt'] ?? ''];
                }
            }
        }

        $textIdx = 0;
        $imgIdx = 0;
        foreach (($targetContent['pages'] ?? []) as $pIdx => $page) {
            foreach (($page['elements'] ?? []) as $eIdx => $el) {
                $role = $el['semanticRole'] ?? 'body';
                if (($el['type'] ?? '') === 'text' && in_array($role, ['title', 'body', 'subject', 'salutation', 'signoff'], true)) {
                    foreach ($sourceTexts as $candidate) {
                        if ($candidate['role'] === $role) {
                            $targetContent['pages'][$pIdx]['elements'][$eIdx]['html'] = $candidate['html'];
                            $targetContent['pages'][$pIdx]['elements'][$eIdx]['text'] = $candidate['text'];
                            break;
                        }
                    }
                    if ($role === 'body' && isset($sourceTexts[$textIdx])) {
                        $targetContent['pages'][$pIdx]['elements'][$eIdx]['html'] = $sourceTexts[$textIdx]['html'];
                        $targetContent['pages'][$pIdx]['elements'][$eIdx]['text'] = $sourceTexts[$textIdx]['text'];
                        $textIdx++;
                    }
                }
                if (($el['type'] ?? '') === 'image' && isset($sourceImages[$imgIdx])) {
                    $targetContent['pages'][$pIdx]['elements'][$eIdx]['src'] = $sourceImages[$imgIdx]['src'];
                    $imgIdx++;
                }
            }
        }
        return $targetContent;
    }

    private function recordVersion(
        PDO $pdo,
        string $docId,
        int $versionNumber,
        string $title,
        string $langMode,
        array $editableContent,
        array $layoutStructure,
        array $pageConfig,
        string $summary
    ): void {
        $stmt = $pdo->prepare(
            'INSERT INTO dbo.DocumentVersions
             (DocumentId, VersionNumber, Title, LanguageMode, EditableContent, LayoutStructure, PageConfiguration, ChangeSummary)
             VALUES (:docId, :ver, :title, :langMode, :content, :layout, :pageCfg, :summary)'
        );
        $stmt->execute([
            ':docId' => $docId,
            ':ver' => $versionNumber,
            ':title' => $title,
            ':langMode' => $langMode,
            ':content' => json_encode($editableContent, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            ':layout' => json_encode($layoutStructure, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            ':pageCfg' => json_encode($pageConfig, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            ':summary' => mb_substr($summary, 0, 300),
        ]);
    }

    private function hydrate(array $row): array
    {
        return [
            'id' => $row['DocumentId'],
            'title' => $row['Title'],
            'templateId' => $row['TemplateId'],
            'templateName' => $row['TemplateName'] ?? null,
            'documentType' => $row['DocumentType'],
            'languageMode' => $row['LanguageMode'],
            'status' => $row['Status'],
            'editableContent' => json_decode((string)$row['EditableContent'], true) ?: [],
            'layoutStructure' => json_decode((string)$row['LayoutStructure'], true) ?: [],
            'pageConfiguration' => json_decode((string)$row['PageConfiguration'], true) ?: [],
            'version' => (int)$row['Version'],
            'createdAt' => $row['CreatedAt'],
            'updatedAt' => $row['UpdatedAt'],
        ];
    }
}
