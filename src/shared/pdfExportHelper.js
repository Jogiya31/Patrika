import { toJpeg, toPng } from 'html-to-image';
import { PDFDocument } from 'pdf-lib';

export function downloadBlobSafely(blob, filename) {
  if (!blob || blob.size === 0) {
    throw new Error('Generated file is empty.');
  }
  const cleanName = String(filename || 'document').replace(/[\\/:*?"<>|]+/g, '_').trim() || 'document';
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = cleanName;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 15000);
}

export async function waitForImagesAndFonts(containerNode) {
  try {
    if (document.fonts?.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => setTimeout(resolve, 1500)),
      ]);
    }
  } catch {
    // Continue even if fonts API is restricted
  }

  if (!containerNode) return;
  const imgs = Array.from(containerNode.querySelectorAll('img'));
  await Promise.all(
    imgs.map(
      (img) =>
        new Promise((resolve) => {
          if (img.complete) {
            if (typeof img.decode === 'function') {
              img.decode().catch(() => {}).finally(resolve);
            } else {
              resolve();
            }
            return;
          }
          const done = () => resolve();
          const timer = setTimeout(done, 2500);
          img.addEventListener(
            'load',
            () => {
              clearTimeout(timer);
              done();
            },
            { once: true }
          );
          img.addEventListener(
            'error',
            () => {
              clearTimeout(timer);
              done();
            },
            { once: true }
          );
        })
    )
  );
}

export async function capturePageDataUrl(node, backgroundColor = '#FFFFFF') {
  if (!node) {
    throw new Error('Page node not mounted for capture.');
  }
  const width = node.offsetWidth || 794;
  const height = node.offsetHeight || 1123;
  const baseOpts = {
    width,
    height,
    backgroundColor: backgroundColor || '#FFFFFF',
    skipAutoScale: true,
    cacheBust: false,
  };

  try {
    return await toPng(node, { ...baseOpts, pixelRatio: 2 });
  } catch {
    // Retry skipping stylesheet font embedding if CSSOM/font fetch fails
  }

  try {
    return await toPng(node, { ...baseOpts, pixelRatio: 2, skipFonts: true });
  } catch {
    // Fallback to JPEG at 1.75x if PNG serialization throws
  }

  return await toJpeg(node, {
    ...baseOpts,
    pixelRatio: 1.75,
    quality: 0.93,
    skipFonts: true,
  });
}

function dataUrlToUint8Array(dataUrl) {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return null;
  const base64 = dataUrl.slice(commaIdx + 1);
  const binStr = atob(base64);
  const len = binStr.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return bytes;
}

export async function buildPdfBlobFromPageImages(doc, renderedDataUrls) {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(String(doc?.title || 'Document'));
  pdfDoc.setCreator('Patrika Studio');

  const cfg = doc?.pageConfiguration || { size: 'A4', orientation: 'portrait' };
  const isLandscape = cfg.orientation === 'landscape';
  const baseW = cfg.size === 'Letter' ? 612 : 595.28;
  const baseH = cfg.size === 'Legal' ? 1008 : cfg.size === 'Letter' ? 792 : 841.89;
  const pageW = isLandscape ? baseH : baseW;
  const pageH = isLandscape ? baseW : baseH;

  for (const dataUrl of renderedDataUrls) {
    if (!dataUrl || typeof dataUrl !== 'string') continue;
    const bytes = dataUrlToUint8Array(dataUrl);
    if (!bytes || bytes.length === 0) continue;
    const pdfPage = pdfDoc.addPage([pageW, pageH]);
    const isJpeg =
      dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg');
    const embedded = isJpeg ? await pdfDoc.embedJpg(bytes) : await pdfDoc.embedPng(bytes);
    pdfPage.drawImage(embedded, { x: 0, y: 0, width: pageW, height: pageH });
  }

  if (pdfDoc.getPageCount() === 0) {
    throw new Error('No document pages could be rendered into the PDF.');
  }

  const pdfBytes = await pdfDoc.save();
  return new Blob([pdfBytes], { type: 'application/pdf' });
}
