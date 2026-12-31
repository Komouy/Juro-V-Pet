import React from "react";

export interface JuroIconProps {
  size?: number;
  strokeWidth?: number;
  className?: string;
}

const INK = "#18181B";

/**
 * Hand-shaded cozy RPG orange slice icon (Makan).
 */
export const RpgFoodIcon: React.FC<JuroIconProps> = ({ size = 28, className = "" }) => (
  <svg viewBox="0 0 36 36" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <defs>
      <linearGradient id="juro-food-rind" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FB923C" />
        <stop offset="100%" stopColor="#C2410C" />
      </linearGradient>
      <radialGradient id="juro-food-pulp" cx="50%" cy="38%" r="60%">
        <stop offset="0%" stopColor="#FDE047" />
        <stop offset="65%" stopColor="#F97316" />
        <stop offset="100%" stopColor="#EA580C" />
      </radialGradient>
      <linearGradient id="juro-food-leaf" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#86EFAC" />
        <stop offset="100%" stopColor="#16A34A" />
      </linearGradient>
    </defs>
    <ellipse cx="18" cy="30" rx="10" ry="2.2" fill={INK} opacity="0.2" />
    {/* Outer citrus rind */}
    <path
      d="M5 18 C5 27.5 11 31 18 31 C25 31 31 27.5 31 18 Z"
      fill="url(#juro-food-rind)"
      stroke={INK}
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    {/* Pith cream rim */}
    <path d="M7.5 18 C7.5 25.5 12 28.5 18 28.5 C24 28.5 28.5 25.5 28.5 18 Z" fill="#FEF3C7" />
    {/* Pulp wedges */}
    <path d="M9.2 18.8 C9.2 24.2 13 26.8 18 26.8 C23 26.8 26.8 24.2 26.8 18.8 Z" fill="url(#juro-food-pulp)" />
    <path d="M18 18.5 L18 26.8 M18 18.5 L12.2 24.6 M18 18.5 L23.8 24.6" stroke="#FEF3C7" strokeWidth="1.3" strokeLinecap="round" />
    {/* Top glossy highlight */}
    <ellipse cx="13.5" cy="21" rx="2.2" ry="0.9" fill="#FFFFFF" opacity="0.55" />
    {/* Fresh leaf */}
    <path
      d="M21 15.5 C22 10 27 8.5 30 10 C28.5 14 25 16.5 21 15.5 Z"
      fill="url(#juro-food-leaf)"
      stroke={INK}
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path d="M22.2 14.8 C24.5 13 26.5 11.8 28.2 11" stroke="#14532D" strokeWidth="1" strokeLinecap="round" />
  </svg>
);

/**
 * Hand-shaded cozy RPG stitched leather bounce ball (Main).
 */
export const RpgToyIcon: React.FC<JuroIconProps> = ({ size = 28, className = "" }) => (
  <svg viewBox="0 0 36 36" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <defs>
      <radialGradient id="juro-toy-body" cx="34%" cy="30%" r="68%">
        <stop offset="0%" stopColor="#FDA4AF" />
        <stop offset="45%" stopColor="#F43F5E" />
        <stop offset="100%" stopColor="#9F1239" />
      </radialGradient>
    </defs>
    <ellipse cx="18" cy="30.5" rx="9" ry="2.2" fill={INK} opacity="0.22" />
    <circle cx="18" cy="17.5" r="12" fill="url(#juro-toy-body)" stroke={INK} strokeWidth="1.8" />
    {/* Cream leather curved stripe */}
    <path
      d="M8.8 11.5 C15 14.5 21 14.5 27.2 11.5 C28.2 14 28.4 17 27.2 20 C21 22.8 15 22.8 8.8 20 C7.6 17 7.8 14 8.8 11.5 Z"
      fill="#FEF3C7"
      opacity="0.92"
      stroke={INK}
      strokeWidth="1.2"
    />
    <path d="M10.5 15.8 C15.5 18 20.5 18 25.5 15.8" stroke="#D97706" strokeWidth="1.1" strokeDasharray="2 2" fill="none" />
    {/* Glossy daylight highlight */}
    <ellipse cx="13.5" cy="10.2" rx="3.4" ry="1.8" transform="rotate(-24 13.5 10.2)" fill="#FFFFFF" opacity="0.65" />
    <circle cx="10.8" cy="13.2" r="1" fill="#FFFFFF" opacity="0.5" />
  </svg>
);

/**
 * Hand-shaded artisan herbal soap & water droplets (Mandi).
 */
export const RpgBathIcon: React.FC<JuroIconProps> = ({ size = 28, className = "" }) => (
  <svg viewBox="0 0 36 36" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <defs>
      <linearGradient id="juro-soap-top" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#E0F2FE" />
        <stop offset="100%" stopColor="#7DD3FC" />
      </linearGradient>
      <linearGradient id="juro-soap-side" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#38BDF8" />
        <stop offset="100%" stopColor="#0284C7" />
      </linearGradient>
    </defs>
    <ellipse cx="17.5" cy="30" rx="11" ry="2.2" fill={INK} opacity="0.2" />
    {/* Soap bar bottom bevel */}
    <rect x="6" y="16" width="21" height="12" rx="4.5" fill="url(#juro-soap-side)" stroke={INK} strokeWidth="1.8" />
    {/* Soap bar top face */}
    <rect x="6" y="12.5" width="21" height="10.5" rx="4.5" fill="url(#juro-soap-top)" stroke={INK} strokeWidth="1.8" />
    {/* Glossy bar sheen */}
    <path d="M10.5 16 H20" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" opacity="0.75" />
    {/* Bubble & droplet accents */}
    <circle cx="26.5" cy="10.5" r="4.2" fill="#E0F2FE" stroke={INK} strokeWidth="1.4" />
    <circle cx="25.2" cy="9.2" r="1.2" fill="#FFFFFF" />
    <circle cx="10.5" cy="8.2" r="2.6" fill="#BAE6FD" stroke={INK} strokeWidth="1.3" />
    <circle cx="9.8" cy="7.5" r="0.8" fill="#FFFFFF" />
  </svg>
);

/**
 * Hand-shaded crescent moon nestled on a plump cloud pillow (Tidur).
 */
export const RpgSleepIcon: React.FC<JuroIconProps> = ({ size = 28, className = "" }) => (
  <svg viewBox="0 0 36 36" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <defs>
      <linearGradient id="juro-moon-grad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FEF08A" />
        <stop offset="60%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>
      <linearGradient id="juro-pillow-grad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="100%" stopColor="#CBD5E1" />
      </linearGradient>
    </defs>
    {/* Golden crescent moon */}
    <path
      d="M21 5.5 C15 6.8 11.5 12.6 13 18.2 C14.5 23.8 20.5 26.8 26 24.5 C23 26.2 19 25.5 16.8 22.8 C14.8 20.2 14.8 16 17 13 C18.5 11 20.8 9.8 23.2 9.4 C22.8 7.8 22 6.5 21 5.5 Z"
      fill="url(#juro-moon-grad)"
      stroke={INK}
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    {/* Cloud pillow */}
    <path
      d="M8.5 28.5 C6 28.5 4.5 26.6 5.2 24.2 C5.8 22 7.8 21 9.8 21.4 C10.8 18.8 13.6 17.5 16.4 18.2 C18.4 16.4 22 16.6 23.8 19 C25.8 18.4 28.2 19.6 28.8 21.8 C30.6 22.4 31.4 24.4 30.6 26.4 C29.8 27.8 28.4 28.5 26.8 28.5 Z"
      fill="url(#juro-pillow-grad)"
      stroke={INK}
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
    <path d="M10.5 22.2 C13 20.2 16 20 18.5 21" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.85" />
  </svg>
);

/**
 * Hand-shaded warm sunrise icon (Bangun).
 */
export const RpgSunWakeIcon: React.FC<JuroIconProps> = ({ size = 28, className = "" }) => (
  <svg viewBox="0 0 36 36" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <defs>
      <radialGradient id="juro-sun-core" cx="40%" cy="35%" r="60%">
        <stop offset="0%" stopColor="#FEF9C3" />
        <stop offset="55%" stopColor="#FBBF24" />
        <stop offset="100%" stopColor="#EA580C" />
      </radialGradient>
    </defs>
    {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
      <rect
        key={deg}
        x="16.6"
        y="3.5"
        width="2.8"
        height="5"
        rx="1.4"
        fill="#F59E0B"
        stroke={INK}
        strokeWidth="1.1"
        transform={`rotate(${deg} 18 18)`}
      />
    ))}
    <circle cx="18" cy="18" r="8.2" fill="url(#juro-sun-core)" stroke={INK} strokeWidth="1.8" />
    <ellipse cx="15" cy="14.8" rx="2.6" ry="1.4" transform="rotate(-25 15 14.8)" fill="#FFFFFF" opacity="0.7" />
  </svg>
);

/**
 * Hand-shaded leather adventurer backpack icon (Ransel).
 */
export const RpgBackpackIcon: React.FC<JuroIconProps> = ({ size = 28, className = "" }) => (
  <svg viewBox="0 0 36 36" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <defs>
      <linearGradient id="juro-bag-body" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#D97706" />
        <stop offset="100%" stopColor="#78350F" />
      </linearGradient>
      <linearGradient id="juro-bag-flap" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#B45309" />
        <stop offset="100%" stopColor="#78350F" />
      </linearGradient>
    </defs>
    <ellipse cx="18" cy="31" rx="10" ry="2.2" fill={INK} opacity="0.22" />
    {/* Top bedroll */}
    <rect x="9.5" y="4.5" width="17" height="5.5" rx="2.7" fill="#FEF3C7" stroke={INK} strokeWidth="1.6" />
    <path d="M13 4.5 V10 M23 4.5 V10" stroke="#78350F" strokeWidth="1.6" />
    {/* Main rucksack */}
    <rect x="7" y="9" width="22" height="21" rx="5.5" fill="url(#juro-bag-body)" stroke={INK} strokeWidth="1.8" />
    {/* Flap */}
    <path d="M7 13 C7 10 9.5 8.5 12.5 8.5 H23.5 C26.5 8.5 29 10 29 13 V17 C29 19 26 20 18 20 C10 20 7 19 7 17 Z" fill="url(#juro-bag-flap)" stroke={INK} strokeWidth="1.6" />
    {/* Front pouch */}
    <rect x="11" y="21.5" width="14" height="6.2" rx="2.2" fill="#F59E0B" stroke={INK} strokeWidth="1.5" />
    {/* Brass buckles */}
    <rect x="11.5" y="16" width="3" height="5.2" rx="1" fill="#FDE047" stroke={INK} strokeWidth="1.2" />
    <rect x="21.5" y="16" width="3" height="5.2" rx="1" fill="#FDE047" stroke={INK} strokeWidth="1.2" />
  </svg>
);

/**
 * Hand-shaded parchment dialogue scroll icon (Bicara).
 */
export const RpgChatIcon: React.FC<JuroIconProps> = ({ size = 28, className = "" }) => (
  <svg viewBox="0 0 36 36" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <defs>
      <linearGradient id="juro-chat-bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FFFBEB" />
        <stop offset="100%" stopColor="#FDE68A" />
      </linearGradient>
    </defs>
    <ellipse cx="18" cy="30" rx="10" ry="2" fill={INK} opacity="0.2" />
    <path
      d="M6.5 10 C6.5 7.5 8.5 5.8 11 5.8 H25 C27.5 5.8 29.5 7.5 29.5 10 V20.5 C29.5 23 27.5 24.8 25 24.8 H15.5 L9.2 29.5 L10.6 24.8 C8.2 24.4 6.5 22.8 6.5 20.5 Z"
      fill="url(#juro-chat-bg)"
      stroke={INK}
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path d="M9.5 9.2 H26" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
    <circle cx="13" cy="15.5" r="2" fill="#92400E" />
    <circle cx="18" cy="15.5" r="2" fill="#92400E" />
    <circle cx="23" cy="15.5" r="2" fill="#92400E" />
  </svg>
);

/**
 * Hand-shaded golden coin emblem.
 */
export const RpgCoinIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <defs>
      <radialGradient id="juro-coin-grad" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#FEF08A" />
        <stop offset="55%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#B45309" />
      </radialGradient>
    </defs>
    <circle cx="12" cy="12" r="9.5" fill="url(#juro-coin-grad)" stroke={INK} strokeWidth="1.6" />
    <circle cx="12" cy="12" r="6.2" fill="none" stroke="#FEF3C7" strokeWidth="1.2" opacity="0.85" />
    <rect x="10.8" y="8.2" width="2.4" height="7.6" rx="1" fill="#FEF3C7" />
  </svg>
);

/**
 * Hand-shaded close cross emblem (replaces Lucide X).
 */
export const RpgCloseIcon: React.FC<JuroIconProps> = ({ size = 16, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path
      d="M6 6 L18 18 M18 6 L6 18"
      stroke="currentColor"
      strokeWidth="2.8"
      strokeLinecap="round"
    />
  </svg>
);

/**
 * Hand-shaded adventurer portrait emblem (replaces Lucide User).
 */
export const RpgUserIcon: React.FC<JuroIconProps> = ({ size = 20, className = "" }) => (
  <svg viewBox="0 0 28 28" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <circle cx="14" cy="9.5" r="5" fill="#FDBA74" stroke={INK} strokeWidth="1.6" />
    <path
      d="M5.5 23.5 C6.2 18.5 9.8 16 14 16 C18.2 16 21.8 18.5 22.5 23.5 Z"
      fill="#F97316"
      stroke={INK}
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * Hand-shaded golden crown icon (Topi / Koleksi).
 */
export const RpgCrownIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 28 28" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <defs>
      <linearGradient id="juro-crown-gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FEF08A" />
        <stop offset="55%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>
    </defs>
    <path
      d="M4 20 L6 9 L11.5 14 L14 6.5 L16.5 14 L22 9 L24 20 Z"
      fill="url(#juro-crown-gold)"
      stroke={INK}
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <rect x="4" y="19.5" width="20" height="3.2" rx="1.2" fill="#D97706" stroke={INK} strokeWidth="1.4" />
    <circle cx="14" cy="15.5" r="1.6" fill="#EF4444" stroke={INK} strokeWidth="0.9" />
  </svg>
);

/**
 * Hand-shaded wooden artist palette icon (Warna / Skin).
 */
export const RpgPaletteIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 28 28" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path
      d="M14 4.5 C8.2 4.5 4 8.5 4 13.8 C4 19 8.2 23 13.5 23 C15.2 23 16.5 22 16.5 20.5 C16.5 19.6 16 19 16 18.2 C16 17.2 16.9 16.5 18 16.5 H20.2 C22.4 16.5 24 14.9 24 12.8 C24 8.1 19.6 4.5 14 4.5 Z"
      fill="#E9C79B"
      stroke={INK}
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <circle cx="9.2" cy="12" r="2" fill="#F97316" stroke={INK} strokeWidth="1" />
    <circle cx="13.5" cy="8.8" r="2" fill="#FACC15" stroke={INK} strokeWidth="1" />
    <circle cx="18.2" cy="10.2" r="2" fill="#38BDF8" stroke={INK} strokeWidth="1" />
    <circle cx="10.2" cy="17.2" r="2" fill="#FB7185" stroke={INK} strokeWidth="1" />
  </svg>
);

/**
 * Hand-shaded river fish icon (Ikan).
 */
export const RpgFishIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 28 28" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path
      d="M20 14 L25 9.5 V18.5 Z"
      fill="#0284C7"
      stroke={INK}
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <ellipse cx="12.5" cy="14" rx="8.2" ry="5.6" fill="#38BDF8" stroke={INK} strokeWidth="1.6" />
    <path d="M8.5 11.2 C11.5 10 14.8 10 17.2 11.5" stroke="#E0F2FE" strokeWidth="1.5" strokeLinecap="round" fill="none" />
    <circle cx="8.6" cy="13.2" r="1.4" fill={INK} />
    <circle cx="8.2" cy="12.8" r="0.5" fill="#FFFFFF" />
  </svg>
);

/**
 * Hand-shaded faceted crystal gem icon (Kristal).
 */
export const RpgGemIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 28 28" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <defs>
      <linearGradient id="juro-gem-grad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#DDD6FE" />
        <stop offset="50%" stopColor="#A78BFA" />
        <stop offset="100%" stopColor="#6D28D9" />
      </linearGradient>
    </defs>
    <path
      d="M8 6.5 H20 L24.5 12 L14 23 L3.5 12 Z"
      fill="url(#juro-gem-grad)"
      stroke={INK}
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path d="M3.5 12 H24.5 M9.5 12 L14 23 L18.5 12 M8 6.5 L9.5 12 M20 6.5 L18.5 12" stroke="#F5F3FF" strokeWidth="1" opacity="0.7" fill="none" />
  </svg>
);

/**
 * Hand-shaded miner's pickaxe icon (Tambang / Beliung).
 */
export const RpgPickaxeIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 28 28" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path d="M7.5 22.5 L18.5 9.5" stroke="#78350F" strokeWidth="3.8" strokeLinecap="round" />
    <path d="M7.5 22.5 L18.5 9.5" stroke="#B45309" strokeWidth="2" strokeLinecap="round" />
    <path
      d="M9.5 6.5 C15 5 20.5 7 23.5 12.2 L20.5 13.8 C18.2 10.6 14.8 9.2 10.8 9.8 Z"
      fill="#94A3B8"
      stroke={INK}
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path d="M12.5 7.6 C16 7.1 19 8.2 21 10.6" stroke="#F1F5F9" strokeWidth="1.1" strokeLinecap="round" fill="none" />
  </svg>
);

/**
 * Hand-shaded market stall awning icon (Warung).
 */
export const RpgShopIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 28 28" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <rect x="5" y="12.5" width="18" height="11" rx="1.5" fill="#FEF3C7" stroke={INK} strokeWidth="1.6" />
    <rect x="11" y="16" width="6" height="7.5" fill="#92400E" stroke={INK} strokeWidth="1.2" />
    <path
      d="M3.5 12.5 L5.5 6 H22.5 L24.5 12.5 Z"
      fill="#F97316"
      stroke={INK}
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path d="M10.2 6 V12.5 M17.8 6 V12.5" stroke="#FFF7ED" strokeWidth="2.4" />
    <path d="M3.5 12.5 H24.5" stroke={INK} strokeWidth="1.5" />
  </svg>
);

/**
 * Hand-shaded growth crest arrow icon (Evolusi).
 */
export const RpgEvolutionIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 28 28" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path
      d="M4.5 20 L10.5 14 L14.8 17.5 L22 9"
      fill="none"
      stroke={INK}
      strokeWidth="4.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M4.5 20 L10.5 14 L14.8 17.5 L22 9"
      fill="none"
      stroke="#F97316"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path d="M16.5 8.5 H22.5 V14.5" fill="none" stroke={INK} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M16.5 8.5 H22.5 V14.5" fill="none" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * Hand-shaded brass cogwheel icon (Pengaturan).
 */
export const RpgGearIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 28 28" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    {[0, 45, 90, 135].map((deg) => (
      <rect
        key={deg}
        x="11.5"
        y="3.5"
        width="5"
        height="21"
        rx="1.5"
        fill="#CBD5E1"
        stroke={INK}
        strokeWidth="1.4"
        transform={`rotate(${deg} 14 14)`}
      />
    ))}
    <circle cx="14" cy="14" r="7" fill="#E2E8F0" stroke={INK} strokeWidth="1.5" />
    <circle cx="14" cy="14" r="3" fill="#475569" stroke={INK} strokeWidth="1.4" />
  </svg>
);

/**
 * Minimal crisp menu bars (replaces Lucide Menu).
 */
export const RpgMenuIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path d="M4 7 H20 M4 12 H20 M4 17 H20" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
  </svg>
);

/**
 * Sound speaker on icon.
 */
export const RpgSoundOnIcon: React.FC<JuroIconProps> = ({ size = 16, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path d="M4 9.5 H8 L13 5.5 V18.5 L8 14.5 H4 Z" fill="#22C55E" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M16.2 9 C17.5 10.6 17.5 13.4 16.2 15 M18.8 6.8 C21.2 9.6 21.2 14.4 18.8 17.2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

/**
 * Sound speaker muted icon.
 */
export const RpgSoundOffIcon: React.FC<JuroIconProps> = ({ size = 16, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path d="M4 9.5 H8 L13 5.5 V18.5 L8 14.5 H4 Z" fill="#94A3B8" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M16 9.5 L21 14.5 M21 9.5 L16 14.5" stroke="#EF4444" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

/**
 * Crescent moon icon for dark theme toggle.
 */
export const RpgMoonIcon: React.FC<JuroIconProps> = ({ size = 16, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path
      d="M15.5 3.5 C10.5 4.2 7 8.4 7.5 13.4 C8 18.4 12.2 21.5 17 20.4 C18.3 20.1 19.4 19.5 20.3 18.6 C17 19.2 13.6 17.2 12.6 13.8 C11.6 10.4 13.2 6.8 16.4 5.2 C16.1 4.6 15.8 4 15.5 3.5 Z"
      fill="#818CF8"
      stroke={INK}
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * Reset circular arrow icon.
 */
export const RpgResetIcon: React.FC<JuroIconProps> = ({ size = 16, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path d="M6 12 A6 6 0 1 1 8.5 17" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M5.5 7.5 V12.5 H10.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * Compact right chevron icon.
 */
export const RpgChevronRightIcon: React.FC<JuroIconProps> = ({ size = 15, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path d="M9 5.5 L15.5 12 L9 18.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * Compact downward arrow icon.
 */
export const RpgArrowDownIcon: React.FC<JuroIconProps> = ({ size = 15, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path d="M12 5 V18.5 M6.5 13 L12 18.5 L17.5 13" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * Golden energy bolt icon (Stamina).
 */
export const RpgEnergyBoltIcon: React.FC<JuroIconProps> = ({ size = 16, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path
      d="M13.5 3 L5.5 13 H11.5 L10 21 L18.5 10.5 H12.5 Z"
      fill="#FACC15"
      stroke={INK}
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * Stacked mine strata layers icon.
 */
export const RpgLayersIcon: React.FC<JuroIconProps> = ({ size = 16, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path d="M12 4 L21 8.5 L12 13 L3 8.5 Z" fill="#FDBA74" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M3 13 L12 17.5 L21 13" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M3 17 L12 21.5 L21 17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * Compact clock emblem.
 */
export const RpgClockIcon: React.FC<JuroIconProps> = ({ size = 15, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <circle cx="12" cy="12" r="9" fill="#FEF3C7" stroke={INK} strokeWidth="1.6" />
    <path d="M12 7 V12 L15.5 14" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * Wrapped gift box emblem (Hadiah Evolusi).
 */
export const RpgGiftIcon: React.FC<JuroIconProps> = ({ size = 16, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <rect x="4" y="10" width="16" height="10" rx="1.5" fill="#F97316" stroke={INK} strokeWidth="1.6" />
    <rect x="3" y="7" width="18" height="4" rx="1" fill="#FDBA74" stroke={INK} strokeWidth="1.5" />
    <rect x="10.5" y="7" width="3" height="13" fill="#FEF08A" stroke={INK} strokeWidth="1" />
    <path d="M12 7 C9.5 3.5 6 4 7 7 M12 7 C14.5 3.5 18 4 17 7" fill="#FEF08A" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
  </svg>
);

/**
 * Compact brass padlock emblem.
 */
export const RpgLockIcon: React.FC<JuroIconProps> = ({ size = 15, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path d="M8 11 V8 A4 4 0 0 1 16 8 V11" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
    <rect x="5.5" y="11" width="13" height="9.5" rx="2" fill="#94A3B8" stroke={INK} strokeWidth="1.6" />
    <circle cx="12" cy="15.8" r="1.4" fill={INK} />
  </svg>
);

/**
 * Hand-shaded RPG quest board scroll icon (Misi Harian).
 */
export const RpgQuestScrollIcon: React.FC<JuroIconProps> = ({ size = 20, className = "" }) => (
  <svg viewBox="0 0 28 28" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <rect x="6" y="4.5" width="16" height="19" rx="2.5" fill="#FEF3C7" stroke={INK} strokeWidth="1.6" />
    <rect x="4.5" y="4.5" width="19" height="4" rx="2" fill="#D97706" stroke={INK} strokeWidth="1.5" />
    <rect x="4.5" y="19.5" width="19" height="4" rx="2" fill="#B45309" stroke={INK} strokeWidth="1.5" />
    <path d="M9.5 11.8 H18.5 M9.5 15.2 H15.5" stroke="#92400E" strokeWidth="1.8" strokeLinecap="round" />
    <circle cx="18" cy="15.4" r="2.2" fill="#EF4444" stroke={INK} strokeWidth="1" />
  </svg>
);

/**
 * Hand-shaded water droplet icon.
 */
export const RpgDropletIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path
      d="M12 3.2 C12 3.2 5.5 10.6 5.5 14.8 A6.5 6.5 0 0 0 18.5 14.8 C18.5 10.6 12 3.2 12 3.2 Z"
      fill="#38BDF8"
      stroke={INK}
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <ellipse cx="9.8" cy="14.2" rx="1.6" ry="2.6" transform="rotate(-15 9.8 14.2)" fill="#E0F2FE" opacity="0.8" />
  </svg>
);

/**
 * Hand-shaded paw/boot footprints icon.
 */
export const RpgFootprintsIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <ellipse cx="8.5" cy="15.5" rx="3" ry="4" transform="rotate(-18 8.5 15.5)" fill="#F97316" stroke={INK} strokeWidth="1.4" />
    <circle cx="6.2" cy="9.2" r="1.4" fill="#FDBA74" stroke={INK} strokeWidth="1.1" />
    <circle cx="9.5" cy="8" r="1.4" fill="#FDBA74" stroke={INK} strokeWidth="1.1" />
    <ellipse cx="16.2" cy="13.5" rx="2.7" ry="3.6" transform="rotate(14 16.2 13.5)" fill="#F97316" stroke={INK} strokeWidth="1.4" />
    <circle cx="15.2" cy="7.2" r="1.3" fill="#FDBA74" stroke={INK} strokeWidth="1.1" />
    <circle cx="18.3" cy="8.2" r="1.3" fill="#FDBA74" stroke={INK} strokeWidth="1.1" />
  </svg>
);

/**
 * Hand-shaded warm affection heart icon.
 */
export const RpgHeartIcon: React.FC<JuroIconProps> = ({ size = 15, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path
      d="M12 20 C12 20 4 14.5 4 9.2 A4.3 4.3 0 0 1 12 6.8 A4.3 4.3 0 0 1 20 9.2 C20 14.5 12 20 12 20 Z"
      fill="#FB7185"
      stroke={INK}
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <ellipse cx="8.5" cy="9" rx="1.6" ry="0.9" transform="rotate(-25 8.5 9)" fill="#FFE4E6" opacity="0.85" />
  </svg>
);

/**
 * Hand-shaded tactile sliders icon.
 */
export const RpgSlidersIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path d="M4 7 H20 M4 12 H20 M4 17 H20" stroke="#71717A" strokeWidth="2.2" strokeLinecap="round" />
    <rect x="7" y="4.5" width="4.5" height="5" rx="1.2" fill="#F97316" stroke={INK} strokeWidth="1.3" />
    <rect x="13.5" y="9.5" width="4.5" height="5" rx="1.2" fill="#FBBF24" stroke={INK} strokeWidth="1.3" />
    <rect x="8.5" y="14.5" width="4.5" height="5" rx="1.2" fill="#38BDF8" stroke={INK} strokeWidth="1.3" />
  </svg>
);

/**
 * Hand-shaded brass bell icon.
 */
export const RpgBellIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path
      d="M12 4 C8.2 4 6 6.8 6 11 V15 L4 17.5 H20 L18 15 V11 C18 6.8 15.8 4 12 4 Z"
      fill="#FBBF24"
      stroke={INK}
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <circle cx="12" cy="19.2" r="2.1" fill="#B45309" stroke={INK} strokeWidth="1.3" />
  </svg>
);

/**
 * Hand-shaded handheld phone emblem.
 */
export const RpgPhoneIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <rect x="6.5" y="2.8" width="11" height="18.4" rx="2.5" fill="#CBD5E1" stroke={INK} strokeWidth="1.6" />
    <rect x="8.5" y="5.5" width="7" height="11" rx="1" fill="#38BDF8" stroke={INK} strokeWidth="1.1" />
    <circle cx="12" cy="18.7" r="1" fill={INK} />
  </svg>
);

/**
 * Hand-shaded archive chest/database emblem.
 */
export const RpgDatabaseIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <rect x="4" y="5" width="16" height="14" rx="2.2" fill="#E9C79B" stroke={INK} strokeWidth="1.6" />
    <path d="M4 10 H20 M4 14.5 H20" stroke={INK} strokeWidth="1.4" />
    <circle cx="12" cy="7.5" r="1" fill="#78350F" />
    <circle cx="12" cy="12.2" r="1" fill="#78350F" />
    <circle cx="12" cy="16.8" r="1" fill="#78350F" />
  </svg>
);

/**
 * Compact download arrow icon.
 */
export const RpgDownloadIcon: React.FC<JuroIconProps> = ({ size = 15, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path d="M12 4 V15 M7.5 11 L12 15.5 L16.5 11 M5 19 H19" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * Compact upload arrow icon.
 */
export const RpgUploadIcon: React.FC<JuroIconProps> = ({ size = 15, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path d="M12 15 V4 M7.5 8 L12 3.5 L16.5 8 M5 19 H19" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * Compact copy pages icon.
 */
export const RpgCopyIcon: React.FC<JuroIconProps> = ({ size = 15, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <rect x="8.5" y="8.5" width="11" height="11" rx="2" fill="none" stroke="currentColor" strokeWidth="2.1" />
    <path d="M5 15 V6 A2 2 0 0 1 7 4 H15" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
  </svg>
);

/**
 * Compact share arrow icon.
 */
export const RpgShareIcon: React.FC<JuroIconProps> = ({ size = 15, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <circle cx="18" cy="5.5" r="2.5" fill="currentColor" />
    <circle cx="6" cy="12" r="2.5" fill="currentColor" />
    <circle cx="18" cy="18.5" r="2.5" fill="currentColor" />
    <path d="M8.3 10.8 L15.7 6.7 M8.3 13.2 L15.7 17.3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

/**
 * Compact play triangle icon.
 */
export const RpgPlayIcon: React.FC<JuroIconProps> = ({ size = 15, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path d="M7 5.5 L19 12 L7 18.5 Z" fill="#F97316" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
);

/**
 * Bottom dock layout icon.
 */
export const RpgDockIcon: React.FC<JuroIconProps> = ({ size = 16, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" fill="#EFE9DC" stroke={INK} strokeWidth="1.6" />
    <rect x="6" y="13.5" width="12" height="3.5" rx="1.2" fill="#F97316" stroke={INK} strokeWidth="1.2" />
  </svg>
);

/**
 * Generic icon component type shared across UI primitives.
 */
export type RpgIconComponent = React.ComponentType<{
  size?: number;
  strokeWidth?: number;
  className?: string;
  fill?: string;
}>;

/**
 * Hand-shaded cozy cottage home icon (Home).
 */
export const RpgHomeIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path d="M4.5 11 V20 H19.5 V11" fill="#FEF3C7" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M2.5 11.5 L12 3.8 L21.5 11.5 Z" fill="#F97316" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
    <rect x="9.5" y="13.5" width="5" height="6.5" rx="1" fill="#92400E" stroke={INK} strokeWidth="1.3" />
  </svg>
);

/**
 * Hand-shaded warning emblem (AlertTriangle / AlertCircle).
 */
export const RpgAlertIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path d="M12 3.5 L21 19.5 H3 Z" fill="#FACC15" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M12 9.5 V14" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
    <circle cx="12" cy="16.8" r="1.2" fill={INK} />
  </svg>
);

/**
 * Hand-shaded dual adventurers icon (Users / Pairing).
 */
export const RpgUsersIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <circle cx="9" cy="8.5" r="3.4" fill="#FDBA74" stroke={INK} strokeWidth="1.4" />
    <path d="M3.5 19 C4.2 15.2 6.4 13.6 9 13.6 C11.6 13.6 13.8 15.2 14.5 19 Z" fill="#F97316" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
    <circle cx="16.2" cy="9.2" r="2.8" fill="#BAE6FD" stroke={INK} strokeWidth="1.3" />
    <path d="M13.5 19 C14 16.1 15.2 14.8 17 14.8 C18.8 14.8 20.1 16.1 20.6 19 Z" fill="#38BDF8" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
  </svg>
);

/**
 * Hand-shaded open journal book icon (BookOpen).
 */
export const RpgBookIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path d="M3 6.5 Q7.5 5 12 7 V19 Q7.5 17 3 18.5 Z" fill="#FEF3C7" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M21 6.5 Q16.5 5 12 7 V19 Q16.5 17 21 18.5 Z" fill="#FFFBEB" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M6 10.5 H9.5 M6 13.5 H9.5 M14.5 10.5 H18 M14.5 13.5 H18" stroke="#B45309" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

/**
 * Exit door arrow icon (LogOut).
 */
export const RpgLogoutIcon: React.FC<JuroIconProps> = ({ size = 16, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path d="M10 4 H5.5 A1.5 1.5 0 0 0 4 5.5 V18.5 A1.5 1.5 0 0 0 5.5 20 H10" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M10 12 H19.5 M16 8 L20 12 L16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * Care bond heart icon (HeartHandshake).
 */
export const RpgHandshakeIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path d="M12 20 C12 20 4 14.5 4 9.2 A4.3 4.3 0 0 1 12 6.8 A4.3 4.3 0 0 1 20 9.2 C20 14.5 12 20 12 20 Z" fill="#FB7185" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M8.5 11.8 L11.5 14.2 L15.5 10.2" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * Hand-shaded merchant shopping bag icon (ShoppingBag).
 */
export const RpgBagIcon: React.FC<JuroIconProps> = ({ size = 16, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path d="M8 8.5 V6.5 A4 4 0 0 1 16 6.5 V8.5" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
    <path d="M5 8.5 H19 L18 20 H6 Z" fill="#FDBA74" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M8.5 12 H15.5" stroke="#9A3412" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

/**
 * Paper plane / send arrow icon (Send).
 */
export const RpgSendIcon: React.FC<JuroIconProps> = ({ size = 16, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path d="M3.5 11.5 L20.5 4 L14 20.5 L10.5 13.5 Z" fill="currentColor" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
  </svg>
);

/**
 * Compact trash bin icon (Trash2).
 */
export const RpgTrashIcon: React.FC<JuroIconProps> = ({ size = 15, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path d="M4.5 7 H19.5 M9 4.5 H15" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
    <path d="M6.5 7 L7.5 19.5 H16.5 L17.5 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    <path d="M10.5 10.5 V16 M13.5 10.5 V16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

/**
 * Skip forward double-triangle icon (SkipForward).
 */
export const RpgSkipIcon: React.FC<JuroIconProps> = ({ size = 15, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path d="M5 6 L13.5 12 L5 18 Z" fill="currentColor" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
    <path d="M14.5 6 V18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
  </svg>
);

/**
 * Happy slime smile emblem (Smile).
 */
export const RpgSmileIcon: React.FC<JuroIconProps> = ({ size = 16, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <circle cx="12" cy="12" r="9" fill="#FDE047" stroke={INK} strokeWidth="1.5" />
    <circle cx="9" cy="10" r="1.2" fill={INK} />
    <circle cx="15" cy="10" r="1.2" fill={INK} />
    <path d="M8.5 14 Q12 17 15.5 14" fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

/**
 * Crisp 5-point RPG rarity star icon (Star).
 */
export const RpgStarIcon: React.FC<JuroIconProps & { fill?: string }> = ({
  size = 14,
  className = "",
  fill = "currentColor",
}) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path
      d="M12 2.8 L14.9 8.8 L21.5 9.7 L16.7 14.3 L17.9 20.8 L12 17.7 L6.1 20.8 L7.3 14.3 L2.5 9.7 L9.1 8.8 Z"
      fill={fill}
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * Bold bounce-up arrow icon (ArrowBigUp).
 */
export const RpgArrowUpIcon: React.FC<JuroIconProps> = ({ size = 16, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path d="M12 4 L20 12.5 H15 V19.5 H9 V12.5 H4 Z" fill="currentColor" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
  </svg>
);

/**
 * Cozy wooden park bench icon (Armchair).
 */
export const RpgBenchIcon: React.FC<JuroIconProps> = ({ size = 16, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <rect x="4" y="6.5" width="16" height="5" rx="1.2" fill="#D97706" stroke={INK} strokeWidth="1.4" />
    <rect x="3.5" y="12.5" width="17" height="3.2" rx="1" fill="#B45309" stroke={INK} strokeWidth="1.4" />
    <path d="M6.5 15.8 V19.5 M17.5 15.8 V19.5" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

/**
 * Exchange arrows icon (ArrowRightLeft).
 */
export const RpgSwapIcon: React.FC<JuroIconProps> = ({ size = 15, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path d="M5 9 H19 M15.5 5.5 L19 9 L15.5 12.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M19 15.5 H5 M8.5 12 L5 15.5 L8.5 19" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * Compact down chevron icon (ChevronDown).
 */
export const RpgChevronDownIcon: React.FC<JuroIconProps> = ({ size = 15, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path d="M5.5 9 L12 15.5 L18.5 9" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * Compact question-mark hint icon.
 */
export const RpgHelpIcon: React.FC<JuroIconProps> = ({ size = 14, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
    <path
      d="M9.4 9.2 C9.4 7.7 10.6 6.8 12.1 6.8 C13.7 6.8 14.8 7.7 14.8 9.1 C14.8 10.2 14.1 10.8 13 11.4 C12.3 11.8 12 12.2 12 13.1 V13.6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <circle cx="12" cy="17.1" r="1.25" fill="currentColor" />
  </svg>
);

/**
 * Hand-crafted RPG sprout / garden icon for seeds and farm crops.
 */
export const RpgSproutIcon: React.FC<JuroIconProps> = ({ size = 16, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path d="M12 20 V11" stroke="#15803D" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M12 13 C7.2 13 4.5 9.8 5 5.5 C9.4 5.2 12 8.2 12 13 Z" fill="#4ADE80" stroke="#18181B" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M12 11.5 C16.6 11.5 19.3 8.8 19 4.8 C14.8 4.6 12.2 7.2 12 11.5 Z" fill="#22C55E" stroke="#18181B" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M6.5 20 H17.5" stroke="#78350F" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

/**
 * Hand-crafted RPG potion flask icon.
 */
export const RpgPotionIcon: React.FC<JuroIconProps> = ({ size = 16, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <rect x="9.5" y="2.5" width="5" height="3" rx="1" fill="#D4A373" stroke="#18181B" strokeWidth="1.5" />
    <path d="M10 5.5 V9 L5.2 17.5 C4.5 18.8 5.4 20.5 6.9 20.5 H17.1 C18.6 20.5 19.5 18.8 18.8 17.5 L14 9 V5.5 Z" fill="#FDFBF7" stroke="#18181B" strokeWidth="1.7" strokeLinejoin="round" />
    <path d="M7.6 14 L5.7 17.4 C5.2 18.3 5.8 19.5 6.9 19.5 H17.1 C18.2 19.5 18.8 18.3 18.3 17.4 L16.4 14 Z" fill="#F43F5E" />
  </svg>
);

/**
 * Hand-shaded faceted diamond crystal icon (Kristal Berlian).
 */
export const RpgDiamondIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 28 28" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <defs>
      <linearGradient id="juro-diamond-body" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#ECFEFF" />
        <stop offset="45%" stopColor="#67E8F9" />
        <stop offset="80%" stopColor="#06B6D4" />
        <stop offset="100%" stopColor="#0284C7" />
      </linearGradient>
    </defs>
    {/* Diamond outer silhouette */}
    <polygon
      points="7.5,5.5 20.5,5.5 25.5,11.5 14,24 2.5,11.5"
      fill="url(#juro-diamond-body)"
      stroke={INK}
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
    {/* Bright top table facet */}
    <polygon points="9.5,6.3 18.5,6.3 20.2,11.2 7.8,11.2" fill="#FFFFFF" opacity="0.72" />
    {/* Deep right shadow facet */}
    <polygon points="18.2,11.5 24.4,11.5 14,22.8" fill="#0369A1" opacity="0.45" />
    {/* Crisp internal facet lines */}
    <path
      d="M2.8 11.5 H25.2 M7.5 5.5 L9.8 11.5 L14 23.5 L18.2 11.5 L20.5 5.5"
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="1.1"
      opacity="0.82"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * Hand-shaded cozy campfire with crossed logs and layered ember flame (Api Unggun).
 */
export const RpgCampfireIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 28 28" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    {/* Crossed wooden logs */}
    <path
      d="M4.5 22.8 L23.5 18.2 M4.5 18.2 L23.5 22.8"
      stroke={INK}
      strokeWidth="4.6"
      strokeLinecap="round"
    />
    <path
      d="M4.5 22.8 L23.5 18.2"
      stroke="#78350F"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    <path
      d="M4.5 18.2 L23.5 22.8"
      stroke="#B45309"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    {/* Outer orange flame */}
    <path
      d="M14 3.5 C16.8 7 21 10 20.5 15.2 C20.1 18.8 17.5 20.6 14 20.6 C10.5 20.6 7.9 18.8 7.5 15.2 C7.1 11.4 10 9.6 10.6 7.4 C11.6 9 12.6 9 13 7.2 C13.2 5.8 13.5 4.4 14 3.5 Z"
      fill="#F97316"
      stroke={INK}
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    {/* Inner golden core */}
    <path
      d="M14 9.8 C15.8 12.2 17.4 13.8 17 16.5 C16.7 18.4 15.5 19.3 14 19.3 C12.5 19.3 11.3 18.4 11 16.5 C10.6 14.1 12.4 12.2 14 9.8 Z"
      fill="#FDE047"
    />
  </svg>
);

/**
 * Hand-shaded cast-iron campfire skillet with sizzling embers (Memasak).
 */
export const RpgSkilletIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 28 28" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    {/* Rising warm steam */}
    <path
      d="M9 9.5 C8.3 7.5 9.8 6.5 9.2 4.8 M13.5 8.8 C12.8 6.8 14.3 5.8 13.7 4.2"
      fill="none"
      stroke="#FEF3C7"
      strokeWidth="1.7"
      strokeLinecap="round"
    />
    {/* Skillet handle */}
    <path d="M18.5 16 H25.2" stroke={INK} strokeWidth="3.8" strokeLinecap="round" />
    <path d="M18.5 16 H25.2" stroke="#52525B" strokeWidth="1.8" strokeLinecap="round" />
    {/* Cast-iron pan body */}
    <path
      d="M3.5 14.2 H19.2 L17.6 19.8 C17.3 20.8 16.4 21.4 15.3 21.4 H7.4 C6.3 21.4 5.4 20.8 5.1 19.8 Z"
      fill="#3F3F46"
      stroke={INK}
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    {/* Sizzling golden food dome inside pan */}
    <path
      d="M6.2 14.2 C6.8 11.4 9 10.6 11.4 10.6 C13.8 10.6 16 11.4 16.6 14.2 Z"
      fill="#FBBF24"
      stroke={INK}
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    {/* Ember glow beneath */}
    <path d="M7.5 24 H15.2" stroke="#FDE047" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

/**
 * Hand-shaded straw sun-hat with fresh garden leaf ribbon (Bibi Flora).
 */
export const RpgFloraNpcIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 28 28" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    {/* Wide straw hat brim */}
    <ellipse cx="14" cy="18.2" rx="11.2" ry="4.1" fill="#FDE047" stroke={INK} strokeWidth="1.6" />
    {/* Hat crown */}
    <path
      d="M7.6 17 C8 11 10.4 8.2 14 8.2 C17.6 8.2 20 11 20.4 17 Z"
      fill="#FACC15"
      stroke={INK}
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    {/* Emerald hat ribbon */}
    <path
      d="M7.7 15.8 C10.4 17 17.6 17 20.3 15.8"
      fill="none"
      stroke="#16A34A"
      strokeWidth="2.6"
      strokeLinecap="round"
    />
    {/* Cute garden sprout tucked on hat */}
    <path
      d="M17.8 13.8 C18.2 9.4 22.2 8.2 24.4 9.5 C23.2 12.8 20.4 14.6 17.8 13.8 Z"
      fill="#4ADE80"
      stroke={INK}
      strokeWidth="1.3"
      strokeLinejoin="round"
    />
    {/* Subtle straw weave shine */}
    <path d="M10.8 11.4 C12.4 10.4 14.8 10.4 16.4 11.4" stroke="#FEF9C3" strokeWidth="1.3" strokeLinecap="round" fill="none" />
  </svg>
);

/**
 * Hand-shaded chibi orange fox face emblem (Rubah Lentera).
 */
export const RpgLanternFoxIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 28 28" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    {/* Pointed fox ears */}
    <polygon points="5.5,13.5 6.8,4.8 12.6,10.2" fill="#F27D28" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
    <polygon points="6.6,7.4 6.8,4.8 9.2,7.2" fill="#3B2314" />
    <polygon points="22.5,13.5 21.2,4.8 15.4,10.2" fill="#F27D28" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
    <polygon points="21.4,7.4 21.2,4.8 18.8,7.2" fill="#3B2314" />
    {/* Fox head */}
    <ellipse cx="14" cy="16.2" rx="9.4" ry="7.4" fill="#F27D28" stroke={INK} strokeWidth="1.6" />
    {/* Fluffy cream cheeks */}
    <ellipse cx="9.2" cy="18.6" rx="4.2" ry="3.2" fill="#FFF7EC" />
    <ellipse cx="18.8" cy="18.6" rx="4.2" ry="3.2" fill="#FFF7EC" />
    <ellipse cx="14" cy="19.2" rx="4.5" ry="3.2" fill="#FFF7EC" />
    {/* Glossy eyes & tiny nose */}
    <circle cx="10.4" cy="15.2" r="1.45" fill={INK} />
    <circle cx="10.9" cy="14.7" r="0.45" fill="#FFFFFF" />
    <circle cx="17.6" cy="15.2" r="1.45" fill={INK} />
    <circle cx="18.1" cy="14.7" r="0.45" fill="#FFFFFF" />
    <ellipse cx="14" cy="18" rx="1.6" ry="1.15" fill={INK} />
  </svg>
);

/**
 * Hand-shaded glowing warm valley paper lantern (Tukar Ikan / Lentera).
 */
export const RpgLanternIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 28 28" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    {/* Hanging hook */}
    <path d="M14 3.2 V7" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
    {/* Top cap */}
    <rect x="9.8" y="6.8" width="8.4" height="2.6" rx="1" fill="#78350F" stroke={INK} strokeWidth="1.4" />
    {/* Glowing amber body */}
    <rect x="7.4" y="9.2" width="13.2" height="11.6" rx="4.2" fill="#FDE047" stroke={INK} strokeWidth="1.6" />
    {/* Inner warm ribs */}
    <path d="M11.6 9.4 V20.6 M16.4 9.4 V20.6" stroke="#F59E0B" strokeWidth="1.2" />
    <ellipse cx="14" cy="14.5" rx="2.4" ry="3.2" fill="#FEF9C3" opacity="0.85" />
    {/* Bottom base & tassel */}
    <rect x="10.2" y="20.6" width="7.6" height="2.4" rx="1" fill="#78350F" stroke={INK} strokeWidth="1.3" />
    <path d="M14 23 V25.6" stroke="#DC2626" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

/**
 * Hand-shaded wide-brimmed navy traveler hat with gold band and glowing orb (Pengelana Musim).
 */
export const RpgTravelerIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 28 28" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    {/* Wide navy brim */}
    <ellipse cx="13.5" cy="19.2" rx="10.6" ry="3.6" fill="#1E3A8A" stroke={INK} strokeWidth="1.6" />
    {/* Pointed traveler crown */}
    <path
      d="M7.8 18.2 L13.2 5.4 L19.4 18.2 Z"
      fill="#1E40AF"
      stroke={INK}
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    {/* Gold band */}
    <path d="M8.8 16 H18.4" stroke="#F59E0B" strokeWidth="2.8" strokeLinecap="round" />
    {/* Glowing sky staff orb accent */}
    <circle cx="22.4" cy="11.2" r="3.2" fill="#38BDF8" stroke={INK} strokeWidth="1.4" />
    <circle cx="21.4" cy="10.1" r="1" fill="#E0F2FE" />
  </svg>
);

/**
 * Hand-shaded warm steaming meal bowl icon (Tukar Hidangan).
 */
export const RpgMealBowlIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 28 28" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    {/* Steam wisps */}
    <path
      d="M10.5 9.2 C9.8 7.4 11.2 6.4 10.5 4.8 M14.5 8.5 C13.8 6.7 15.2 5.7 14.5 4.2 M18.5 9.2 C17.8 7.4 19.2 6.4 18.5 4.8"
      fill="none"
      stroke="#FEF3C7"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    {/* Warm stew top */}
    <ellipse cx="14" cy="13.8" rx="8.8" ry="2.6" fill="#FBBF24" stroke={INK} strokeWidth="1.5" />
    {/* Ceramic bowl */}
    <path
      d="M5.2 13.8 C5.4 19.8 9.2 22.8 14 22.8 C18.8 22.8 22.6 19.8 22.8 13.8 Z"
      fill="#F97316"
      stroke={INK}
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    {/* Rim band */}
    <path d="M7.6 17.5 H20.4" stroke="#FEF3C7" strokeWidth="1.6" strokeLinecap="round" />
    {/* Bowl foot */}
    <rect x="10.2" y="22.4" width="7.6" height="2.2" rx="1" fill="#9A3412" stroke={INK} strokeWidth="1.3" />
  </svg>
);

/**
 * Bold crisp checkmark emblem for active, owned, or ready tactile slots.
 */
export const RpgCheckIcon: React.FC<JuroIconProps> = ({ size = 15, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path
      d="M4.5 12.5 L9.5 17.5 L19.5 6.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * Hand-shaded golden awning & rising chevron emblem for upgrading the Pangsit shop.
 */
export const RpgShopUpgradeIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 28 28" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <defs>
      <linearGradient id="juro-upgrade-badge" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FDE68A" />
        <stop offset="52%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#C2410C" />
      </linearGradient>
      <linearGradient id="juro-upgrade-arrow" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FFFBEB" />
        <stop offset="100%" stopColor="#FDE68A" />
      </linearGradient>
    </defs>
    {/* Warm hexagonal crest */}
    <path
      d="M14 2.5 L23.5 7.4 V19.2 L14 25.2 L4.5 19.2 V7.4 Z"
      fill="url(#juro-upgrade-badge)"
      stroke={INK}
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
    {/* Inner bevel highlight */}
    <path
      d="M14 4.8 L21.4 8.7 V17.9 L14 22.6 L6.6 17.9 V8.7 Z"
      fill="none"
      stroke="#FEF3C7"
      strokeWidth="1"
      opacity="0.65"
    />
    {/* Bold upward artisan arrow */}
    <path
      d="M14 7.6 L19.6 13.5 H16.4 V19.2 H11.6 V13.5 H8.4 Z"
      fill="url(#juro-upgrade-arrow)"
      stroke={INK}
      strokeWidth="1.45"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * Hand-shaded miniature Juro Valley hill & return portal emblem (Kembali ke Lembah Juro).
 */
export const RpgValleyReturnIcon: React.FC<JuroIconProps> = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 28 28" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <defs>
      <linearGradient id="juro-valley-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#7DD3FC" />
        <stop offset="100%" stopColor="#E0F2FE" />
      </linearGradient>
      <linearGradient id="juro-valley-hill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#86EFAC" />
        <stop offset="100%" stopColor="#16A34A" />
      </linearGradient>
    </defs>
    {/* Framed sunlit valley medallion */}
    <rect
      x="2.8"
      y="3.4"
      width="22.4"
      height="21.2"
      rx="5.5"
      fill="url(#juro-valley-sky)"
      stroke={INK}
      strokeWidth="1.7"
    />
    {/* Warm sun disc */}
    <circle cx="19.6" cy="8.5" r="2.2" fill="#FDE047" />
    {/* Rolling back hill */}
    <path
      d="M3.6 18.2 C7.2 13.4 12.6 13.6 16.4 17 C19 15 22 14.8 24.4 16.8 V21.2 C24.4 22.8 23.1 23.8 21.5 23.8 H6.5 C4.9 23.8 3.6 22.8 3.6 21.2 Z"
      fill="url(#juro-valley-hill)"
      stroke={INK}
      strokeWidth="1.35"
      strokeLinejoin="round"
    />
    {/* Cozy valley cottage silhouette on hill */}
    <path
      d="M15.4 15.2 L18.6 12.4 L21.8 15.2 V18.6 H15.4 Z"
      fill="#FEF3C7"
      stroke={INK}
      strokeWidth="1.25"
      strokeLinejoin="round"
    />
    <path
      d="M14.6 15.4 L18.6 11.9 L22.6 15.4"
      fill="none"
      stroke="#DC2626"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Winding valley stream */}
    <path
      d="M12.2 23.6 C12.8 20.6 15.2 20.2 15.4 18.4"
      fill="none"
      stroke="#38BDF8"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
    {/* Curved return-left indicator arrow */}
    <path
      d="M12.5 10.6 H7.4 M9.5 8.1 L6.8 10.6 L9.5 13.1"
      fill="none"
      stroke="#FFF7ED"
      strokeWidth="3.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M12.5 10.6 H7.4 M9.5 8.1 L6.8 10.6 L9.5 13.1"
      fill="none"
      stroke={INK}
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);


