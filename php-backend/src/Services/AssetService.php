<?php
declare(strict_types=1);

namespace Portal\Services;

use finfo;
use Portal\Config\Database;
use Portal\Config\Env;
use Portal\Core\Response;

final class AssetService
{
    private const ALLOWED_MIME_MAP = [
        'image/png' => 'png',
        'image/jpeg' => 'jpg',
        'image/webp' => 'webp',
        'image/svg+xml' => 'svg',
        'font/ttf' => 'ttf',
        'application/x-font-ttf' => 'ttf',
        'application/x-font-truetype' => 'ttf',
        'font/sfnt' => 'ttf',
        'font/otf' => 'otf',
        'application/vnd.ms-opentype' => 'otf',
        'application/x-font-opentype' => 'otf',
        'font/woff' => 'woff',
        'application/font-woff' => 'woff',
        'font/woff2' => 'woff2',
        'application/font-woff2' => 'woff2',
    ];

    private const ALLOWED_CATEGORIES = ['logo', 'letterhead', 'photo', 'illustration', 'signature', 'seal', 'font'];

    private static function deriveFontFamilyName(string $originalName): string
    {
        $noExt = preg_replace('/\.(ttf|otf|woff2?)$/i', '', $originalName) ?? $originalName;
        $clean = preg_replace('/[_-]+/', ' ', $noExt) ?? $noExt;
        $clean = preg_replace('/[\'"`\\\\<>]/', '', $clean) ?? $clean;
        $clean = trim((string)(preg_replace('/\s+/', ' ', $clean) ?? $clean));
        return $clean !== '' ? mb_substr($clean, 0, 64) : 'Custom Font';
    }

    public function list(array $query): array
    {
        $pdo = Database::connection();
        $category = trim((string)($query['category'] ?? ''));

        if ($category !== '' && in_array($category, self::ALLOWED_CATEGORIES, true)) {
            $stmt = $pdo->prepare('SELECT * FROM dbo.Assets WHERE AssetCategory = :cat ORDER BY CreatedAt DESC');
            $stmt->execute([':cat' => $category]);
        } else {
            $stmt = $pdo->query('SELECT * FROM dbo.Assets ORDER BY CreatedAt DESC');
        }

        return array_map(static function (array $r): array {
            $b64 = (string)($r['Base64Content'] ?? '');
            $mime = (string)$r['MimeType'];
            $item = [
                'id' => $r['AssetId'],
                'originalName' => $r['OriginalName'],
                'mimeType' => $mime,
                'fileExtension' => $r['FileExtension'],
                'fileSizeBytes' => (int)$r['FileSizeBytes'],
                'assetCategory' => $r['AssetCategory'],
                'widthPx' => $r['WidthPx'] !== null ? (int)$r['WidthPx'] : null,
                'heightPx' => $r['HeightPx'] !== null ? (int)$r['HeightPx'] : null,
                'base64Content' => $b64,
                'dataUrl' => $b64 !== '' ? "data:{$mime};base64,{$b64}" : '',
                'url' => '/api/assets/' . $r['AssetId'] . '/file',
                'createdAt' => $r['CreatedAt'],
            ];
            if (($r['AssetCategory'] ?? '') === 'font') {
                $item['fontFamilyName'] = self::deriveFontFamilyName((string)$r['OriginalName']);
            }
            return $item;
        }, $stmt->fetchAll());
    }

    public function upload(array $file, string $category): array
    {
        if (!isset($file['tmp_name'], $file['error']) || (int)$file['error'] !== UPLOAD_ERR_OK) {
            Response::error('File upload failed.', 400);
        }

        if (!in_array($category, self::ALLOWED_CATEGORIES, true)) {
            $category = 'logo';
        }

        $maxBytes = Env::getInt('UPLOAD_MAX_BYTES', 5242880);
        $size = (int)($file['size'] ?? 0);
        if ($size <= 0 || $size > $maxBytes) {
            Response::error('Uploaded file exceeds the allowed size limit.', 413);
        }

        $tmpPath = (string)$file['tmp_name'];
        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mimeType = (string)$finfo->file($tmpPath);

        if (!isset(self::ALLOWED_MIME_MAP[$mimeType])) {
            Response::error('Unsupported file type. Only PNG, JPEG, WebP, and SVG images are permitted.', 415);
        }

        $ext = self::ALLOWED_MIME_MAP[$mimeType];
        $width = null;
        $height = null;

        $rawBytes = file_get_contents($tmpPath);
        if ($rawBytes === false || $rawBytes === '') {
            Response::error('Unable to read uploaded file.', 400);
        }

        $isFont = in_array($ext, ['ttf', 'otf', 'woff', 'woff2'], true);
        if ($isFont) {
            $canonicalFontMime = [
                'ttf' => 'font/ttf',
                'otf' => 'font/otf',
                'woff' => 'font/woff',
                'woff2' => 'font/woff2',
            ];
            $mimeType = $canonicalFontMime[$ext] ?? $mimeType;
            $category = 'font';
        } elseif ($ext === 'svg') {
            if (preg_match('/<(script|foreignObject|iframe)\b/i', $rawBytes) || preg_match('/\son\w+\s*=/i', $rawBytes)) {
                Response::error('SVG file contains unsafe active content and was rejected.', 422);
            }
        } else {
            $imgInfo = @getimagesize($tmpPath);
            if ($imgInfo === false) {
                Response::error('Invalid or corrupted image file.', 422);
            }
            $width = (int)$imgInfo[0];
            $height = (int)$imgInfo[1];
        }

        $base64Content = base64_encode($rawBytes);
        $sha256 = hash('sha256', $rawBytes);
        $originalName = mb_substr(basename((string)($file['name'] ?? 'asset.' . $ext)), 0, 255);
        $logicalName = bin2hex(random_bytes(16)) . '.' . $ext;

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'INSERT INTO dbo.Assets
             (OriginalName, StoredFileName, RelativePath, MimeType, FileExtension, FileSizeBytes, AssetCategory, WidthPx, HeightPx, Sha256Hash, Base64Content)
             OUTPUT INSERTED.AssetId
             VALUES (:orig, :stored, :relPath, :mime, :ext, :size, :cat, :w, :h, :sha, :b64)'
        );
        $stmt->execute([
            ':orig' => $originalName,
            ':stored' => $logicalName,
            ':relPath' => 'db:base64',
            ':mime' => $mimeType,
            ':ext' => $ext,
            ':size' => $size,
            ':cat' => $category,
            ':w' => $width,
            ':h' => $height,
            ':sha' => $sha256,
            ':b64' => $base64Content,
        ]);
        $assetId = (string)$stmt->fetchColumn();

        $res = [
            'id' => $assetId,
            'originalName' => $originalName,
            'mimeType' => $mimeType,
            'fileExtension' => $ext,
            'fileSizeBytes' => $size,
            'assetCategory' => $category,
            'widthPx' => $width,
            'heightPx' => $height,
            'base64Content' => $base64Content,
            'dataUrl' => "data:{$mimeType};base64,{$base64Content}",
            'url' => '/api/assets/' . $assetId . '/file',
        ];
        if ($category === 'font') {
            $res['fontFamilyName'] = self::deriveFontFamilyName($originalName);
        }
        return $res;
    }

    public function serveFile(string $id): never
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT MimeType, Base64Content FROM dbo.Assets WHERE AssetId = :id');
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();
        if (!$row || empty($row['Base64Content'])) {
            Response::error('Asset not found.', 404);
        }

        $binary = base64_decode((string)$row['Base64Content'], true);
        if ($binary === false) {
            Response::error('Stored asset content is corrupted.', 500);
        }

        Response::applySecurityHeaders();
        header('Content-Type: ' . $row['MimeType']);
        header('Content-Length: ' . strlen($binary));
        header('Cache-Control: public, max-age=86400');
        echo $binary;
        exit;
    }

    public function delete(string $id): void
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare('DELETE FROM dbo.Assets WHERE AssetId = :id');
        $stmt->execute([':id' => $id]);
        if ($stmt->rowCount() === 0) {
            Response::error('Asset not found.', 404);
        }
    }
}
