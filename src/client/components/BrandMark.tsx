import { Heart } from 'lucide-react';
import { MARKER_STYLES, MarkerStyle } from '../../shared/types';

interface CrestProps {
  size?: number;
}

/**
 * Custom hexagonal board-game emblem honoring Village Meeple Board Game Cafe:
 * Gold-rimmed hexagon, royal purple interior, white central meeple + two pawns.
 */
export function VillageMeepleCrest({ size = 56 }: CrestProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Village Meeple Board Game Cafe Emblem"
      style={{ flexShrink: 0, display: 'block' }}
    >
      {/* Outer Gold Hexagon */}
      <polygon
        points="60,4 111,32 111,88 60,116 9,88 9,32"
        fill="#D4AA2A"
      />
      {/* Crisp White Inner Ring */}
      <polygon
        points="60,10 105,35 105,85 60,110 15,85 15,35"
        fill="#FFFFFF"
      />
      {/* Deep Royal Purple Core */}
      <polygon
        points="60,14 101,37 101,83 60,106 19,83 19,37"
        fill="#380D68"
      />
      {/* Left Pawn */}
      <circle cx="34" cy="54" r="5.2" fill="#FFFFFF" />
      <path
        d="M27.5 76 C28 66 30.5 61 34 61 C37.5 61 40 66 40.5 76 Z"
        fill="#FFFFFF"
      />
      {/* Right Pawn */}
      <circle cx="86" cy="54" r="5.2" fill="#FFFFFF" />
      <path
        d="M79.5 76 C80 66 82.5 61 86 61 C89.5 61 92 66 92.5 76 Z"
        fill="#FFFFFF"
      />
      {/* Center Classic Wooden Meeple */}
      <path
        d="M60 28
           C64.8 28 68.5 31.6 68.5 36.2
           C68.5 38.4 67.6 40.4 66.2 41.9
           L78.5 47.2
           C81.2 48.4 81.8 52 79.4 54.1
           L72.6 58.6
           L77.5 76.5
           L65.4 76.5
           L60 66.2
           L54.6 76.5
           L42.5 76.5
           L47.4 58.6
           L40.6 54.1
           C38.2 52 38.8 48.4 41.5 47.2
           L53.8 41.9
           C52.4 40.4 51.5 38.4 51.5 36.2
           C51.5 31.6 55.2 28 60 28 Z"
        fill="#FFFFFF"
      />
      {/* Subtle Gold Banner Bar */}
      <rect x="26" y="81.5" width="68" height="4" rx="2" fill="#D4AA2A" />
    </svg>
  );
}

interface MarkerGlyphProps {
  style: MarkerStyle;
  size?: number;
}

/**
 * Renders a tactile tabletop wooden meeple SVG or classic Italian bean token.
 */
export function MarkerGlyph({ style, size = 22 }: MarkerGlyphProps) {
  const info = MARKER_STYLES[style];

  if (style === 'bean') {
    return (
      <span
        style={{
          fontSize: Math.round(size * 0.92),
          lineHeight: 1,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
        aria-hidden="true"
      >
        {info.emoji}
      </span>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      style={{ display: 'block', filter: 'drop-shadow(0 1px 1.5px rgba(24,10,42,0.35))' }}
    >
      <path
        d="M20 4.5
           C23.2 4.5 25.6 6.9 25.6 10
           C25.6 11.4 25 12.7 24.1 13.7
           L33.4 17.6
           C35.2 18.4 35.6 20.9 33.9 22.3
           L29 25.5
           L32.4 36.2
           L23.9 36.2
           L20 29.4
           L16.1 36.2
           L7.6 36.2
           L11 25.5
           L6.1 22.3
           C4.4 20.9 4.8 18.4 6.6 17.6
           L15.9 13.7
           C15 12.7 14.4 11.4 14.4 10
           C14.4 6.9 16.8 4.5 20 4.5 Z"
        fill={info.color}
        stroke="#FFFFFF"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface FundraiserBannerProps {
  compact?: boolean;
}

export function FundraiserBanner({ compact = false }: FundraiserBannerProps) {
  if (compact) {
    return (
      <div className="fundraiser-pill-compact">
        <Heart size={12} fill="currentColor" />
        <span>
          <strong>Village Meeple</strong> · Benefiting Boys &amp; Girls Clubs of
          Springfield, MO
        </span>
      </div>
    );
  }

  return (
    <div className="fundraiser-banner">
      <div className="fundraiser-icon-badge" aria-hidden="true">
        <Heart size={18} fill="#FFFFFF" color="#FFFFFF" />
      </div>
      <div style={{ minWidth: 0, textAlign: 'left' }}>
        <div className="fundraiser-eyebrow">
          Community Fundraiser Night · Springfield, MO
        </div>
        <div className="fundraiser-title">
          Benefiting Boys &amp; Girls Clubs of Springfield
        </div>
      </div>
    </div>
  );
}
