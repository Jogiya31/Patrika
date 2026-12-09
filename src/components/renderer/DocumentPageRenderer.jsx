import React from 'react';
import { resolveAssetUrl } from '../../api/client';
import {
  resolveBorderCssProperties,
  resolveBorderGradientOverlayStyle,
  resolveEffectsCss,
  resolveFillCss,
  resolvePageBackgroundCss,
  resolveTextGradientStyle,
} from '../../shared/styleHelpers';
import { BrandVector, StatCardIcon } from './BrandVectors';
import { ShapeVisual } from './ShapeVisual';

export function getPageDimensions(pageConfiguration) {
  const size = pageConfiguration?.size || 'A4';
  const orientation = pageConfiguration?.orientation || 'portrait';
  const base =
    size === 'Letter'
      ? { w: 816, h: 1056 }
      : size === 'Legal'
      ? { w: 816, h: 1344 }
      : { w: 794, h: 1123 };

  return orientation === 'landscape' ? { w: base.h, h: base.w } : base;
}

export function sanitizeRichHtml(html) {
  if (!html) return '';
  return String(html)
    .replace(/<(script|iframe|object|embed|style|link|meta)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|iframe|object|embed|style|link|meta)[^>]*\/?>/gi, '')
    .replace(/<\/?[a-z][\w.-]*:[a-z][\w.-]*(?:\s[^>]*)?>/gi, '')
    .replace(/\s[a-z][\w.-]*:[a-z][\w.-]*\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*("|\')\s*(javascript|vbscript):[^"']*\2/gi, '$1="#"');
}

export function resolveElementRichHtml(element) {
  if (element?.html !== undefined && element?.html !== null && String(element.html) !== '') {
    return sanitizeRichHtml(element.html);
  }
  const plain = String(element?.text || '');
  if (!plain) return '';
  return plain
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br/>');
}

export function StaticElementVisual({ element }) {
  const s = element.style || {};
  const effects = resolveEffectsCss(s);
  const opacity = s.opacity ?? 1;
  const blendMode = s.mixBlendMode && s.mixBlendMode !== 'normal' ? s.mixBlendMode : undefined;

  if (element.type === 'shape' || element.type === 'divider') {
    return <ShapeVisual element={element} />;
  }

  if (element.type === 'image' || element.type === 'logo-card') {
    const src = element.src || '';
    const isVector = src.startsWith('svg:');
    const isLogoCard = element.type === 'logo-card';
    const fill = resolveFillCss(s, isLogoCard ? '#FFFFFF' : 'transparent');
    const bProps = resolveBorderCssProperties(
      s,
      isLogoCard ? '#9E82C4' : '#CBD5E1',
      s.borderWidth ?? (isLogoCard ? 1.5 : 0)
    );
    const bw = bProps.width;
    const pad = s.padding ?? (isLogoCard ? 8 : 0);
    const cardRadius = s.borderRadius || (isLogoCard ? '10px' : '0px');
    const cardBorderOverlay = resolveBorderGradientOverlayStyle(s, cardRadius, bw);
    const cardStyle = {
      background: fill.isNone ? 'transparent' : fill.backgroundCss,
      border: bw > 0 && !cardBorderOverlay ? `${bw}px ${bProps.borderStyle} ${bProps.color}` : undefined,
      outline: bProps.outlineCss,
      outlineOffset: bProps.outlineWidth > 0 ? `${bProps.outlineOffset}px` : undefined,
      borderRadius: cardRadius,
      padding: pad > 0 ? `${pad}px` : undefined,
      boxShadow:
        effects.boxShadow || (isLogoCard ? '0 2px 8px rgba(102, 69, 149, 0.08)' : undefined),
    };

    return (
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          opacity,
          filter: effects.layerBlurFilter,
          mixBlendMode: blendMode,
          boxSizing: 'border-box',
          ...cardStyle,
        }}
      >
        {isVector ? (
          <BrandVector kind={src} />
        ) : src ? (
          <img
            src={resolveAssetUrl(src)}
            alt={element.alt || 'Document asset'}
            referrerPolicy="no-referrer"
            style={{ width: '100%', height: '100%', objectFit: s.objectFit || 'contain' }}
          />
        ) : (
          <div className="text-xs text-slate-400">No Image</div>
        )}
        {cardBorderOverlay && <div style={cardBorderOverlay} />}
      </div>
    );
  }

  if (element.type === 'stat-cards') {
    const cards = element.cards || [];
    const hasCustomFill = Boolean(
      s.fillType || s.backgroundColor || s.backgroundGradient || s.gradientConfig?.stops?.length
    );
    const ribbonFill = resolveFillCss(s, '#8B5BB0');
    const ribbonBg = !hasCustomFill
      ? 'linear-gradient(90deg, #8B5BB0 0%, #D96497 55%, #8D5DB2 100%)'
      : ribbonFill.isNone
      ? 'transparent'
      : ribbonFill.backgroundCss;
    const ribbonRadius =
      s.borderRadius !== undefined && s.borderRadius !== '' ? s.borderRadius : '34px';
    const ribbonBorderProps = resolveBorderCssProperties(s, '#9E82C4', s.borderWidth);
    const ribbonBorderOverlay = resolveBorderGradientOverlayStyle(s, ribbonRadius, ribbonBorderProps.width);
    const ribbonBorder =
      ribbonBorderProps.width && !ribbonBorderOverlay
        ? `${ribbonBorderProps.width}px ${ribbonBorderProps.borderStyle} ${ribbonBorderProps.color}`
        : undefined;

    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          opacity,
          filter: effects.layerBlurFilter,
          mixBlendMode: blendMode,
        }}
      >
        {/* Undulating ribbon backdrop matching DAID newsletter */}
        <div
          style={{
            position: 'absolute',
            inset: '14px 4px',
            borderRadius: ribbonRadius,
            background: ribbonBg,
            border: ribbonBorder,
            boxSizing: 'border-box',
            opacity: 0.92,
            boxShadow: effects.boxShadow,
          }}
        >
          {ribbonBorderOverlay && <div style={ribbonBorderOverlay} />}
        </div>
        <div
          style={{
            position: 'relative',
            zIndex: 2,
            width: '100%',
            display: 'grid',
            gridTemplateColumns: `repeat(${Math.max(1, cards.length)}, minmax(0, 1fr))`,
            gap: '12px',
            padding: '0 14px',
          }}
        >
          {cards.map((card, idx) => (
            <div
              key={card.id || idx}
              style={{
                background: '#FFFFFF',
                border: '1.5px solid #B597D6',
                borderRadius: '22px',
                padding: '12px 6px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                boxShadow: '0 4px 10px rgba(79, 46, 122, 0.14)',
                minHeight: '108px',
              }}
            >
              <div style={{ marginBottom: '6px' }}>
                <StatCardIcon iconKey={card.iconKey} color={card.iconColor || '#6E479E'} />
              </div>
              <div
                style={{
                  fontFamily: s.fontFamily || "'Noto Sans Devanagari', sans-serif",
                  fontSize: `${s.fontSize || 12}px`,
                  fontWeight: 600,
                  color: s.color || '#1F2430',
                  lineHeight: 1.25,
                }}
              >
                {card.label}
              </div>
              <div
                style={{
                  fontFamily: "'Plus Jakarta Sans', sans-serif",
                  fontSize: '20px',
                  fontWeight: 700,
                  color: '#111827',
                  marginTop: '2px',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {card.value}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (element.type === 'table') {
    const rows = element.rows || [];
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          overflow: 'hidden',
          background: '#FFFFFF',
          opacity,
          borderRadius: s.borderRadius || '0px',
          boxShadow: effects.boxShadow,
          filter: effects.layerBlurFilter,
          mixBlendMode: blendMode,
        }}
      >
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            fontFamily: s.fontFamily || "'DM Sans', 'Noto Sans Devanagari', sans-serif",
            fontSize: `${s.fontSize || 12}px`,
            color: s.color || '#1E293B',
          }}
        >
          <tbody>
            {rows.map((row, rIdx) => (
              <tr key={rIdx} style={{ background: rIdx === 0 ? '#F8FAFC' : '#FFFFFF' }}>
                {row.map((cell, cIdx) => {
                  const Tag = rIdx === 0 ? 'th' : 'td';
                  return (
                    <Tag
                      key={cIdx}
                      style={{
                        border: `1px solid ${s.borderColor || '#CBD5E1'}`,
                        padding: '6px 8px',
                        textAlign: 'left',
                        fontWeight: rIdx === 0 ? 700 : 400,
                      }}
                    >
                      {cell}
                    </Tag>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  // Text / Header / Footer
  const safeHtml = resolveElementRichHtml(element);
  const textFill = resolveFillCss(s, 'transparent');
  const textGradStyle = resolveTextGradientStyle(s);
  const textBorderRadius = s.borderRadius || '0px';
  const textBorderProps = resolveBorderCssProperties(s, '#CBD5E1', s.borderWidth);
  const textBorderOverlay = resolveBorderGradientOverlayStyle(s, textBorderRadius, textBorderProps.width);
  const justifyContent =
    s.verticalAlign === 'middle'
      ? 'center'
      : s.verticalAlign === 'bottom'
      ? 'flex-end'
      : 'flex-start';

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        fontFamily: s.fontFamily || "'DM Sans', 'Noto Sans Devanagari', sans-serif",
        fontSize: `${s.fontSize || 13}px`,
        fontWeight: s.fontWeight || '400',
        fontStyle: s.fontStyle || 'normal',
        textDecoration: s.textDecoration || 'none',
        textTransform: s.textTransform || 'none',
        color: s.color || '#1E293B',
        background: textFill.isNone ? 'transparent' : textFill.backgroundCss,
        textAlign: s.textAlign || 'left',
        lineHeight: s.lineHeight ?? 1.5,
        letterSpacing: s.letterSpacing ? `${s.letterSpacing}px` : undefined,
        padding: `${s.padding ?? 4}px`,
        borderRadius: textBorderRadius,
        border:
          textBorderProps.width && !textBorderOverlay
            ? `${textBorderProps.width}px ${textBorderProps.borderStyle} ${textBorderProps.color}`
            : undefined,
        outline: textBorderProps.outlineCss,
        outlineOffset: textBorderProps.outlineWidth > 0 ? `${textBorderProps.outlineOffset}px` : undefined,
        boxShadow: effects.boxShadow,
        filter: effects.layerBlurFilter,
        mixBlendMode: blendMode,
        opacity,
        boxSizing: 'border-box',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        justifyContent,
      }}
    >
      <div
        className="doc-editable-rich"
        style={{ width: '100%', ...(textGradStyle || {}) }}
        dangerouslySetInnerHTML={{ __html: safeHtml }}
      />
      {textBorderOverlay && <div style={textBorderOverlay} />}
    </div>
  );
}

export function DocumentPageRenderer({
  page,
  pageConfiguration,
  scale = 1,
  className = '',
  showPageNumberOverlay = false,
  pageRef,
}) {
  const dims = getPageDimensions(pageConfiguration);
  const sortedElements = [...(page?.elements || [])]
    .filter((el) => !el.hidden)
    .sort((a, b) => (a.zIndex || 1) - (b.zIndex || 1));

  return (
    <div
      style={{
        width: `${dims.w * scale}px`,
        height: `${dims.h * scale}px`,
        position: 'relative',
        overflow: 'hidden',
      }}
      className={className}
    >
      <div
        ref={pageRef}
        style={{
          width: `${dims.w}px`,
          height: `${dims.h}px`,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          background: resolvePageBackgroundCss(page),
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {sortedElements.map((el) => {
          const rot = el.style?.rotation ? `rotate(${el.style.rotation}deg)` : undefined;
          return (
            <div
              key={el.id}
              style={{
                position: 'absolute',
                left: `${el.x}px`,
                top: `${el.y}px`,
                width: `${el.w}px`,
                height: `${el.h}px`,
                zIndex: el.zIndex || 1,
                transform: rot,
                boxSizing: 'border-box',
              }}
            >
              <StaticElementVisual element={el} />
            </div>
          );
        })}

        {showPageNumberOverlay && pageConfiguration?.showPageNumbers && (
          <div
            style={{
              position: 'absolute',
              bottom: '10px',
              right: '24px',
              fontSize: '11px',
              color: '#64748B',
              zIndex: 50,
            }}
          >
            Page {page.pageNumber}
          </div>
        )}
      </div>
    </div>
  );
}
