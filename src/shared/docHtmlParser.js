function parseInlineCss(styleStr = '') {
  const map = {};
  const parts = [];
  let current = '';
  let parenDepth = 0;
  let quoteChar = '';

  for (let i = 0; i < styleStr.length; i++) {
    const ch = styleStr[i];
    if (quoteChar) {
      current += ch;
      if (ch === quoteChar && styleStr[i - 1] !== '\\') {
        quoteChar = '';
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quoteChar = ch;
      current += ch;
      continue;
    }
    if (ch === '(') {
      parenDepth++;
      current += ch;
      continue;
    }
    if (ch === ')') {
      parenDepth = Math.max(0, parenDepth - 1);
      current += ch;
      continue;
    }
    if (ch === ';' && parenDepth === 0) {
      if (current.trim()) parts.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  if (current.trim()) parts.push(current.trim());

  for (const decl of parts) {
    const colonIdx = decl.indexOf(':');
    if (colonIdx === -1) continue;
    const key = decl.slice(0, colonIdx).trim().toLowerCase();
    const val = decl.slice(colonIdx + 1).trim();
    if (key) map[key] = val;
  }
  return map;
}

function unescapeHtmlEntities(str = '') {
  return String(str)
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function stripTagsPlain(html = '') {
  return unescapeHtmlEntities(
    String(html)
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
      .replace(/<[^>]+>/g, '')
  )
    .replace(/\u00a0/g, ' ')
    .trim();
}

function parsePxNumber(val, fallback = 0) {
  if (val === undefined || val === null || val === '') return fallback;
  const num = parseFloat(String(val));
  return Number.isFinite(num) ? num : fallback;
}

function rgbToHex(r, g, b) {
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(Number(n) || 0)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function parseBoxShadowValue(shadowStr = '') {
  const s = String(shadowStr || '').trim();
  if (!s || s === 'none') return null;

  const isInset = /\binset\b/i.test(s);
  const rgbaMatch = s.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
  let shadowColor = '#0F172A';
  let shadowOpacity = 0.18;
  let numericPart = s.replace(/\binset\b/gi, '').trim();

  if (rgbaMatch) {
    shadowColor = rgbToHex(rgbaMatch[1], rgbaMatch[2], rgbaMatch[3]);
    shadowOpacity = rgbaMatch[4] !== undefined ? parseFloat(rgbaMatch[4]) : 1;
    numericPart = numericPart.replace(rgbaMatch[0], '').trim();
  } else {
    const hexMatch = numericPart.match(/#[0-9a-fA-F]{3,8}/);
    if (hexMatch) {
      shadowColor = hexMatch[0];
      numericPart = numericPart.replace(hexMatch[0], '').trim();
    }
  }

  const nums = (numericPart.match(/-?[\d.]+(?:px)?/g) || []).map((t) => parseFloat(t));
  return {
    shadowPreset: 'custom',
    shadow: true,
    shadowX: Math.round(nums[0] ?? 0),
    shadowY: Math.round(nums[1] ?? 4),
    shadowBlur: Math.max(0, Math.round(nums[2] ?? 12)),
    shadowSpread: Math.round(nums[3] ?? 0),
    shadowColor,
    shadowOpacity: Number.isFinite(shadowOpacity) ? shadowOpacity : 0.18,
    shadowInset: isInset,
  };
}

function parseBorderValue(borderStr = '') {
  const s = String(borderStr || '').trim();
  if (!s || s === 'none' || s === '0' || s === '0px') return null;
  const m = s.match(/([\d.]+)px\s+(solid|dashed|dotted|double)\s+(.+)/i);
  if (!m) return null;
  return {
    borderWidth: parseFloat(m[1]) || 0,
    borderStyle: m[2].toLowerCase(),
    borderColor: unescapeHtmlEntities(m[3].trim()),
  };
}

function extractTopLevelDivs(innerHtml = '') {
  const results = [];
  let idx = 0;

  while (idx < innerHtml.length) {
    const start = innerHtml.indexOf('<div', idx);
    if (start === -1) break;
    const afterTagName = innerHtml[start + 4];
    if (afterTagName !== ' ' && afterTagName !== '>' && afterTagName !== '\n' && afterTagName !== '\t') {
      idx = start + 4;
      continue;
    }

    let depth = 0;
    let cursor = start;
    while (cursor < innerHtml.length) {
      if (
        innerHtml.slice(cursor, cursor + 4).toLowerCase() === '<div' &&
        /[\s>]/.test(innerHtml[cursor + 4] || '')
      ) {
        depth++;
        cursor += 4;
      } else if (innerHtml.slice(cursor, cursor + 6).toLowerCase() === '</div>') {
        depth--;
        cursor += 6;
        if (depth === 0) break;
      } else {
        cursor++;
      }
    }

    results.push(innerHtml.slice(start, cursor));
    idx = cursor;
  }

  return results;
}

function parseDivOpenAndInner(divHtml = '') {
  const openEnd = divHtml.indexOf('>');
  if (openEnd === -1) return null;
  const openTag = divHtml.slice(0, openEnd + 1);
  const inner = divHtml.slice(openEnd + 1, divHtml.lastIndexOf('</div>'));
  const styleMatch = openTag.match(/\sstyle=(?:"([^"]*)"|'([^']*)')/i);
  const styleRaw = styleMatch ? unescapeHtmlEntities(styleMatch[1] ?? styleMatch[2] ?? '') : '';
  return { openTag, inner, css: parseInlineCss(styleRaw) };
}

function isSyntheticLeftoverNode(divHtml, css, x, y, w, h) {
  if (/id=["']sg_imp-txt-accent["']/i.test(divHtml)) return true;
  if (/imp-txt-(accent|heading|divider)/i.test(divHtml)) return true;
  if (Math.round(x) === 56 && Math.round(y) === 44 && Math.round(w) === 682 && Math.round(h) <= 8) {
    return true;
  }
  if (Math.round(x) === 56 && Math.round(y) === 120 && Math.round(w) === 682 && Math.round(h) <= 6) {
    return true;
  }
  return false;
}

export function parseExportedDocHtmlPages(html = '') {
  const raw = String(html || '');
  const sectionRegex = /<section\b[^>]*class=["'][^"']*\bdoc-page\b[^"']*["'][^>]*>([\s\S]*?)<\/section>/gi;
  const sections = [];
  let match;

  while ((match = sectionRegex.exec(raw)) !== null) {
    const openTagMatch = match[0].match(/^<section\b[^>]*>/i);
    const openTag = openTagMatch ? openTagMatch[0] : '<section>';
    const styleMatch = openTag.match(/\sstyle=(?:"([^"]*)"|'([^']*)')/i);
    const sectionCss = parseInlineCss(styleMatch ? unescapeHtmlEntities(styleMatch[1] ?? styleMatch[2] ?? '') : '');
    sections.push({
      inner: match[1] || '',
      backgroundColor: sectionCss.background || sectionCss['background-color'] || '#FFFFFF',
    });
  }

  if (sections.length === 0) return null;

  return sections.map((sec, pIdx) => {
    const childDivs = extractTopLevelDivs(sec.inner);
    const elements = [];

    for (let elIdx = 0; elIdx < childDivs.length; elIdx++) {
      const divHtml = childDivs[elIdx];
      const parsed = parseDivOpenAndInner(divHtml);
      if (!parsed) continue;
      const { inner, css } = parsed;

      const x = Math.round(parsePxNumber(css.left, 0));
      const y = Math.round(parsePxNumber(css.top, 0));
      const w = Math.max(2, Math.round(parsePxNumber(css.width, 120)));
      const h = Math.max(2, Math.round(parsePxNumber(css.height, 40)));
      const zIndex = Math.round(parsePxNumber(css['z-index'], elIdx + 1));

      if (isSyntheticLeftoverNode(divHtml, css, x, y, w, h)) {
        continue;
      }

      const style = {};
      if (css.opacity !== undefined) {
        const op = parseFloat(css.opacity);
        if (Number.isFinite(op)) style.opacity = op;
      }
      if (css['mix-blend-mode']) {
        style.mixBlendMode = css['mix-blend-mode'];
      }
      if (css.transform) {
        const rotMatch = css.transform.match(/rotate\(\s*(-?[\d.]+)deg\s*\)/i);
        if (rotMatch) style.rotation = parseFloat(rotMatch[1]);
        const scaleMatch = css.transform.match(/scale\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\)/i);
        if (scaleMatch) {
          if (parseFloat(scaleMatch[1]) < 0) style.flipX = true;
          if (parseFloat(scaleMatch[2]) < 0) style.flipY = true;
        }
      }
      if (css['border-radius']) {
        style.borderRadius = css['border-radius'];
      }
      if (css.border) {
        const b = parseBorderValue(css.border);
        if (b) Object.assign(style, b);
      }
      if (css['box-shadow']) {
        const sh = parseBoxShadowValue(css['box-shadow']);
        if (sh) Object.assign(style, sh);
      }

      const id = `el-imp-${pIdx + 1}-${elements.length + 1}`;
      const imgMatch = inner.match(/<img\b[^>]*>/i);
      const hasTable = /<table\b/i.test(inner);
      const hasSvg = /<svg\b/i.test(inner);
      const bgImage = css['background-image'] || '';
      const bgRaw = css.background || css['background-color'] || '';

      // 1. Image element
      if (imgMatch && stripTagsPlain(inner) === '') {
        const srcMatch = imgMatch[0].match(/\ssrc=(?:"([^"]*)"|'([^']*)')/i);
        const altMatch = imgMatch[0].match(/\salt=(?:"([^"]*)"|'([^']*)')/i);
        const imgStyleMatch = imgMatch[0].match(/\sstyle=(?:"([^"]*)"|'([^']*)')/i);
        const imgCss = parseInlineCss(imgStyleMatch ? unescapeHtmlEntities(imgStyleMatch[1] ?? imgStyleMatch[2] ?? '') : '');
        const src = srcMatch ? unescapeHtmlEntities(srcMatch[1] ?? srcMatch[2] ?? '') : '';
        const alt = altMatch ? unescapeHtmlEntities(altMatch[1] ?? altMatch[2] ?? '') : 'Imported Graphic';

        if (imgCss['object-fit']) style.objectFit = imgCss['object-fit'];
        if (css.padding !== undefined) style.padding = Math.round(parsePxNumber(css.padding, 0));
        if (bgRaw && bgRaw !== 'transparent') {
          style.fillType = 'solid';
          style.backgroundColor = bgRaw;
        } else {
          style.fillType = 'none';
          style.backgroundColor = 'transparent';
        }

        elements.push({
          id,
          type: 'image',
          semanticRole: 'image',
          x,
          y,
          w,
          h,
          zIndex,
          src,
          alt,
          style,
        });
        continue;
      }

      // 2. Diagonal stripes shape
      if (/repeating-linear-gradient/i.test(bgImage)) {
        const colMatch = bgImage.match(/repeating-linear-gradient\([^,]+,\s*([^\s,]+)/i);
        const stripeCol = colMatch ? colMatch[1] : '#0D9488';
        const isGray = /94a3b8|cbd5e1|9ca3af/i.test(stripeCol);
        style.fillType = 'solid';
        style.backgroundColor = stripeCol;
        elements.push({
          id,
          type: 'shape',
          shapeKind: isGray ? 'diagonal-stripes-gray' : 'diagonal-stripes-teal',
          semanticRole: 'decorative',
          x,
          y,
          w,
          h,
          zIndex,
          style,
        });
        continue;
      }

      // 3. Table element
      if (hasTable) {
        const rows = [];
        const trMatches = inner.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) || [];
        for (const tr of trMatches) {
          const cells = [];
          const cellMatches = tr.match(/<(th|td)\b[^>]*>([\s\S]*?)<\/\1>/gi) || [];
          for (const cell of cellMatches) {
            cells.push(stripTagsPlain(cell));
          }
          if (cells.length) rows.push(cells);
        }
        elements.push({
          id,
          type: 'table',
          semanticRole: 'table',
          x,
          y,
          w,
          h,
          zIndex,
          rows: rows.length ? rows : [['Item', 'Details']],
          style,
        });
        continue;
      }

      // 4. Dot-grid or pure SVG shape
      if (hasSvg && stripTagsPlain(inner) === '') {
        if (/id=["']dg_/i.test(inner)) {
          const dotMatch = inner.match(/<circle[^>]*fill=["']([^"']+)["']/i);
          style.fillType = 'solid';
          style.backgroundColor = dotMatch ? dotMatch[1] : '#6E479E';
          elements.push({
            id,
            type: 'shape',
            shapeKind: 'dot-grid',
            semanticRole: 'decorative',
            x,
            y,
            w,
            h,
            zIndex,
            style,
          });
          continue;
        }
        const fillMatch = inner.match(/fill=["'](#[0-9a-fA-F]{3,8})["']/i);
        style.fillType = fillMatch ? 'solid' : 'none';
        if (fillMatch) style.backgroundColor = fillMatch[1];
        elements.push({
          id,
          type: 'shape',
          shapeKind: 'rect',
          semanticRole: 'decorative',
          x,
          y,
          w,
          h,
          zIndex,
          style,
        });
        continue;
      }

      // 5. Pure CSS Box Shape (no inner text)
      const plainText = stripTagsPlain(inner);
      if (plainText === '' && !/<(p|ul|ol|h[1-6]|span)\b/i.test(inner)) {
        if (bgRaw && /linear-gradient/i.test(bgRaw)) {
          style.fillType = 'gradient';
          style.backgroundGradient = bgRaw;
        } else if (bgRaw === 'transparent' || (!bgRaw && style.borderWidth > 0)) {
          style.fillType = 'none';
          style.backgroundColor = 'transparent';
        } else if (bgRaw) {
          style.fillType = 'solid';
          style.backgroundColor = bgRaw;
        }

        let shapeKind = 'rect';
        if (style.fillType === 'none' && style.borderWidth >= 4 && style.borderRadius) {
          shapeKind = 'circle-ring';
        } else if (style.borderRadius === '9999px') {
          shapeKind = 'pill';
        } else if (style.borderRadius && style.borderRadius !== '0px') {
          shapeKind = 'rounded-rect';
        } else if (h <= 6 && w >= 60) {
          shapeKind = 'line';
        }

        elements.push({
          id,
          type: shapeKind === 'line' ? 'divider' : 'shape',
          shapeKind,
          semanticRole: 'decorative',
          x,
          y,
          w,
          h,
          zIndex,
          style,
        });
        continue;
      }

      // 6. Rich Text Element
      let richInnerHtml = inner.trim();
      const richWrapperMatch = richInnerHtml.match(
        /^<div\b[^>]*class=["'][^"']*doc-editable-rich[^"']*["'][^>]*>([\s\S]*)<\/div>$/i
      );
      if (richWrapperMatch) {
        richInnerHtml = richWrapperMatch[1].trim();
      }

      if (bgRaw && /linear-gradient/i.test(bgRaw)) {
        style.fillType = 'gradient';
        style.backgroundGradient = bgRaw;
      } else if (!bgRaw || bgRaw === 'transparent') {
        style.fillType = 'none';
      } else {
        style.fillType = 'solid';
        style.backgroundColor = bgRaw;
      }

      if (css['font-family']) style.fontFamily = unescapeHtmlEntities(css['font-family']);
      if (css['font-size']) style.fontSize = parsePxNumber(css['font-size'], 13);
      if (css['font-weight']) style.fontWeight = css['font-weight'];
      if (css['font-style']) style.fontStyle = css['font-style'];
      if (css['text-decoration']) style.textDecoration = css['text-decoration'];
      if (css['text-transform']) style.textTransform = css['text-transform'];
      if (css.color) style.color = css.color;
      if (css['text-align']) style.textAlign = css['text-align'];
      if (css['line-height']) {
        const lh = parseFloat(css['line-height']);
        if (Number.isFinite(lh)) style.lineHeight = lh;
      }
      if (css['letter-spacing']) style.letterSpacing = parsePxNumber(css['letter-spacing'], 0);
      if (css.padding !== undefined) style.padding = Math.round(parsePxNumber(css.padding, 4));
      if (css['justify-content'] === 'center') style.verticalAlign = 'middle';
      else if (css['justify-content'] === 'flex-end') style.verticalAlign = 'bottom';
      else if (css['justify-content'] === 'flex-start') style.verticalAlign = 'top';

      elements.push({
        id,
        type: 'text',
        semanticRole: (style.fontSize || 13) >= 20 ? 'header' : 'body',
        x,
        y,
        w,
        h,
        zIndex,
        text: plainText,
        html: richInnerHtml,
        style,
      });
    }

    const combinedText = elements.map((e) => e.text || '').join(' ');
    const hasHindi = /[\u0900-\u097F]/.test(combinedText);
    const hasEn = /[A-Za-z]{2,}/.test(combinedText);
    const lang = hasHindi && hasEn ? 'bilingual' : hasHindi ? 'hi' : 'en';

    return {
      id: `imp-page-${pIdx + 1}`,
      pageNumber: pIdx + 1,
      language: lang,
      label:
        lang === 'hi'
          ? `Page ${pIdx + 1} · Hindi (हिन्दी)`
          : lang === 'bilingual'
          ? `Page ${pIdx + 1} · Bilingual`
          : `Page ${pIdx + 1} · English`,
      backgroundColor: sec.backgroundColor || '#FFFFFF',
      elements,
    };
  });
}

const SYNTHETIC_IDS = new Set([
  'imp-txt-accent',
  'imp-txt-heading',
  'imp-txt-divider',
  'imp-bg-heading',
  'imp-lh-divider',
]);

export function cleanLegacyPages(pages = []) {
  if (!Array.isArray(pages)) return { pages, changed: false };
  let changed = false;
  const nextPages = [];

  for (let pIdx = 0; pIdx < pages.length; pIdx++) {
    const page = pages[pIdx];
    const origEls = Array.isArray(page?.elements) ? page.elements : [];
    let pageChanged = false;
    const nextEls = [];

    for (const el of origEls) {
      if (!el) continue;
      if (SYNTHETIC_IDS.has(el.id)) {
        pageChanged = true;
        continue;
      }
      if (el.id === 'imp-txt-body' && typeof el.html === 'string' && /<section\b[^>]*\bdoc-page\b/i.test(el.html)) {
        const parsedSections = parseExportedDocHtmlPages(el.html);
        if (parsedSections && parsedSections.length > 0) {
          pageChanged = true;
          nextEls.push(...parsedSections[0].elements);
          continue;
        }
      }
      nextEls.push(el);
    }

    if (pageChanged) changed = true;
    nextPages.push(pageChanged ? { ...page, elements: nextEls } : page);
  }

  return { pages: nextPages, changed };
}
