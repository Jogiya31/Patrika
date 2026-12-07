import React from 'react';

export function BrandVector({ kind, className = '', style = {} }) {
  switch (kind) {
    case 'svg:nic-logo':
      return (
        <svg viewBox="0 0 210 56" className={className} style={{ width: '100%', height: '100%', ...style }}>
          {/* Stylized NIC bars */}
          <g fill="#FFFFFF">
            <rect x="4" y="10" width="9" height="36" rx="2" />
            <path d="M16 10 L36 36 L36 10 L44 10 L44 46 L34 46 L14 20 L14 46 L4 46" opacity="0.92" />
            <rect x="49" y="10" width="9" height="36" rx="2" />
            <path d="M64 18 C64 12, 70 9, 80 9 C89 9, 95 12, 96 18 L86 20 C85 16, 82 15, 79 15 C74 15, 73 19, 73 28 C73 37, 74 41, 79 41 C83 41, 86 39, 87 35 L97 37 C95 43, 89 47, 80 47 C69 47, 64 41, 64 28 Z" />
          </g>
          <line x1="104" y1="8" x2="104" y2="48" stroke="rgba(255,255,255,0.55)" strokeWidth="1.5" />
          <text x="112" y="17" fill="#FFFFFF" fontSize="9.5" fontWeight="700" fontFamily="'Noto Sans Devanagari', sans-serif">
            एन आई सी
          </text>
          <text x="112" y="29" fill="#FFFFFF" fontSize="10.5" fontWeight="700" fontFamily="'Plus Jakarta Sans', sans-serif">
            National
          </text>
          <text x="112" y="39" fill="#FFFFFF" fontSize="10.5" fontWeight="700" fontFamily="'Plus Jakarta Sans', sans-serif">
            Informatics
          </text>
          <text x="112" y="49" fill="#FFFFFF" fontSize="10.5" fontWeight="700" fontFamily="'Plus Jakarta Sans', sans-serif">
            Centre
          </text>
        </svg>
      );

    case 'svg:nic-logo-dark':
      return (
        <svg viewBox="0 0 210 56" className={className} style={{ width: '100%', height: '100%', ...style }}>
          <g fill="#1E3A8A">
            <rect x="4" y="10" width="9" height="36" rx="2" />
            <path d="M16 10 L36 36 L36 10 L44 10 L44 46 L34 46 L14 20 L14 46 L4 46" opacity="0.9" />
            <rect x="49" y="10" width="9" height="36" rx="2" />
            <path d="M64 18 C64 12, 70 9, 80 9 C89 9, 95 12, 96 18 L86 20 C85 16, 82 15, 79 15 C74 15, 73 19, 73 28 C73 37, 74 41, 79 41 C83 41, 86 39, 87 35 L97 37 C95 43, 89 47, 80 47 C69 47, 64 41, 64 28 Z" />
          </g>
          <line x1="104" y1="8" x2="104" y2="48" stroke="#CBD5E1" strokeWidth="1.5" />
          <text x="112" y="18" fill="#1E3A8A" fontSize="9.5" fontWeight="700" fontFamily="'Noto Sans Devanagari', sans-serif">
            एन आई सी
          </text>
          <text x="112" y="30" fill="#0F172A" fontSize="10.5" fontWeight="700" fontFamily="'Plus Jakarta Sans', sans-serif">
            National
          </text>
          <text x="112" y="40" fill="#0F172A" fontSize="10.5" fontWeight="700" fontFamily="'Plus Jakarta Sans', sans-serif">
            Informatics
          </text>
          <text x="112" y="50" fill="#0F172A" fontSize="10.5" fontWeight="700" fontFamily="'Plus Jakarta Sans', sans-serif">
            Centre
          </text>
        </svg>
      );

    case 'svg:digital-india':
      return (
        <svg viewBox="0 0 186 52" className={className} style={{ width: '100%', height: '100%', ...style }}>
          <g transform="translate(4, 5)">
            <path d="M10 4 C24 4, 34 11, 34 21 C34 31, 24 38, 10 38 Z" fill="none" stroke="#F97316" strokeWidth="4" />
            <path d="M6 12 C18 12, 24 16, 24 21 C24 26, 18 30, 6 30 Z" fill="none" stroke="#22C55E" strokeWidth="3.5" />
            <circle cx="15" cy="21" r="4.5" fill="#38BDF8" />
            <rect x="6" y="4" width="4" height="34" rx="2" fill="#FFFFFF" />
          </g>
          <text x="48" y="23" fill="#FFFFFF" fontSize="14.5" fontWeight="700" fontFamily="'Plus Jakarta Sans', sans-serif">
            Digital India
          </text>
          <text x="48" y="37" fill="#E2E8F0" fontSize="9" fontWeight="600" fontFamily="'Plus Jakarta Sans', sans-serif">
            Power To Empower
          </text>
        </svg>
      );

    case 'svg:prayas-logo':
      return (
        <svg viewBox="0 0 176 70" className={className} style={{ width: '100%', height: '100%', ...style }}>
          <line x1="10" y1="20" x2="164" y2="20" stroke="#1E3A8A" strokeWidth="2.4" />
          <text
            x="88"
            y="43"
            textAnchor="middle"
            fill="#1D4E89"
            fontSize="27"
            fontWeight="700"
            fontFamily="'Plus Jakarta Sans', sans-serif"
            letterSpacing="1"
          >
            prayas
          </text>
          <text
            x="92"
            y="58"
            textAnchor="middle"
            fill="#334155"
            fontSize="8.8"
            fontWeight="600"
            fontFamily="'DM Sans', sans-serif"
          >
            Pursuing Excellence in Governance
          </text>
          <path d="M18 46 L18 59 L28 59" fill="none" stroke="#1D4E89" strokeWidth="2" />
        </svg>
      );

    case 'svg:vias-logo':
      return (
        <svg viewBox="0 0 176 74" className={className} style={{ width: '100%', height: '100%', ...style }}>
          {/* Droplet / Analytics mark */}
          <g transform="translate(16, 10)">
            <circle cx="24" cy="24" r="20" fill="#E11D48" />
            <path d="M24 4 A20 20 0 0 1 44 24 L24 24 Z" fill="#0284C7" />
            <circle cx="17" cy="27" r="4" fill="#FFFFFF" />
            <circle cx="26" cy="18" r="3.5" fill="#FFFFFF" />
            <circle cx="32" cy="27" r="3" fill="#FFFFFF" />
            <path d="M17 27 L26 18 L32 27" stroke="#FFFFFF" strokeWidth="2" fill="none" />
          </g>
          <text x="68" y="29" fill="#E11D48" fontSize="15.5" fontWeight="700" fontFamily="'Noto Sans Devanagari', sans-serif">
            व्यास
          </text>
          <text x="68" y="48" fill="#1D4E89" fontSize="19" fontWeight="800" fontFamily="'Plus Jakarta Sans', sans-serif">
            ViAS
          </text>
          <text x="88" y="64" textAnchor="middle" fill="#475569" fontSize="8.2" fontWeight="600" fontFamily="'DM Sans', sans-serif">
            Visualization &amp; Analytics Services
          </text>
        </svg>
      );

    default:
      return null;
  }
}

export function StatCardIcon({ iconKey, color }) {
  switch (iconKey) {
    case 'pie':
      return (
        <svg viewBox="0 0 36 36" width="30" height="30">
          <circle cx="18" cy="18" r="13" fill={color} opacity="0.2" />
          <path d="M18 5 A13 13 0 1 0 31 18 L18 18 Z" fill={color} />
          <path d="M20 4 A13 13 0 0 1 32 16 L20 16 Z" fill={color} opacity="0.7" />
        </svg>
      );
    case 'building':
      return (
        <svg viewBox="0 0 36 36" width="30" height="30" fill={color}>
          <path d="M18 4 L4 11 L32 11 Z" />
          <rect x="6" y="13" width="4" height="13" />
          <rect x="13" y="13" width="4" height="13" />
          <rect x="20" y="13" width="4" height="13" />
          <rect x="27" y="13" width="4" height="13" />
          <rect x="4" y="27" width="28" height="4" rx="1" />
        </svg>
      );
    case 'network':
      return (
        <svg viewBox="0 0 36 36" width="30" height="30" stroke={color} strokeWidth="2" fill="none">
          <circle cx="18" cy="18" r="4.5" fill={color} />
          <circle cx="18" cy="6" r="2.5" fill={color} />
          <circle cx="18" cy="30" r="2.5" fill={color} />
          <circle cx="7" cy="12" r="2.5" fill={color} />
          <circle cx="29" cy="12" r="2.5" fill={color} />
          <circle cx="7" cy="24" r="2.5" fill={color} />
          <circle cx="29" cy="24" r="2.5" fill={color} />
          <line x1="18" y1="8.5" x2="18" y2="13.5" />
          <line x1="18" y1="22.5" x2="18" y2="27.5" />
          <line x1="9.2" y1="13.2" x2="14" y2="16" />
          <line x1="26.8" y1="13.2" x2="22" y2="16" />
          <line x1="9.2" y1="22.8" x2="14" y2="20" />
          <line x1="26.8" y1="22.8" x2="22" y2="20" />
        </svg>
      );
    case 'kpi':
    default:
      return (
        <svg viewBox="0 0 36 36" width="30" height="30">
          <circle cx="16" cy="16" r="11" fill={color} />
          <text x="16" y="19" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="700">
            KPI
          </text>
          <circle cx="27" cy="25" r="6" fill="#FFFFFF" stroke={color} strokeWidth="2" />
          <circle cx="27" cy="25" r="2.5" fill={color} />
        </svg>
      );
  }
}
