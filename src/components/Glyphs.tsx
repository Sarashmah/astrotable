import React from 'react';
import { AspectTypeId, BodyId, ElementType } from '../engine/types';

interface GlyphProps {
  size?: number;
  className?: string;
  color?: string;
  strokeWidth?: number;
}

export const ELEMENT_COLOR_VAR: Record<ElementType, string> = {
  fire: 'var(--el-fire)',
  earth: 'var(--el-earth)',
  air: 'var(--el-air)',
  water: 'var(--el-water)',
};

/**
 * Custom crisp SVG glyphs for Planets, Points, and Angles.
 * Avoids OS Emoji substitution and renders with hairline Swiss Observatory precision.
 */
export const BodyGlyph: React.FC<{ id: BodyId } & GlyphProps> = ({
  id,
  size = 15,
  className = '',
  color = 'currentColor',
  strokeWidth = 1.65,
}) => {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: `inline-block shrink-0 ${className}`,
  };

  switch (id) {
    case 'Sun':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
          <circle cx="12" cy="12" r="1.4" fill={color} stroke="none" />
        </svg>
      );
    case 'Moon':
      return (
        <svg {...common}>
          <path d="M16.5 4.8A8 8 0 1 0 16.5 19.2A6.2 6.2 0 1 1 16.5 4.8Z" />
        </svg>
      );
    case 'Mercury':
      return (
        <svg {...common}>
          <circle cx="12" cy="11" r="4.2" />
          <path d="M8.5 4.2A4 4 0 0 0 15.5 4.2" />
          <path d="M12 15.2V21M9 18.2H15" />
        </svg>
      );
    case 'Venus':
      return (
        <svg {...common}>
          <circle cx="12" cy="9" r="5" />
          <path d="M12 14V21M8.8 17.8H15.2" />
        </svg>
      );
    case 'Earth':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
          <path d="M4 12H20M12 4V20" />
        </svg>
      );
    case 'Mars':
      return (
        <svg {...common}>
          <circle cx="10" cy="14" r="5.5" />
          <path d="M14 10L19.5 4.5M14.5 4.5H19.5V9.5" />
        </svg>
      );
    case 'Jupiter':
      return (
        <svg {...common}>
          <path d="M7.5 6.5C9.5 4.5 12.8 5.2 12.8 8C12.8 10.6 9.6 13.5 6.5 15H17.5" />
          <path d="M14.5 5.5V20" />
        </svg>
      );
    case 'Saturn':
      return (
        <svg {...common}>
          <path d="M7.5 4V16.5M5 7H11" />
          <path d="M7.5 11.5C9.5 9.2 14.5 9.2 14.5 13C14.5 16.5 11 18.5 15.5 19.8C16.8 20.1 17.8 19.6 18.5 18.8" />
        </svg>
      );
    case 'Uranus':
      return (
        <svg {...common}>
          <circle cx="12" cy="17.2" r="3.2" />
          <path d="M12 14V4M6.5 5.5V12.5M17.5 5.5V12.5M6.5 9H17.5" />
        </svg>
      );
    case 'Neptune':
      return (
        <svg {...common}>
          <path d="M12 4.5V20.5M8.5 17H15.5" />
          <path d="M6.5 6C6.5 11 8.8 13 12 13C15.2 13 17.5 11 17.5 6" />
          <path d="M5 7.5L6.5 5.5L8 7.5M10.5 6.5L12 4.5L13.5 6.5M16 7.5L17.5 5.5L19 7.5" />
        </svg>
      );
    case 'Pluto':
      return (
        <svg {...common}>
          <circle cx="12" cy="7.5" r="2.6" />
          <path d="M6.5 9.5C6.5 13 9 15 12 15C15 15 17.5 13 17.5 9.5" />
          <path d="M12 15V21M8.8 18.2H15.2" />
        </svg>
      );
    case 'Chiron':
      return (
        <svg {...common}>
          <circle cx="11" cy="17" r="3.8" />
          <path d="M11 13.2V4.5M11 9L16.5 4.8M11 9L16.5 12.5" />
        </svg>
      );
    case 'Ceres':
      return (
        <svg {...common}>
          <path d="M9 5.5A5 5 0 1 1 12 14.5" />
          <path d="M12 14.5V21M8.8 17.8H15.2" />
        </svg>
      );
    case 'Pallas':
      return (
        <svg {...common}>
          <polygon points="12,3.8 17,9.2 12,14.6 7,9.2" />
          <path d="M12 14.6V21M8.8 18H15.2" />
        </svg>
      );
    case 'Juno':
      return (
        <svg {...common}>
          <path d="M12 4V21M8.8 17.8H15.2M7.5 8.5H16.5M8.5 5.2L15.5 11.8M15.5 5.2L8.5 11.8" />
        </svg>
      );
    case 'Vesta':
      return (
        <svg {...common}>
          <path d="M6 12L12 19L18 12M6 12H10M14 12H18" />
          <path d="M12 13.5C10.3 11.4 10.6 8.5 12 5.5C13.4 8.5 13.7 11.4 12 13.5Z" />
        </svg>
      );
    case 'TrueNode':
    case 'MeanNode':
      return (
        <svg {...common}>
          <circle cx="6.5" cy="17" r="2.4" />
          <circle cx="17.5" cy="17" r="2.4" />
          <path d="M8 15C5.5 11 7.2 5.5 12 5.5C16.8 5.5 18.5 11 16 15" />
        </svg>
      );
    case 'SouthNode':
      return (
        <svg {...common}>
          <circle cx="6.5" cy="7" r="2.4" />
          <circle cx="17.5" cy="7" r="2.4" />
          <path d="M8 9C5.5 13 7.2 18.5 12 18.5C16.8 18.5 18.5 13 16 9" />
        </svg>
      );
    case 'MeanLilith':
      return (
        <svg {...common}>
          <path d="M15 4.5A5.2 5.2 0 1 0 15 13.8A4.2 4.2 0 1 1 15 4.5Z" fill={color} />
          <path d="M12 14V21M8.8 17.8H15.2" />
        </svg>
      );
    case 'PartOfFortune':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="7.5" />
          <path d="M6.7 6.7L17.3 17.3M17.3 6.7L6.7 17.3" />
        </svg>
      );
    case 'PartOfSpirit':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="7.5" />
          <path d="M12 4.5V19.5M4.5 12H19.5" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <text
            x="12"
            y="16"
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="700"
            fill={color}
            stroke="none"
            fontFamily="JetBrains Mono, monospace"
          >
            {id.slice(0, 3).toUpperCase()}
          </text>
        </svg>
      );
  }
};

/** Crisp geometric SVG glyphs for the 12 Zodiac Signs (0=Aries..11=Pisces) */
export const SignGlyph: React.FC<{ signIndex: number } & GlyphProps> = ({
  signIndex,
  size = 14,
  className = '',
  color = 'currentColor',
  strokeWidth = 1.65,
}) => {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: `inline-block shrink-0 ${className}`,
  };

  switch (signIndex % 12) {
    case 0: // Aries
      return (
        <svg {...common}>
          <path d="M12 19.5V9.5C12 6.2 9.5 4.5 7.2 4.5C5 4.5 4 6.2 4.8 8" />
          <path d="M12 9.5C12 6.2 14.5 4.5 16.8 4.5C19 4.5 20 6.2 19.2 8" />
        </svg>
      );
    case 1: // Taurus
      return (
        <svg {...common}>
          <circle cx="12" cy="14.5" r="5" />
          <path d="M6.5 5C6.5 8 8.8 9.5 12 9.5C15.2 9.5 17.5 8 17.5 5" />
        </svg>
      );
    case 2: // Gemini
      return (
        <svg {...common}>
          <path d="M5.5 5.5C9.5 7.2 14.5 7.2 18.5 5.5" />
          <path d="M5.5 18.5C9.5 16.8 14.5 16.8 18.5 18.5" />
          <path d="M9 6.6V17.4M15 6.6V17.4" />
        </svg>
      );
    case 3: // Cancer
      return (
        <svg {...common}>
          <circle cx="7.5" cy="9.5" r="2.6" />
          <path d="M7.5 6.9C11.5 6.2 16 7.4 18.8 10.5" />
          <circle cx="16.5" cy="14.5" r="2.6" />
          <path d="M16.5 17.1C12.5 17.8 8 16.6 5.2 13.5" />
        </svg>
      );
    case 4: // Leo
      return (
        <svg {...common}>
          <circle cx="7.5" cy="15.5" r="2.8" />
          <path d="M9.8 13.8C9.8 9.5 10.5 5.5 14 5.5C17 5.5 17.8 8.5 16.2 11.8C14.8 14.6 15.2 17.5 17.2 18.2C18.5 18.6 19.4 17.8 19.8 16.8" />
        </svg>
      );
    case 5: // Virgo
      return (
        <svg {...common}>
          <path d="M5 6.5V16.5M5 9.5C5 6.5 9 6.5 9 9.5V16.5M9 9.5C9 6.5 13 6.5 13 9.5V17.5C13 19.5 15 20 17 18.5" />
          <path d="M13 10.5C15.5 8.5 18.8 9.5 18.2 12.5C17.6 15.2 14.2 17.5 11.2 19.5" />
        </svg>
      );
    case 6: // Libra
      return (
        <svg {...common}>
          <path d="M4.5 17.5H19.5" />
          <path d="M4.5 13.5H8.5A3.6 3.6 0 1 1 15.5 13.5H19.5" />
        </svg>
      );
    case 7: // Scorpio
      return (
        <svg {...common}>
          <path d="M4.5 6.5V16.5M4.5 9.5C4.5 6.5 8.5 6.5 8.5 9.5V16.5M8.5 9.5C8.5 6.5 12.5 6.5 12.5 9.5V16.5C12.5 18.5 14.5 19.2 16.5 18L19.5 15.5" />
          <path d="M16.5 15.2H19.6V18.3" />
        </svg>
      );
    case 8: // Sagittarius
      return (
        <svg {...common}>
          <path d="M5.5 18.5L18.5 5.5" />
          <path d="M11.5 5.5H18.5V12.5" />
          <path d="M7.5 11.5L12.5 16.5" />
        </svg>
      );
    case 9: // Capricorn
      return (
        <svg {...common}>
          <path d="M4.5 7.5L8.5 17.5L12.5 8.5C13.5 6.5 16.5 6.8 16.5 9.5C16.5 12 13.5 13.5 14.5 16.5C15.2 18.6 18.2 19 19.2 17C20.2 15 18.2 12.8 16 14.5" />
        </svg>
      );
    case 10: // Aquarius
      return (
        <svg {...common}>
          <path d="M4 9.5L7.2 6.5L10.4 9.5L13.6 6.5L16.8 9.5L20 6.5" />
          <path d="M4 16.5L7.2 13.5L10.4 16.5L13.6 13.5L16.8 16.5L20 13.5" />
        </svg>
      );
    default: // Pisces
      return (
        <svg {...common}>
          <path d="M6.5 5C9.5 8.5 9.5 15.5 6.5 19" />
          <path d="M17.5 5C14.5 8.5 14.5 15.5 17.5 19" />
          <path d="M4.5 12H19.5" />
        </svg>
      );
  }
};

export const AspectGlyph: React.FC<{ type: AspectTypeId } & GlyphProps> = ({
  type,
  size = 13,
  className = '',
  color = 'currentColor',
  strokeWidth = 1.7,
}) => {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: `inline-block shrink-0 ${className}`,
  };

  switch (type) {
    case 'conjunction':
      return (
        <svg {...common}>
          <circle cx="9.5" cy="14.5" r="4.5" />
          <path d="M12.8 11.2L19 5" />
        </svg>
      );
    case 'opposition':
      return (
        <svg {...common}>
          <circle cx="7" cy="17" r="3.2" />
          <circle cx="17" cy="7" r="3.2" />
          <path d="M9.4 14.6L14.6 9.4" />
        </svg>
      );
    case 'trine':
      return (
        <svg {...common}>
          <polygon points="12,4.5 19.5,18.5 4.5,18.5" />
        </svg>
      );
    case 'square':
      return (
        <svg {...common}>
          <rect x="5.5" y="5.5" width="13" height="13" />
        </svg>
      );
    case 'sextile':
      return (
        <svg {...common}>
          <path d="M12 4V20M5.1 8L18.9 16M18.9 8L5.1 16" />
        </svg>
      );
    case 'quincunx':
      return (
        <svg {...common}>
          <path d="M5 10H19M12 10L6.5 17.5M12 10L17.5 17.5" />
        </svg>
      );
    case 'semisextile':
      return (
        <svg {...common}>
          <path d="M5 14H19M12 14L6.5 6.5M12 14L17.5 6.5" />
        </svg>
      );
    case 'semisquare':
      return (
        <svg {...common}>
          <path d="M17.5 6.5L6.5 17.5H18.5" />
        </svg>
      );
    case 'sesquisquare':
      return (
        <svg {...common}>
          <rect x="6" y="10.5" width="8.5" height="8.5" />
          <path d="M6 10.5L13 4.5H19" />
        </svg>
      );
    case 'parallel':
      return (
        <svg {...common}>
          <path d="M9 4.5V19.5M15 4.5V19.5" />
        </svg>
      );
    case 'contraparallel':
      return (
        <svg {...common}>
          <path d="M9 4.5V19.5M15 4.5V19.5M5 17.5L19 6.5" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <text
            x="12"
            y="16"
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fill={color}
            stroke="none"
            fontFamily="JetBrains Mono, monospace"
          >
            {type === 'quintile' ? 'Q' : 'bQ'}
          </text>
        </svg>
      );
  }
};
