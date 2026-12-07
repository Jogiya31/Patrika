<?php
declare(strict_types=1);

namespace Portal\Services;

use Mpdf\Mpdf;
use PhpOffice\PhpWord\IOFactory;
use PhpOffice\PhpWord\PhpWord;
use PhpOffice\PhpWord\SimpleType\Jc;
use Portal\Config\Database;
use Portal\Core\Security;

final class ExportService
{
    public function filterPagesByScope(array $doc, string $scope): array
    {
        $pages = $doc['editableContent']['pages'] ?? [];
        if ($scope === 'all' || $scope === 'bilingual') {
            return $pages;
        }
        $filtered = array_values(array_filter($pages, static fn(array $p) => ($p['language'] ?? 'en') === $scope));
        return $filtered !== [] ? $filtered : $pages;
    }

    public function exportHtml(array $doc, string $scope = 'all'): string
    {
        $pages = $this->filterPagesByScope($doc, $scope);
        $pageCfg = $doc['pageConfiguration'] ?? ['size' => 'A4', 'orientation' => 'portrait'];
        $widthMm = ($pageCfg['orientation'] ?? 'portrait') === 'landscape' ? 297 : 210;
        $heightMm = ($pageCfg['orientation'] ?? 'portrait') === 'landscape' ? 210 : 297;
        $titleEsc = Security::escapeHtml((string)($doc['title'] ?? 'Document'));

        $pagesHtml = '';
        foreach ($pages as $page) {
            $bg = Security::escapeHtml((string)($page['backgroundColor'] ?? '#ffffff'));
            $elementsHtml = '';
            foreach (($page['elements'] ?? []) as $el) {
                $elementsHtml .= $this->renderElementToHtml($el);
            }
            $pagesHtml .= "<section class=\"doc-page\" style=\"width:{$widthMm}mm;min-height:{$heightMm}mm;background:{$bg};position:relative;overflow:hidden;margin:0 auto 16px auto;box-sizing:border-box;page-break-after:always;\">{$elementsHtml}</section>";
        }

        $fontFacesCss = '';
        try {
            $pdo = Database::connection();
            $fontStmt = $pdo->query("SELECT OriginalName, MimeType, FileExtension, Base64Content FROM dbo.Assets WHERE AssetCategory = 'font'");
            foreach ($fontStmt->fetchAll() as $fr) {
                if (empty($fr['Base64Content'])) {
                    continue;
                }
                $noExt = preg_replace('/\.(ttf|otf|woff2?)$/i', '', (string)$fr['OriginalName']) ?? (string)$fr['OriginalName'];
                $fam = trim((string)(preg_replace('/\s+/', ' ', (string)(preg_replace('/[\'"`\\\\<>]/', '', (string)(preg_replace('/[_-]+/', ' ', $noExt) ?? $noExt)) ?? $noExt)) ?? $noExt));
                if ($fam === '') {
                    $fam = 'Custom Font';
                }
                $ext = strtolower((string)($fr['FileExtension'] ?? 'ttf'));
                $fmt = match ($ext) {
                    'woff2' => 'woff2',
                    'woff' => 'woff',
                    'otf' => 'opentype',
                    default => 'truetype',
                };
                $mime = (string)($fr['MimeType'] ?? 'font/ttf');
                $b64 = (string)$fr['Base64Content'];
                $fontFacesCss .= "@font-face { font-family: '{$fam}'; src: url('data:{$mime};base64,{$b64}') format('{$fmt}'); font-weight: 100 900; font-style: normal; font-display: swap; }\n  ";
            }
        } catch (\Throwable) {
            // Skip custom font loading if DB unavailable
        }

        return "<!doctype html>
<html lang=\"hi\">
<head>
<meta charset=\"utf-8\" />
<title>{$titleEsc}</title>
<style>
  @page { size: {$pageCfg['size']} {$pageCfg['orientation']}; margin: 0; }
  * { box-sizing: border-box; }
  {$fontFacesCss}body { margin: 0; padding: 16px; background: #f1f5f9; font-family: 'Noto Sans Devanagari', 'Plus Jakarta Sans', sans-serif; color: #1e293b; }
  .doc-editable-rich { word-break: break-word; overflow-wrap: break-word; }
  .doc-editable-rich p, .doc-editable-rich h1, .doc-editable-rich h2, .doc-editable-rich h3, .doc-editable-rich h4 { margin: 0 0 0.25em 0; }
  .doc-editable-rich ul { list-style-type: disc; padding-left: 1.35em; margin: 0.2em 0; }
  .doc-editable-rich ol { list-style-type: decimal; padding-left: 1.35em; margin: 0.2em 0; }
  .doc-editable-rich li { margin-bottom: 0.15em; }
  .doc-editable-rich p:last-child, .doc-editable-rich ul:last-child, .doc-editable-rich ol:last-child { margin-bottom: 0; }
  .doc-editable-rich a { color: #2563eb; text-decoration: underline; }
  @media print { body { padding: 0; background: #ffffff; } .doc-page { margin: 0 !important; box-shadow: none !important; } }
</style>
</head>
<body>
{$pagesHtml}
</body>
</html>";
    }

    public function exportPdf(array $doc, string $scope = 'all'): string
    {
        $pageCfg = $doc['pageConfiguration'] ?? ['size' => 'A4', 'orientation' => 'portrait'];
        $format = strtoupper((string)($pageCfg['size'] ?? 'A4'));
        if (($pageCfg['orientation'] ?? 'portrait') === 'landscape') {
            $format .= '-L';
        }

        $mpdf = new Mpdf([
            'mode' => 'utf-8',
            'format' => $format,
            'margin_left' => 0,
            'margin_right' => 0,
            'margin_top' => 0,
            'margin_bottom' => 0,
            'autoScriptToLang' => true,
            'autoLangToFont' => true,
            'default_font' => 'freesans',
        ]);
        $mpdf->SetTitle((string)($doc['title'] ?? 'Document'));
        $mpdf->WriteHTML($this->exportHtml($doc, $scope));
        return (string)$mpdf->Output('', 'S');
    }

    public function exportDocx(array $doc, string $scope = 'all'): string
    {
        $phpWord = new PhpWord();
        $phpWord->getSettings()->setUpdateFields(true);
        $phpWord->setDefaultFontName('Noto Sans Devanagari');
        $phpWord->setDefaultFontSize(11);

        $pages = $this->filterPagesByScope($doc, $scope);
        $pageCfg = $doc['pageConfiguration'] ?? ['size' => 'A4', 'orientation' => 'portrait', 'margins' => ['top' => 15, 'right' => 15, 'bottom' => 15, 'left' => 15]];
        $margins = $pageCfg['margins'] ?? ['top' => 15, 'right' => 15, 'bottom' => 15, 'left' => 15];

        foreach ($pages as $page) {
            $section = $phpWord->addSection([
                'orientation' => ($pageCfg['orientation'] ?? 'portrait') === 'landscape' ? 'landscape' : 'portrait',
                'marginTop' => ((int)($margins['top'] ?? 15)) * 56.7,
                'marginRight' => ((int)($margins['right'] ?? 15)) * 56.7,
                'marginBottom' => ((int)($margins['bottom'] ?? 15)) * 56.7,
                'marginLeft' => ((int)($margins['left'] ?? 15)) * 56.7,
            ]);

            $elements = $page['elements'] ?? [];
            usort($elements, static fn($a, $b) => ((int)($a['y'] ?? 0)) <=> ((int)($b['y'] ?? 0)));

            foreach ($elements as $el) {
                $type = $el['type'] ?? 'text';
                if ($type === 'text' || $type === 'header' || $type === 'footer') {
                    $plainText = trim(strip_tags((string)($el['html'] ?? $el['text'] ?? '')));
                    if ($plainText === '') {
                        continue;
                    }
                    $style = $el['style'] ?? [];
                    $align = match ($style['textAlign'] ?? 'left') {
                        'center' => Jc::CENTER,
                        'right' => Jc::RIGHT,
                        'justify' => Jc::BOTH,
                        default => Jc::START,
                    };
                    $fontStyle = [
                        'name' => ($page['language'] ?? 'en') === 'hi' ? 'Noto Sans Devanagari' : 'Calibri',
                        'size' => max(8, (int)round(((float)($style['fontSize'] ?? 13)) * 0.75)),
                        'bold' => (($style['fontWeight'] ?? '400') === '700' || ($style['fontWeight'] ?? '') === 'bold'),
                        'italic' => (($style['fontStyle'] ?? '') === 'italic'),
                        'color' => ltrim((string)($style['color'] ?? '1E293B'), '#'),
                    ];
                    foreach (preg_split('/\r\n|\r|\n/', $plainText) as $line) {
                        $section->addText($line, $fontStyle, ['alignment' => $align, 'spaceAfter' => 80]);
                    }
                } elseif ($type === 'stat-cards' && !empty($el['cards'])) {
                    $table = $section->addTable(['borderSize' => 6, 'borderColor' => '9A7BC2', 'cellMargin' => 100]);
                    $table->addRow();
                    foreach ($el['cards'] as $card) {
                        $cell = $table->addCell(2200);
                        $cell->addText((string)($card['label'] ?? ''), ['bold' => true, 'size' => 10], ['alignment' => Jc::CENTER]);
                        $cell->addText((string)($card['value'] ?? ''), ['bold' => true, 'size' => 14, 'color' => '664595'], ['alignment' => Jc::CENTER]);
                    }
                } elseif ($type === 'table' && !empty($el['rows'])) {
                    $table = $section->addTable(['borderSize' => 6, 'borderColor' => 'CBD5E1', 'cellMargin' => 80]);
                    foreach ($el['rows'] as $row) {
                        $table->addRow();
                        foreach ($row as $cellText) {
                            $table->addCell(2200)->addText((string)$cellText, ['size' => 10]);
                        }
                    }
                } elseif ($type === 'image' || $type === 'logo-card') {
                    $resolvedSrc = $this->resolveSafeImageDataUrl((string)($el['src'] ?? ''));
                    if ($resolvedSrc !== '' && preg_match('#^data:image/(png|jpeg|jpg);base64,([A-Za-z0-9+/=]+)$#i', $resolvedSrc, $m)) {
                        $imgBin = base64_decode($m[2], true);
                        if ($imgBin !== false && $imgBin !== '') {
                            $tmpImg = tempnam(sys_get_temp_dir(), 'docx_img_') . '.' . strtolower($m[1] === 'jpeg' ? 'jpg' : $m[1]);
                            file_put_contents($tmpImg, $imgBin);
                            try {
                                $widthPt = max(40, min(420, (int)round(((float)($el['w'] ?? 160)) * 0.65)));
                                $section->addImage($tmpImg, ['width' => $widthPt]);
                            } catch (\Throwable) {
                                // Skip malformed raster image without aborting DOCX export
                            } finally {
                                @unlink($tmpImg);
                            }
                        }
                    } elseif (!empty($el['caption']) || !empty($el['label'])) {
                        $labelTxt = trim((string)($el['caption'] ?? $el['label'] ?? ''));
                        if ($labelTxt !== '') {
                            $section->addText($labelTxt, ['size' => 9, 'italic' => true, 'color' => '475569']);
                        }
                    }
                }
            }
        }

        $tmpFile = tempnam(sys_get_temp_dir(), 'docx_');
        $writer = IOFactory::createWriter($phpWord, 'Word2007');
        $writer->save($tmpFile);
        $binary = (string)file_get_contents($tmpFile);
        @unlink($tmpFile);
        return $binary;
    }

    private function renderElementToHtml(array $el): string
    {
        if (!empty($el['hidden'])) {
            return '';
        }
        $x = (float)($el['x'] ?? 0);
        $y = (float)($el['y'] ?? 0);
        $w = (float)($el['w'] ?? 200);
        $h = (float)($el['h'] ?? 40);
        $z = (int)($el['zIndex'] ?? 1);
        $s = $el['style'] ?? [];
        $opacity = isset($s['opacity']) ? (float)$s['opacity'] : 1.0;
        $blend = (!empty($s['mixBlendMode']) && $s['mixBlendMode'] !== 'normal')
            ? 'mix-blend-mode:' . Security::escapeHtml((string)$s['mixBlendMode']) . ';'
            : '';
        $effects = $this->resolveShadowAndBlurCss($s);
        $basePos = "position:absolute;left:{$x}px;top:{$y}px;width:{$w}px;height:{$h}px;z-index:{$z};box-sizing:border-box;";
        $type = $el['type'] ?? 'text';

        if ($type === 'shape' || $type === 'divider') {
            return $this->renderShapeToHtml($el, $basePos);
        }

        if ($type === 'text' || $type === 'header' || $type === 'footer') {
            $color = Security::escapeHtml((string)($s['color'] ?? '#1e293b'));
            $fill = $this->resolveFillCss($s, 'transparent');
            $bg = $fill['isNone'] ? 'transparent' : Security::escapeHtml($fill['backgroundCss']);
            $fontFamily = Security::escapeHtml((string)($s['fontFamily'] ?? "'DM Sans', 'Noto Sans Devanagari', sans-serif"));
            $fontSize = (float)($s['fontSize'] ?? 13);
            $fontWeight = Security::escapeHtml((string)($s['fontWeight'] ?? '400'));
            $fontStyle = (!empty($s['fontStyle']) && $s['fontStyle'] !== 'normal') ? 'font-style:' . Security::escapeHtml((string)$s['fontStyle']) . ';' : '';
            $textDeco = (!empty($s['textDecoration']) && $s['textDecoration'] !== 'none') ? 'text-decoration:' . Security::escapeHtml((string)$s['textDecoration']) . ';' : '';
            $textTrans = (!empty($s['textTransform']) && $s['textTransform'] !== 'none') ? 'text-transform:' . Security::escapeHtml((string)$s['textTransform']) . ';' : '';
            $letterSp = !empty($s['letterSpacing']) ? 'letter-spacing:' . (float)$s['letterSpacing'] . 'px;' : '';
            $lineHeight = (float)($s['lineHeight'] ?? 1.5);
            $pad = (int)($s['padding'] ?? 4);
            $align = Security::escapeHtml((string)($s['textAlign'] ?? 'left'));
            $justify = match ($s['verticalAlign'] ?? 'top') {
                'middle' => 'center',
                'bottom' => 'flex-end',
                default => 'flex-start',
            };
            $rad = Security::escapeHtml((string)($s['borderRadius'] ?? '0px'));
            $bw = (int)($s['borderWidth'] ?? 0);
            $bc = Security::escapeHtml((string)($s['borderColor'] ?? '#cbd5e1'));
            $bs = Security::escapeHtml((string)($s['borderStyle'] ?? 'solid'));
            $borderCss = $bw > 0 ? "border:{$bw}px {$bs} {$bc};" : '';
            $rawHtml = (isset($el['html']) && $el['html'] !== '')
                ? (string)$el['html']
                : nl2br(Security::escapeHtml((string)($el['text'] ?? '')));
            $content = Security::sanitizeRichTextHtml($rawHtml);
            return "<div style=\"{$basePos}opacity:{$opacity};{$blend}{$effects['boxShadow']}{$effects['blurFilter']}{$borderCss}border-radius:{$rad};overflow:hidden;display:flex;flex-direction:column;justify-content:{$justify};color:{$color};background:{$bg};font-family:{$fontFamily};font-size:{$fontSize}px;font-weight:{$fontWeight};{$fontStyle}{$textDeco}{$textTrans}{$letterSp}text-align:{$align};line-height:{$lineHeight};padding:{$pad}px;\"><div class=\"doc-editable-rich\" style=\"width:100%;\">{$content}</div></div>";
        }

        if ($type === 'stat-cards' && !empty($el['cards'])) {
            $hasCustomFill = isset($s['fillType']) || isset($s['backgroundColor']) || isset($s['backgroundGradient']);
            $ribbonFill = $this->resolveFillCss($s, '#8B5BB0');
            $ribbonBg = !$hasCustomFill
                ? 'linear-gradient(90deg,#8B5BB0 0%,#D96497 55%,#8D5DB2 100%)'
                : ($ribbonFill['isNone'] ? 'transparent' : Security::escapeHtml($ribbonFill['backgroundCss']));
            $ribbonRadius = (isset($s['borderRadius']) && trim((string)$s['borderRadius']) !== '')
                ? Security::escapeHtml((string)$s['borderRadius'])
                : '34px';
            $bw = (float)($s['borderWidth'] ?? 0);
            $bc = Security::escapeHtml((string)($s['borderColor'] ?? '#9E82C4'));
            $bs = Security::escapeHtml((string)($s['borderStyle'] ?? 'solid'));
            $ribbonBorder = $bw > 0 ? "border:{$bw}px {$bs} {$bc};box-sizing:border-box;" : '';
            $cardsHtml = '';
            foreach ($el['cards'] as $c) {
                $lbl = Security::escapeHtml((string)($c['label'] ?? ''));
                $val = Security::escapeHtml((string)($c['value'] ?? ''));
                $cardsHtml .= "<div style=\"flex:1;background:#fff;border:1.5px solid #9a7bc2;border-radius:12px;padding:10px;text-align:center;\"><div style=\"font-size:11px;color:#475569;\">{$lbl}</div><div style=\"font-size:20px;font-weight:700;color:#664595;\">{$val}</div></div>";
            }
            return "<div style=\"{$basePos}opacity:{$opacity};{$blend}{$effects['blurFilter']}display:flex;align-items:center;\"><div style=\"position:absolute;inset:14px 4px;border-radius:{$ribbonRadius};background:{$ribbonBg};{$ribbonBorder}opacity:0.92;{$effects['boxShadow']}\"></div><div style=\"position:relative;z-index:2;width:100%;display:flex;gap:12px;padding:0 14px;\">{$cardsHtml}</div></div>";
        }

        if ($type === 'table' && !empty($el['rows'])) {
            $rowsHtml = '';
            foreach ($el['rows'] as $row) {
                $cells = '';
                foreach ($row as $cell) {
                    $cells .= '<td style="border:1px solid #cbd5e1;padding:6px 8px;">' . Security::escapeHtml((string)$cell) . '</td>';
                }
                $rowsHtml .= "<tr>{$cells}</tr>";
            }
            $rad = Security::escapeHtml((string)($s['borderRadius'] ?? '0px'));
            return "<div style=\"{$basePos}opacity:{$opacity};{$blend}{$effects['boxShadow']}{$effects['blurFilter']}border-radius:{$rad};overflow:hidden;\"><table style=\"width:100%;border-collapse:collapse;font-size:12px;\">{$rowsHtml}</table></div>";
        }

        if ($type === 'image' || $type === 'logo-card') {
            $safeSrc = $this->resolveSafeImageDataUrl((string)($el['src'] ?? ''));
            if ($safeSrc === '') {
                $fallback = Security::escapeHtml((string)($el['caption'] ?? $el['label'] ?? ''));
                return $fallback !== '' ? "<div style=\"{$basePos}display:flex;align-items:center;justify-content:center;border:1px solid #cbd5e1;font-size:11px;color:#475569;\">{$fallback}</div>" : '';
            }
            $isLogoCard = $type === 'logo-card';
            $fill = $this->resolveFillCss($s, $isLogoCard ? '#FFFFFF' : 'transparent');
            $bgCss = $fill['isNone'] ? 'transparent' : Security::escapeHtml($fill['backgroundCss']);
            $fit = Security::escapeHtml((string)($s['objectFit'] ?? 'contain'));
            $alt = Security::escapeHtml((string)($el['alt'] ?? $el['caption'] ?? 'Image'));
            $radius = Security::escapeHtml((string)($s['borderRadius'] ?? ($isLogoCard ? '10px' : '0px')));
            $srcEsc = Security::escapeHtml($safeSrc);
            $bw = (float)($s['borderWidth'] ?? ($isLogoCard ? 1.5 : 0));
            $bc = Security::escapeHtml((string)($s['borderColor'] ?? ($isLogoCard ? '#9E82C4' : '#CBD5E1')));
            $bs = Security::escapeHtml((string)($s['borderStyle'] ?? 'solid'));
            $pad = (int)($s['padding'] ?? ($isLogoCard ? 8 : 0));
            $borderCss = $bw > 0 ? "border:{$bw}px {$bs} {$bc};" : '';
            $padCss = $pad > 0 ? "padding:{$pad}px;" : '';
            $shadowCss = $effects['boxShadow'] !== '' ? $effects['boxShadow'] : ($isLogoCard ? 'box-shadow:0 2px 8px rgba(102,69,149,0.08);' : '');
            return "<div style=\"{$basePos}opacity:{$opacity};{$blend}{$shadowCss}{$effects['blurFilter']}display:flex;align-items:center;justify-content:center;overflow:hidden;box-sizing:border-box;background:{$bgCss};{$borderCss}border-radius:{$radius};{$padCss}\"><img src=\"{$srcEsc}\" alt=\"{$alt}\" style=\"width:100%;height:100%;object-fit:{$fit};display:block;\" /></div>";
        }

        return '';
    }

    private function resolveFillCss(array $s, string $fallback = '#6E479E'): array
    {
        $fillType = (string)($s['fillType']
            ?? (!empty($s['backgroundGradient'])
                ? 'gradient'
                : (($s['backgroundColor'] ?? '') === 'transparent' || ($fallback === 'transparent' && empty($s['backgroundColor']))
                    ? 'none'
                    : 'solid')));
        $isNone = $fillType === 'none' || (($s['backgroundColor'] ?? '') === 'transparent');
        $isGradient = $fillType === 'gradient';
        $start = (string)($s['gradientStart'] ?? '#6E479E');
        $end = (string)($s['gradientEnd'] ?? '#D96497');
        $angle = (int)($s['gradientAngle'] ?? 90);
        $solidColor = $isNone ? 'transparent' : (string)($s['backgroundColor'] ?? $fallback);
        $bgCss = $isNone
            ? 'transparent'
            : ($isGradient
                ? (string)($s['backgroundGradient'] ?? "linear-gradient({$angle}deg,{$start} 0%,{$end} 100%)")
                : $solidColor);

        return ['isNone' => $isNone, 'backgroundCss' => $bgCss];
    }

    private function resolveBackdropCss(array $s): string
    {
        $mode = (string)($s['backdropFillType'] ?? ((!empty($s['backdropColor']) && $s['backdropColor'] !== 'transparent') ? 'solid' : 'none'));
        if ($mode === 'none') {
            return '';
        }
        if ($mode === 'gradient') {
            $start = Security::escapeHtml((string)($s['backdropGradientStart'] ?? '#F3EFFA'));
            $end = Security::escapeHtml((string)($s['backdropGradientEnd'] ?? '#E0E7FF'));
            $angle = (int)($s['backdropGradientAngle'] ?? 135);
            return "linear-gradient({$angle}deg,{$start} 0%,{$end} 100%)";
        }
        $col = (string)($s['backdropColor'] ?? '#FFFFFF');
        return $col === 'transparent' ? '' : Security::escapeHtml($col);
    }

    private function resolveShadowAndBlurCss(array $s): array
    {
        $preset = (string)($s['shadowPreset'] ?? (!empty($s['shadow']) ? 'medium' : 'none'));
        $defaults = match ($preset) {
            'soft' => [0, 2, 8, 0, '#0F172A', 0.12, false],
            'medium' => [0, 8, 22, 0, '#0F172A', 0.18, false],
            'deep' => [0, 18, 38, -4, '#0F172A', 0.28, false],
            'hard' => [6, 6, 0, 0, '#0F172A', 0.85, false],
            'glow' => [0, 0, 24, 4, '#6E479E', 0.48, false],
            'inner' => [0, 4, 14, 0, '#0F172A', 0.28, true],
            'custom' => [0, 10, 24, 0, '#0F172A', 0.22, false],
            default => [0, 0, 0, 0, '#0F172A', 0.0, false],
        };
        $enabled = $preset !== 'none' && (($s['shadow'] ?? true) !== false);
        $sx = (int)($s['shadowX'] ?? $defaults[0]);
        $sy = (int)($s['shadowY'] ?? $defaults[1]);
        $sb = max(0, (int)($s['shadowBlur'] ?? $defaults[2]));
        $ss = (int)($s['shadowSpread'] ?? $defaults[3]);
        $sc = ltrim((string)($s['shadowColor'] ?? $defaults[4]), '#');
        $so = max(0.0, min(1.0, (float)($s['shadowOpacity'] ?? $defaults[5])));
        $inset = isset($s['shadowInset']) ? (bool)$s['shadowInset'] : $defaults[6];

        $rgba = 'rgba(15,23,42,' . $so . ')';
        if (preg_match('/^[0-9a-fA-F]{6}$/', $sc)) {
            $r = hexdec(substr($sc, 0, 2));
            $g = hexdec(substr($sc, 2, 2));
            $b = hexdec(substr($sc, 4, 2));
            $rgba = "rgba({$r},{$g},{$b},{$so})";
        }

        $boxShadow = $enabled
            ? 'box-shadow:' . ($inset ? 'inset ' : '') . "{$sx}px {$sy}px {$sb}px {$ss}px {$rgba};"
            : '';

        $blurVal = max(0, (int)($s['blur'] ?? 0));
        $filters = [];
        if ($enabled && !$inset) {
            $halfB = max(0, (int)round($sb / 2));
            $filters[] = "drop-shadow({$sx}px {$sy}px {$halfB}px {$rgba})";
        }
        if ($blurVal > 0) {
            $filters[] = "blur({$blurVal}px)";
        }

        return [
            'boxShadow' => $boxShadow,
            'blurFilter' => $blurVal > 0 ? "filter:blur({$blurVal}px);" : '',
            'svgFilter' => count($filters) > 0 ? 'filter:' . implode(' ', $filters) . ';' : '',
        ];
    }

    private function renderShapeToHtml(array $el, string $basePos): string
    {
        $s = $el['style'] ?? [];
        $kind = (string)($el['shapeKind'] ?? (($el['type'] ?? '') === 'divider' ? 'line' : 'rect'));
        $opacity = isset($s['opacity']) ? (float)$s['opacity'] : 1.0;
        $rot = isset($s['rotation']) && (float)$s['rotation'] !== 0.0 ? 'rotate(' . (float)$s['rotation'] . 'deg)' : '';
        $flip = (!empty($s['flipX']) || !empty($s['flipY']))
            ? 'scale(' . (!empty($s['flipX']) ? -1 : 1) . ',' . (!empty($s['flipY']) ? -1 : 1) . ')'
            : '';
        $transform = ($rot !== '' || $flip !== '') ? 'transform:' . trim($rot . ' ' . $flip) . ';' : '';
        $blend = (!empty($s['mixBlendMode']) && $s['mixBlendMode'] !== 'normal')
            ? 'mix-blend-mode:' . Security::escapeHtml((string)$s['mixBlendMode']) . ';'
            : '';
        $styleBase = $basePos . $transform . $blend . "opacity:{$opacity};";
        $effects = $this->resolveShadowAndBlurCss($s);

        $isNone = (($s['fillType'] ?? '') === 'none') || (($s['backgroundColor'] ?? '') === 'transparent');
        $isGrad = (($s['fillType'] ?? '') === 'gradient') || (!isset($s['fillType']) && !empty($s['backgroundGradient']));
        $fillCol = $isNone ? 'transparent' : Security::escapeHtml((string)($s['backgroundColor'] ?? '#6E479E'));
        $gradStart = Security::escapeHtml((string)($s['gradientStart'] ?? '#6E479E'));
        $gradEnd = Security::escapeHtml((string)($s['gradientEnd'] ?? '#D96497'));
        $gradAngle = (int)($s['gradientAngle'] ?? 90);
        $strokeW = (int)($s['borderWidth'] ?? ($kind === 'circle-ring' ? 6 : 0));
        $strokeCol = Security::escapeHtml((string)($s['borderColor'] ?? '#3B1E66'));
        $strokeStyle = Security::escapeHtml((string)($s['borderStyle'] ?? 'solid'));
        $borderCss = $strokeW > 0 ? "border:{$strokeW}px {$strokeStyle} {$strokeCol};" : '';

        $hasExplicitRad = isset($s['borderRadius']) && trim((string)$s['borderRadius']) !== '';
        $radRaw = $hasExplicitRad
            ? trim((string)$s['borderRadius'])
            : (in_array($kind, ['circle', 'pill', 'circle-ring'], true)
                ? '9999px'
                : ($kind === 'rounded-rect' ? '14px' : '0px'));
        $rad = Security::escapeHtml($radRaw);
        $cornerPx = 0;
        if (preg_match_all('/-?\d+(?:\.\d+)?/', $radRaw, $radMatches) && !empty($radMatches[0])) {
            $cornerPx = (int)round(max(array_map('floatval', $radMatches[0])));
        }
        $cornerPx = max(0, $cornerPx);

        $backdropCss = $this->resolveBackdropCss($s);
        $backdropStyle = $backdropCss !== '' ? "background:{$backdropCss};" : '';
        $padPx = (int)($s['padding'] ?? 0);
        $padStyle = $padPx > 0 ? "padding:{$padPx}px;" : '';

        if ($kind === 'diagonal-stripes-teal' || $kind === 'diagonal-stripes-gray') {
            $fallback = $kind === 'diagonal-stripes-teal' ? '#B9E5E3' : '#CBD5E1';
            $col = (!empty($s['backgroundColor']) && $s['backgroundColor'] !== 'transparent')
                ? Security::escapeHtml((string)$s['backgroundColor'])
                : $fallback;
            $w = $kind === 'diagonal-stripes-teal' ? 6 : 5;
            $gap = $kind === 'diagonal-stripes-teal' ? 15 : 14;
            $patternBg = $isNone ? '' : "background-image:repeating-linear-gradient(-38deg,{$col} 0px,{$col} {$w}px,transparent {$w}px,transparent {$gap}px);";
            return "<div style=\"{$styleBase}{$backdropStyle}{$padStyle}border-radius:{$rad};overflow:hidden;box-sizing:border-box;{$borderCss}{$effects['boxShadow']}{$effects['blurFilter']}\"><div style=\"width:100%;height:100%;{$patternBg}\"></div></div>";
        }

        if ($kind === 'dot-grid') {
            $pid = 'dg_' . preg_replace('/[^a-zA-Z0-9_-]/', '', (string)($el['id'] ?? 'shape'));
            $dotCol = (!empty($s['backgroundColor']) && $s['backgroundColor'] !== 'transparent')
                ? Security::escapeHtml((string)$s['backgroundColor'])
                : '#6E479E';
            $inner = $isNone
                ? ''
                : "<svg width=\"100%\" height=\"100%\" style=\"display:block;\"><defs><pattern id=\"{$pid}\" width=\"14\" height=\"14\" patternUnits=\"userSpaceOnUse\"><circle cx=\"4\" cy=\"4\" r=\"2.2\" fill=\"{$dotCol}\"/></pattern></defs><rect width=\"100%\" height=\"100%\" fill=\"url(#{$pid})\"/></svg>";
            return "<div style=\"{$styleBase}{$backdropStyle}{$padStyle}border-radius:{$rad};overflow:hidden;box-sizing:border-box;{$borderCss}{$effects['boxShadow']}{$effects['blurFilter']}\">{$inner}</div>";
        }

        if ($kind === 'line' || ($el['type'] ?? '') === 'divider') {
            $lineCol = (!empty($s['backgroundColor']) && $s['backgroundColor'] !== 'transparent')
                ? Security::escapeHtml((string)$s['backgroundColor'])
                : $strokeCol;
            if ($strokeStyle !== 'solid') {
                $h = max(2, (int)($el['h'] ?? 2));
                return "<div style=\"{$styleBase}{$effects['blurFilter']}display:flex;align-items:center;\"><div style=\"width:100%;height:0;border-top:{$h}px {$strokeStyle} {$lineCol};{$effects['boxShadow']}\"></div></div>";
            }
            $bg = $isGrad ? "linear-gradient({$gradAngle}deg,{$gradStart},{$gradEnd})" : $lineCol;
            return "<div style=\"{$styleBase}background:{$bg};border-radius:{$rad};{$effects['boxShadow']}{$effects['blurFilter']}\"></div>";
        }

        if (in_array($kind, ['rect', 'rectangle', 'rounded-rect', 'pill', 'circle', 'circle-ring'], true)) {
            $bg = $isNone
                ? 'transparent'
                : ($isGrad
                    ? Security::escapeHtml((string)($s['backgroundGradient'] ?? "linear-gradient({$gradAngle}deg,{$gradStart},{$gradEnd})"))
                    : $fillCol);
            $effStroke = $kind === 'circle-ring' ? max(2, $strokeW) : $strokeW;
            $border = $effStroke > 0 ? "border:{$effStroke}px {$strokeStyle} {$strokeCol};" : '';
            return "<div style=\"{$styleBase}background:{$bg};{$border}border-radius:{$rad};box-sizing:border-box;{$effects['boxShadow']}{$effects['blurFilter']}\"></div>";
        }

        $gid = 'sg_' . preg_replace('/[^a-zA-Z0-9_-]/', '', (string)($el['id'] ?? 'shape'));
        $svgFill = $isNone ? 'none' : ($isGrad ? "url(#{$gid})" : $fillCol);
        $dash = $strokeStyle === 'dashed' ? '6 4' : ($strokeStyle === 'dotted' ? '2 3' : '');
        $strokeAttr = 'stroke="' . ($strokeW > 0 ? $strokeCol : 'none') . "\" stroke-width=\"{$strokeW}\" "
            . ($dash !== '' ? "stroke-dasharray=\"{$dash}\" " : '')
            . 'stroke-linejoin="round" vector-effect="non-scaling-stroke"';

        $boxW = (float)($el['w'] ?? 120);
        $boxH = (float)($el['h'] ?? 120);
        $rVb = min(24.0, ($cornerPx / max(24.0, min($boxW, $boxH))) * 100.0);

        $polyPath = fn(array $pts): string => '<path d="' . $this->svgRoundedPolygonPath($pts, $cornerPx, $boxW, $boxH) . "\" fill=\"{$svgFill}\" {$strokeAttr}/>";

        $archD = $rVb > 0.5
            ? sprintf('M 4,%.2f L 4,50 A 46,46 0 0 1 96,50 L 96,%.2f Q 96,96 %.2f,96 L %.2f,96 Q 4,96 4,%.2f Z', 96 - min(18, $rVb), 96 - min(18, $rVb), 96 - min(18, $rVb), 4 + min(18, $rVb), 96 - min(18, $rVb))
            : 'M 4,96 L 4,50 A 46,46 0 0 1 96,50 L 96,96 Z';

        $c = min(18.0, $rVb);
        $cbStroke = $strokeW > 0 ? $strokeCol : ($fillCol === 'none' ? '#6E479E' : $fillCol);
        $cbWidth = max(4, $strokeW ?: 5);
        $cbCap = $c > 0.5 ? 'round' : 'square';
        $cbJoin = $c > 0.5 ? 'round' : 'miter';
        $cbPaths = $c > 0.5
            ? sprintf('<path d="M 4,28 L 4,%.2f Q 4,4 %.2f,4 L 28,4" vector-effect="non-scaling-stroke"/><path d="M 72,4 L %.2f,4 Q 96,4 96,%.2f L 96,28" vector-effect="non-scaling-stroke"/><path d="M 4,72 L 4,%.2f Q 4,96 %.2f,96 L 28,96" vector-effect="non-scaling-stroke"/><path d="M 72,96 L %.2f,96 Q 96,96 96,%.2f L 96,72" vector-effect="non-scaling-stroke"/>', 4 + $c, 4 + $c, 96 - $c, 4 + $c, 96 - $c, 4 + $c, 96 - $c, 96 - $c)
            : '<path d="M4,28 L4,4 L28,4" vector-effect="non-scaling-stroke"/><path d="M72,4 L96,4 L96,28" vector-effect="non-scaling-stroke"/><path d="M4,72 L4,96 L28,96" vector-effect="non-scaling-stroke"/><path d="M72,96 L96,96 L96,72" vector-effect="non-scaling-stroke"/>';

        $body = match ($kind) {
            'triangle' => $polyPath([[50, 4], [96, 94], [4, 94]]),
            'diamond' => $polyPath([[50, 4], [96, 50], [50, 96], [4, 50]]),
            'pentagon' => $polyPath($this->svgPolygonPts(5)),
            'hexagon' => $polyPath($this->svgPolygonPts(6, 0.0)),
            'star' => $polyPath($this->svgStarPts(5, 47.0, 20.0)),
            'seal-burst' => $polyPath($this->svgStarPts(12, 47.0, 36.0)),
            'arrow' => $polyPath([[4, 34], [62, 34], [62, 12], [96, 50], [62, 88], [62, 66], [4, 66]]),
            'double-arrow' => $polyPath([[4, 50], [28, 16], [28, 36], [72, 36], [72, 16], [96, 50], [72, 84], [72, 64], [28, 64], [28, 84]]),
            'chevron' => $polyPath([[4, 10], [74, 10], [96, 50], [74, 90], [4, 90], [26, 50]]),
            'ribbon-wave' => "<path d=\"M 0,18 Q 25,0 50,18 T 100,18 L 100,82 Q 75,100 50,82 T 0,82 Z\" fill=\"{$svgFill}\" {$strokeAttr}/>",
            'arch' => "<path d=\"{$archD}\" fill=\"{$svgFill}\" {$strokeAttr}/>",
            'corner-bracket' => "<g fill=\"none\" stroke=\"{$cbStroke}\" stroke-width=\"{$cbWidth}\" stroke-linecap=\"{$cbCap}\" stroke-linejoin=\"{$cbJoin}\"" . ($dash !== '' ? " stroke-dasharray=\"{$dash}\"" : '') . ">{$cbPaths}</g>",
            'callout-bubble' => $polyPath([[4, 8], [96, 8], [96, 78], [42, 78], [22, 96], [26, 78], [4, 78]]),
            default => "<rect x=\"0\" y=\"0\" width=\"100\" height=\"100\" fill=\"{$svgFill}\" {$strokeAttr}/>",
        };

        $hasRadiusClip = !empty($s['borderRadius']) && $s['borderRadius'] !== '0px';
        $shouldClipBox = ($backdropCss !== '') || ($hasRadiusClip && $kind === 'ribbon-wave');
        $svgClipStyle = $shouldClipBox ? "display:block;overflow:hidden;border-radius:{$rad};" : 'display:block;overflow:visible;';
        $outerRadius = $shouldClipBox ? "border-radius:{$rad};" : '';
        $outerOverflow = $shouldClipBox ? 'overflow:hidden;' : 'overflow:visible;';

        return "<div style=\"{$styleBase}{$backdropStyle}{$padStyle}{$outerRadius}{$outerOverflow}box-sizing:border-box;{$effects['svgFilter']}\"><svg viewBox=\"0 0 100 100\" preserveAspectRatio=\"none\" width=\"100%\" height=\"100%\" style=\"{$svgClipStyle}\"><defs><linearGradient id=\"{$gid}\" x1=\"0%\" y1=\"0%\" x2=\"100%\" y2=\"0%\"><stop offset=\"0%\" stop-color=\"{$gradStart}\"/><stop offset=\"100%\" stop-color=\"{$gradEnd}\"/></linearGradient></defs>{$body}</svg></div>";
    }

    private function svgPolygonPts(int $sides, float $offsetDeg = -90.0): array
    {
        $pts = [];
        for ($i = 0; $i < $sides; $i++) {
            $a = deg2rad($offsetDeg + (360.0 / $sides) * $i);
            $pts[] = [round(50 + 46 * cos($a), 2), round(50 + 46 * sin($a), 2)];
        }
        return $pts;
    }

    private function svgStarPts(int $count, float $outerR, float $innerR): array
    {
        $pts = [];
        $total = $count * 2;
        for ($i = 0; $i < $total; $i++) {
            $r = ($i % 2 === 0) ? $outerR : $innerR;
            $a = deg2rad(-90.0 + (360.0 / $total) * $i);
            $pts[] = [round(50 + $r * cos($a), 2), round(50 + $r * sin($a), 2)];
        }
        return $pts;
    }

    private function svgRoundedPolygonPath(array $points, float $radiusPx, float $boxW, float $boxH): string
    {
        $n = count($points);
        if ($n < 3) {
            return '';
        }
        if ($radiusPx <= 0) {
            $d = "M {$points[0][0]},{$points[0][1]}";
            for ($i = 1; $i < $n; $i++) {
                $d .= " L {$points[$i][0]},{$points[$i][1]}";
            }
            return $d . ' Z';
        }
        $refSize = max(24.0, min($boxW ?: 120.0, $boxH ?: 120.0));
        $rVb = min(28.0, ($radiusPx / $refSize) * 100.0);
        $segs = [];
        for ($i = 0; $i < $n; $i++) {
            $prev = $points[($i - 1 + $n) % $n];
            $curr = $points[$i];
            $next = $points[($i + 1) % $n];
            $v1x = $prev[0] - $curr[0];
            $v1y = $prev[1] - $curr[1];
            $len1 = hypot($v1x, $v1y);
            $v2x = $next[0] - $curr[0];
            $v2y = $next[1] - $curr[1];
            $len2 = hypot($v2x, $v2y);
            if ($len1 < 0.001 || $len2 < 0.001) {
                $segs[] = ['start' => $curr, 'ctrl' => $curr, 'end' => $curr, 'sharp' => true];
                continue;
            }
            $d = min($rVb, $len1 * 0.44, $len2 * 0.44);
            $segs[] = [
                'start' => [round($curr[0] + ($v1x / $len1) * $d, 2), round($curr[1] + ($v1y / $len1) * $d, 2)],
                'ctrl' => $curr,
                'end' => [round($curr[0] + ($v2x / $len2) * $d, 2), round($curr[1] + ($v2y / $len2) * $d, 2)],
                'sharp' => false,
            ];
        }
        $parts = ["M {$segs[0]['start'][0]},{$segs[0]['start'][1]}"];
        foreach ($segs as $i => $seg) {
            if ($i > 0) {
                $parts[] = "L {$seg['start'][0]},{$seg['start'][1]}";
            }
            if (!$seg['sharp']) {
                $parts[] = "Q {$seg['ctrl'][0]},{$seg['ctrl'][1]} {$seg['end'][0]},{$seg['end'][1]}";
            }
        }
        $parts[] = 'Z';
        return implode(' ', $parts);
    }

    private function resolveSafeImageDataUrl(string $src): string
    {
        $trimmed = trim($src);
        if ($trimmed === '') {
            return '';
        }

        if (preg_match('#^data:image/(png|jpeg|jpg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$#i', $trimmed)) {
            return $trimmed;
        }

        if (preg_match('#/api/assets/([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})/file$#', $trimmed, $m)) {
            try {
                $pdo = Database::connection();
                $stmt = $pdo->prepare('SELECT MimeType, Base64Content FROM dbo.Assets WHERE AssetId = :id');
                $stmt->execute([':id' => $m[1]]);
                $row = $stmt->fetch();
                if ($row && !empty($row['Base64Content'])) {
                    $mime = (string)$row['MimeType'];
                    if (in_array($mime, ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'], true)) {
                        return "data:{$mime};base64," . (string)$row['Base64Content'];
                    }
                }
            } catch (\Throwable) {
                return '';
            }
        }

        return '';
    }
}
