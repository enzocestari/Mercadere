// ============================================================================
// Mercadere — Hybrid RPG Icon Atlas v4.3 (Sets HD + Sprite Sheets + SVG)
// - Auto-probe inteligente: prioriza <key>.png y extensión .png antes que alias
// - Cola de concurrencia (máx. 4) para no saturar localhost en Spck Editor
// - Limpieza adaptativa de fondo (blanco puro y gris cálido de Meshy) + recorte
// - Fallbacks vectoriales dedicados para Set 001 (gl) y Set 002 (vh)
// ============================================================================

const SVG_DEFS = `
<defs>
  <!-- Metallic & Forged Gradients -->
  <linearGradient id="ig-gold" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#fff9cf"/>
    <stop offset="32%" stop-color="#fad05a"/>
    <stop offset="70%" stop-color="#c97d14"/>
    <stop offset="100%" stop-color="#6e3a06"/>
  </linearGradient>
  <linearGradient id="ig-gold-top" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0%" stop-color="#fff8cc"/>
    <stop offset="50%" stop-color="#f8ca54"/>
    <stop offset="100%" stop-color="#d98a1c"/>
  </linearGradient>
  <linearGradient id="ig-bronze" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#ffe0a8"/>
    <stop offset="38%" stop-color="#c98438"/>
    <stop offset="75%" stop-color="#874c18"/>
    <stop offset="100%" stop-color="#452308"/>
  </linearGradient>
  <linearGradient id="ig-steel" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#ffffff"/>
    <stop offset="35%" stop-color="#dbe6f2"/>
    <stop offset="72%" stop-color="#7c8da6"/>
    <stop offset="100%" stop-color="#334155"/>
  </linearGradient>
  <linearGradient id="ig-iron" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#e2e8f0"/>
    <stop offset="40%" stop-color="#8895a7"/>
    <stop offset="78%" stop-color="#475263"/>
    <stop offset="100%" stop-color="#1e2530"/>
  </linearGradient>
  <linearGradient id="ig-copper" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#ffd9b3"/>
    <stop offset="38%" stop-color="#e07430"/>
    <stop offset="75%" stop-color="#9e3f10"/>
    <stop offset="100%" stop-color="#521d06"/>
  </linearGradient>
  <linearGradient id="ig-mithril" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#f0fdff"/>
    <stop offset="32%" stop-color="#67e8f9"/>
    <stop offset="68%" stop-color="#0ea5e9"/>
    <stop offset="100%" stop-color="#0c4a6e"/>
  </linearGradient>

  <!-- Realistic Gemstone & Caustic Glow Gradients -->
  <linearGradient id="ig-ruby" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#ffd1dc"/>
    <stop offset="28%" stop-color="#f43f5e"/>
    <stop offset="68%" stop-color="#be123c"/>
    <stop offset="100%" stop-color="#4c0519"/>
  </linearGradient>
  <radialGradient id="ig-ruby-fire" cx="52%" cy="62%" r="48%">
    <stop offset="0%" stop-color="#ff9eb5" stop-opacity="0.95"/>
    <stop offset="55%" stop-color="#f43f5e" stop-opacity="0.4"/>
    <stop offset="100%" stop-color="#881337" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="ig-ruby-halo" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="#fb7185" stop-opacity="0.5"/>
    <stop offset="100%" stop-color="#e11d48" stop-opacity="0"/>
  </radialGradient>

  <linearGradient id="ig-amber" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#fff7c2"/>
    <stop offset="30%" stop-color="#fbbf24"/>
    <stop offset="70%" stop-color="#d97706"/>
    <stop offset="100%" stop-color="#6b2c06"/>
  </linearGradient>
  <radialGradient id="ig-amber-fire" cx="48%" cy="62%" r="50%">
    <stop offset="0%" stop-color="#fef08a" stop-opacity="0.95"/>
    <stop offset="55%" stop-color="#f59e0b" stop-opacity="0.45"/>
    <stop offset="100%" stop-color="#78350f" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="ig-amber-halo" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="#fbbf24" stop-opacity="0.46"/>
    <stop offset="100%" stop-color="#d97706" stop-opacity="0"/>
  </radialGradient>

  <linearGradient id="ig-emerald" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#d1fae5"/>
    <stop offset="30%" stop-color="#34d399"/>
    <stop offset="70%" stop-color="#059669"/>
    <stop offset="100%" stop-color="#064e3b"/>
  </linearGradient>
  <radialGradient id="ig-emerald-fire" cx="50%" cy="62%" r="50%">
    <stop offset="0%" stop-color="#a7f3d0" stop-opacity="0.95"/>
    <stop offset="55%" stop-color="#10b981" stop-opacity="0.42"/>
    <stop offset="100%" stop-color="#064e3b" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="ig-emerald-halo" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="#34d399" stop-opacity="0.48"/>
    <stop offset="100%" stop-color="#059669" stop-opacity="0"/>
  </radialGradient>

  <radialGradient id="ig-mithril-halo" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.5"/>
    <stop offset="100%" stop-color="#0284c7" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="ig-pearl-orb" cx="35%" cy="30%" r="68%">
    <stop offset="0%" stop-color="#ffffff"/>
    <stop offset="30%" stop-color="#f8f4ff"/>
    <stop offset="68%" stop-color="#d4dce8"/>
    <stop offset="100%" stop-color="#7e8ca3"/>
  </radialGradient>

  <!-- Wood, Stone & Organic Gradients -->
  <linearGradient id="ig-wood" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#c4854a"/>
    <stop offset="48%" stop-color="#874f24"/>
    <stop offset="100%" stop-color="#45230b"/>
  </linearGradient>
  <linearGradient id="ig-cedar" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#db7b46"/>
    <stop offset="50%" stop-color="#99421c"/>
    <stop offset="100%" stop-color="#4d1d09"/>
  </linearGradient>
  <linearGradient id="ig-ebony" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#7d5c94"/>
    <stop offset="48%" stop-color="#3b264a"/>
    <stop offset="100%" stop-color="#170e1f"/>
  </linearGradient>
  <linearGradient id="ig-stone" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#f0eae0"/>
    <stop offset="45%" stop-color="#a8a092"/>
    <stop offset="100%" stop-color="#4e483e"/>
  </linearGradient>
  <linearGradient id="ig-marble" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#ffffff"/>
    <stop offset="52%" stop-color="#e5dfd2"/>
    <stop offset="100%" stop-color="#968d7c"/>
  </linearGradient>
  <linearGradient id="ig-crimson" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#ff7a70"/>
    <stop offset="50%" stop-color="#cc2929"/>
    <stop offset="100%" stop-color="#660f0f"/>
  </linearGradient>
  <linearGradient id="ig-leather" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#c98954"/>
    <stop offset="50%" stop-color="#854c24"/>
    <stop offset="100%" stop-color="#45230d"/>
  </linearGradient>
</defs>`;

function escapeAttr(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeSelectorVal(val) {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(String(val));
  }
  return String(val).replace(/["\\]/g, '\\$&');
}

function starGlint(cx, cy, r = 4.5, color = '#ffffff') {
  const ir = r * 0.28;
  return `<path d="M${cx} ${cy - r} L${cx + ir} ${cy - ir} L${cx + r} ${cy} L${cx + ir} ${cy + ir} L${cx} ${cy + r} L${cx - ir} ${cy + ir} L${cx - r} ${cy} L${cx - ir} ${cy - ir} Z" fill="${color}"/>`;
}

function logPile(barkGrad, cutColor, accent = '') {
  return `
    <ellipse cx="24" cy="39" rx="18" ry="4" fill="rgba(0,0,0,0.42)"/>
    <rect x="6" y="25" width="24" height="11.5" rx="4.2" fill="url(#${barkGrad})" stroke="#211106" stroke-width="1.5"/>
    <path d="M9 28.5 H23" stroke="rgba(255,232,195,0.2)" stroke-width="1.1" stroke-linecap="round"/>
    <ellipse cx="29" cy="30.8" rx="4.3" ry="5.7" fill="${cutColor}" stroke="#211106" stroke-width="1.4"/>
    <ellipse cx="29" cy="30.8" rx="2.2" ry="3" fill="none" stroke="#754520" stroke-width="0.9"/>
    <rect x="16" y="27" width="24" height="11.5" rx="4.2" fill="url(#${barkGrad})" stroke="#211106" stroke-width="1.5"/>
    <path d="M19 30.5 H33" stroke="rgba(255,232,195,0.2)" stroke-width="1.1" stroke-linecap="round"/>
    <ellipse cx="39" cy="32.8" rx="4.3" ry="5.7" fill="${cutColor}" stroke="#211106" stroke-width="1.4"/>
    <ellipse cx="39" cy="32.8" rx="2.2" ry="3" fill="none" stroke="#754520" stroke-width="0.9"/>
    <rect x="11" y="14.5" width="25" height="12.5" rx="4.6" fill="url(#${barkGrad})" stroke="#211106" stroke-width="1.5"/>
    <path d="M14 18 H30 M16 22.5 H28" stroke="rgba(255,238,208,0.28)" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M13 15.8 H31" stroke="rgba(255,244,220,0.35)" stroke-width="1" stroke-linecap="round"/>
    <ellipse cx="35" cy="20.8" rx="4.6" ry="6.2" fill="${cutColor}" stroke="#211106" stroke-width="1.4"/>
    <ellipse cx="35" cy="20.8" rx="2.6" ry="3.6" fill="none" stroke="#754520" stroke-width="1"/>
    <circle cx="35" cy="20.8" r="1" fill="#5c3314"/>
    ${accent}
  `;
}

function timberBeam(woodGrad, bandGrad, glowColor = '') {
  return `
    <ellipse cx="24" cy="39" rx="17" ry="4" fill="rgba(0,0,0,0.45)"/>
    <polygon points="7,26 30,11 41,16 18,31" fill="url(#${woodGrad})" stroke="#1f1006" stroke-width="1.6" stroke-linejoin="round"/>
    <polygon points="7,26 18,31 18,38 7,33" fill="#4f2910" stroke="#1f1006" stroke-width="1.5" stroke-linejoin="round"/>
    <polygon points="18,31 41,16 41,23 18,38" fill="url(#${woodGrad})" stroke="#1f1006" stroke-width="1.5" stroke-linejoin="round"/>
    <polygon points="18,31 41,16 41,23 18,38" fill="rgba(0,0,0,0.24)"/>
    <path d="M12 25 L31 13.5 M16 28 L35 16" stroke="rgba(255,235,198,0.32)" stroke-width="1.2" stroke-linecap="round"/>
    <polygon points="14,21.5 18,19 29,24 25,26.5" fill="url(#${bandGrad})" stroke="#1a1410" stroke-width="1.2"/>
    <polygon points="25,26.5 29,24 29,31 25,33.5" fill="url(#${bandGrad})" stroke="#1a1410" stroke-width="1.2"/>
    <polygon points="27,13 31,10.5 41.5,15.5 37.5,18" fill="url(#${bandGrad})" stroke="#1a1410" stroke-width="1.2"/>
    <circle cx="21.5" cy="22.5" r="1.2" fill="#fff6d6"/>
    <circle cx="34.5" cy="14.2" r="1.2" fill="#fff6d6"/>
    ${glowColor ? starGlint(35, 11, 3.8, glowColor) : ''}
  `;
}

function oreChunk(rockTone, veinGrad, sparkleColor = '#fff7cc') {
  return `
    <ellipse cx="25" cy="40" rx="16" ry="3.8" fill="rgba(0,0,0,0.44)"/>
    <path d="M8 34 L11 16 L24 8.5 L38 15 L42 32 L32 40 L14 39 Z" fill="${rockTone}" stroke="#141110" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M11 16 L24 8.5 L28 22 L15 26 Z" fill="rgba(255,255,255,0.14)"/>
    <path d="M24 8.5 L38 15 L42 32 L28 22 Z" fill="rgba(0,0,0,0.28)"/>
    <path d="M15 26 L28 22 L32 40 L14 39 Z" fill="rgba(0,0,0,0.18)"/>
    <polygon points="14,22 20,11 26,18 21,26" fill="url(#${veinGrad})" stroke="#1c140c" stroke-width="1.2" stroke-linejoin="round"/>
    <polygon points="14,22 20,11 21,26" fill="rgba(255,255,255,0.28)"/>
    <polygon points="27,24 36,16 40,26 31,33" fill="url(#${veinGrad})" stroke="#1c140c" stroke-width="1.2" stroke-linejoin="round"/>
    <polygon points="27,24 36,16 33,25" fill="rgba(255,255,255,0.32)"/>
    <polygon points="15,32 24,27 28,35 19,38" fill="url(#${veinGrad})" stroke="#1c140c" stroke-width="1.1" stroke-linejoin="round"/>
    ${starGlint(20, 11, 4.2, sparkleColor)}
    ${starGlint(35, 17, 2.8, '#ffffff')}
  `;
}

function ingotBar(grad, highlight = 'rgba(255,255,255,0.65)', glintColor = '#ffffff') {
  return `
    <ellipse cx="24" cy="36.5" rx="18" ry="4.2" fill="rgba(0,0,0,0.48)"/>
    <polygon points="6,29 14,15 34,15 42,29" fill="url(#${grad})" stroke="#1a120b" stroke-width="1.7" stroke-linejoin="round"/>
    <polygon points="14,15 34,15 31,20.5 17,20.5" fill="${highlight}" opacity="0.62"/>
    <polygon points="14,15 34,15 31,20.5 17,20.5" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="0.9"/>
    <polygon points="6,29 13,35.5 35,35.5 42,29" fill="url(#${grad})" stroke="#1a120b" stroke-width="1.6" stroke-linejoin="round"/>
    <polygon points="6,29 13,35.5 35,35.5 42,29" fill="rgba(0,0,0,0.38)"/>
    <polygon points="19,15.5 24,15.5 16,28.5 12,28.5" fill="rgba(255,255,255,0.32)"/>
    <polygon points="24,22.5 27.5,25 24,27.5 20.5,25" fill="rgba(0,0,0,0.22)" stroke="rgba(255,255,255,0.38)" stroke-width="0.8"/>
    ${starGlint(33, 15, 4.2, glintColor)}
  `;
}

function refinedMetalBloom(grad, glint = '#fff4c2') {
  return `
    <ellipse cx="24" cy="34.5" rx="16" ry="5.5" fill="rgba(0,0,0,0.46)"/>
    <path d="M9 29 C9 17 15.5 11 24 11 C32.5 11 39 17 39 29 C35 35.5 13 35.5 9 29 Z" fill="url(#${grad})" stroke="#1b140e" stroke-width="1.7"/>
    <path d="M12 28 C14 21 20 17 28 18 C33 19 36 23 36 28 C31 32 17 32 12 28 Z" fill="rgba(0,0,0,0.16)"/>
    <path d="M14 22 C17 15.5 24.5 14 31.5 17" fill="none" stroke="rgba(255,255,255,0.68)" stroke-width="2.2" stroke-linecap="round"/>
    <ellipse cx="29" cy="23.5" rx="3" ry="1.8" fill="${glint}" opacity="0.65" transform="rotate(-22 29 23.5)"/>
    ${starGlint(16, 12, 4.4, glint)}
  `;
}

function facetedGem(bodyGrad, fireGrad, haloGrad, rimHex = '#ffffff', strokeHex = '#2a0814') {
  return `
    <circle cx="24" cy="24" r="21" fill="url(#${haloGrad})"/>
    <ellipse cx="24" cy="40.5" rx="11" ry="2.8" fill="rgba(0,0,0,0.48)"/>
    <polygon points="24,5 38,14.5 39,28.5 24,41 9,28.5 10,14.5" fill="url(#${bodyGrad})" stroke="${strokeHex}" stroke-width="1.7" stroke-linejoin="round"/>
    <polygon points="24,9 35,16 35.5,27.5 24,38 12.5,27.5 13,16" fill="url(#${fireGrad})"/>
    <polygon points="24,5 17,13 10,14.5" fill="rgba(255,255,255,0.46)"/>
    <polygon points="24,5 31,13 38,14.5" fill="rgba(255,255,255,0.22)"/>
    <polygon points="10,14.5 17,13 16,27 9,28.5" fill="rgba(255,255,255,0.16)"/>
    <polygon points="38,14.5 31,13 32,27 39,28.5" fill="rgba(0,0,0,0.26)"/>
    <polygon points="9,28.5 16,27 24,41" fill="rgba(0,0,0,0.22)"/>
    <polygon points="39,28.5 32,27 24,41" fill="rgba(0,0,0,0.42)"/>
    <polygon points="17,13 31,13 32,27 24,33 16,27" fill="rgba(255,255,255,0.18)" stroke="rgba(255,255,255,0.62)" stroke-width="1"/>
    <polygon points="17.8,13.8 25.5,13.8 18.5,22" fill="rgba(255,255,255,0.58)"/>
    <path d="M24 5 L17 13 M24 5 L31 13 M10 14.5 L17 13 M38 14.5 L31 13 M9 28.5 L16 27 M39 28.5 L32 27 M24 41 L24 33" stroke="${rimHex}" stroke-width="0.85" opacity="0.55"/>
    ${starGlint(16, 11, 5.2, '#ffffff')}
    ${starGlint(34, 29, 3.0, rimHex)}
  `;
}

function potionBottle(liquidGrad, glow = '#fff') {
  return `
    <ellipse cx="24" cy="41.5" rx="11" ry="2.8" fill="rgba(0,0,0,0.42)"/>
    <rect x="20" y="6.5" width="8" height="5.5" rx="1.6" fill="url(#ig-wood)" stroke="#241409" stroke-width="1.4"/>
    <path d="M18 12 H30 V16 L28 19 C35 22 37 29 34 36 C32 40 28 41 24 41 C20 41 16 40 14 36 C11 29 13 22 20 19 L18 16 Z" fill="rgba(220,238,255,0.22)" stroke="#1e1b18" stroke-width="1.7"/>
    <path d="M15.5 26.5 C17 23.5 31 23.5 32.5 26.5 C34.2 31.8 32 39 24 39 C16 39 13.8 31.8 15.5 26.5 Z" fill="url(#${liquidGrad})"/>
    <ellipse cx="24" cy="26.5" rx="8.2" ry="2.3" fill="${glow}" opacity="0.62"/>
    <circle cx="21" cy="33" r="1.4" fill="#ffffff" opacity="0.6"/>
    <circle cx="26.5" cy="30.5" r="1" fill="#ffffff" opacity="0.5"/>
    <path d="M17.5 24 C15.8 28.5 16.6 33.8 19 36.2" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.65" fill="none"/>
  `;
}

function swordIcon(bladeGrad, guardGrad, curved = false) {
  const blade = curved
    ? `<path d="M13 33 L29 14 C33 9 37 7 40 8 C39 13 36 18 31 23 L17 36 Z" fill="url(#${bladeGrad})" stroke="#18181b" stroke-width="1.6"/>`
    : `<path d="M14 32 L34 10 L40 8 L38 14 L18 36 Z" fill="url(#${bladeGrad})" stroke="#18181b" stroke-width="1.6"/>`;
  return `
    ${blade}
    <path d="M18 32 L36 12" stroke="rgba(255,255,255,0.7)" stroke-width="1.4"/>
    <path d="M10 27 L21 38" stroke="url(#${guardGrad})" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M14 34 L8 40" stroke="#5c3416" stroke-width="3.6" stroke-linecap="round"/>
    <circle cx="8" cy="40" r="2.8" fill="url(#ig-gold)" stroke="#241608" stroke-width="1.2"/>
    ${starGlint(37, 11, 3.6, '#ffffff')}
  `;
}

function armorIcon(bodyGrad, trimGrad) {
  return `
    <path d="M14 11 L20 9 H28 L34 11 L39 19 L34 23 L32 20 L33 38 C28 41 20 41 15 38 L16 20 L14 23 L9 19 Z" fill="url(#${bodyGrad})" stroke="#1a1510" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M20 9 Q24 14 28 9" fill="none" stroke="url(#${trimGrad})" stroke-width="2.4"/>
    <path d="M17 22 Q24 26 31 22 M17 29 H31" fill="none" stroke="url(#${trimGrad})" stroke-width="2"/>
    <circle cx="14" cy="15" r="3" fill="url(#${trimGrad})" stroke="#1c1610" stroke-width="1"/>
    <circle cx="34" cy="15" r="3" fill="url(#${trimGrad})" stroke="#1c1610" stroke-width="1"/>
  `;
}

const ICONS = {
  // ---- SET 001: GUARDIA DE LA LLANURA (FALLBACK VECTORIAL DEDICADO) ----
  gl_helmet: `
    <path d="M21 5 C28 3.5 36 8 38.5 16 L34 18 C31 12.5 26 10 21 10.5 Z" fill="url(#ig-crimson)" stroke="#4a0e0e" stroke-width="1.4"/>
    <path d="M11.5 27 C11.5 14 16.5 9.5 24 9.5 C31.5 9.5 36.5 14 36.5 27 L34.5 39.5 L27 36 V25.5 H21 V36 L13.5 39.5 Z" fill="url(#ig-steel)" stroke="#1b2230" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M14 19.5 H34" stroke="url(#ig-gold)" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M16 23 H32 M24 20 V30" stroke="#141821" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M16 14 Q24 11 32 14" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="1.4"/>
  `,
  gl_chest: `
    <path d="M12.5 11.5 L19.5 9 H28.5 L35.5 11.5 L40.5 19.5 L35 24 L33 20.5 L34 38.5 C28.5 41.5 19.5 41.5 14 38.5 L15 20.5 L13 24 L7.5 19.5 Z" fill="url(#ig-steel)" stroke="#171d28" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M19 9.5 Q24 15 29 9.5" fill="none" stroke="url(#ig-gold)" stroke-width="2.6"/>
    <path d="M16 21 Q24 26 32 21 M16 28.5 Q24 31.5 32 28.5" fill="none" stroke="url(#ig-bronze)" stroke-width="2.2"/>
    <polygon points="24,16 27.5,21 24,26 20.5,21" fill="url(#ig-gold)" stroke="#4f2d08" stroke-width="1.1"/>
    <circle cx="13" cy="15.5" r="3.4" fill="url(#ig-bronze)" stroke="#1a1510" stroke-width="1.2"/>
    <circle cx="35" cy="15.5" r="3.4" fill="url(#ig-bronze)" stroke="#1a1510" stroke-width="1.2"/>
  `,
  gl_gauntlets: `
    <path d="M9.5 14 H20.5 L22 36.5 H8.5 Z" fill="url(#ig-steel)" stroke="#171d28" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M27.5 14 H38.5 L39.5 36.5 H26 Z" fill="url(#ig-steel)" stroke="#171d28" stroke-width="1.7" stroke-linejoin="round"/>
    <rect x="9" y="13" width="12" height="5" rx="1.5" fill="url(#ig-bronze)" stroke="#241508" stroke-width="1.2"/>
    <rect x="27" y="13" width="12" height="5" rx="1.5" fill="url(#ig-bronze)" stroke="#241508" stroke-width="1.2"/>
    <path d="M10 24 H21 M10 30 H21 M27 24 H38 M27 30 H38" stroke="url(#ig-gold)" stroke-width="1.7"/>
  `,
  gl_legs: `
    <path d="M10.5 10 H37.5 L36 39 H26 L24 23.5 L22 39 H12 Z" fill="url(#ig-steel)" stroke="#171d28" stroke-width="1.8" stroke-linejoin="round"/>
    <rect x="10.5" y="10" width="27" height="5.5" rx="1.2" fill="url(#ig-bronze)" stroke="#241508" stroke-width="1.3"/>
    <rect x="20.5" y="9.5" width="7" height="6.5" rx="1.2" fill="url(#ig-gold)" stroke="#3d2408" stroke-width="1.2"/>
    <circle cx="17" cy="28" r="3.2" fill="url(#ig-bronze)" stroke="#241508" stroke-width="1.2"/>
    <circle cx="31" cy="28" r="3.2" fill="url(#ig-bronze)" stroke="#241508" stroke-width="1.2"/>
    <circle cx="17" cy="28" r="1.2" fill="#fff2be"/>
    <circle cx="31" cy="28" r="1.2" fill="#fff2be"/>
  `,
  gl_boots: `
    <path d="M9 11 H19.5 V30 L23.5 36.5 H7.5 V31.5 Z" fill="url(#ig-steel)" stroke="#171d28" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M27.5 11 H38 V30 L41.5 36.5 H26 V31.5 Z" fill="url(#ig-steel)" stroke="#171d28" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M9 15 H19.5 M27.5 15 H38" stroke="url(#ig-gold)" stroke-width="2.4"/>
    <path d="M9 28 H19.5 M27.5 28 H38" stroke="url(#ig-bronze)" stroke-width="2.2"/>
    <path d="M14 17 V27 M32.5 17 V27" stroke="rgba(255,255,255,0.55)" stroke-width="1.3"/>
  `,
  gl_shield: `
    <path d="M24 6 L38.5 11.5 V23.5 C38.5 33.5 31.5 39.5 24 42.5 C16.5 39.5 9.5 33.5 9.5 23.5 V11.5 Z" fill="url(#ig-bronze)" stroke="#241508" stroke-width="2"/>
    <path d="M24 10 L34.5 14 V23.5 C34.5 30.8 29.2 35.5 24 38.2 C18.8 35.5 13.5 30.8 13.5 23.5 V14 Z" fill="url(#ig-steel)" stroke="#1e293b" stroke-width="1.2"/>
    <path d="M24 12 V36 M15 23.5 H33" stroke="url(#ig-gold)" stroke-width="2.2"/>
    <circle cx="24" cy="23.5" r="4.8" fill="url(#ig-gold)" stroke="#4a2e08" stroke-width="1.4"/>
    <circle cx="24" cy="23.5" r="1.8" fill="#fff7cc"/>
  `,
  gl_mace: `
    <path d="M10 38 L29 19" stroke="url(#ig-wood)" stroke-width="4.2" stroke-linecap="round"/>
    <path d="M12 36 L16 32" stroke="url(#ig-gold)" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="9.5" cy="38.5" r="3" fill="url(#ig-gold)" stroke="#3d2408" stroke-width="1.2"/>
    <polygon points="33,6 37,13 43,15 37,20 38,27 31,23 24,25 26,18 22,12 29,12" fill="url(#ig-steel)" stroke="#18202c" stroke-width="1.6" stroke-linejoin="round"/>
    <circle cx="32.5" cy="16.5" r="4.5" fill="url(#ig-bronze)" stroke="#241508" stroke-width="1.2"/>
    ${starGlint(35, 11, 3.4, '#fff7cc')}
  `,

  // ---- SET 002: VANGUARDIA DE HIERRO (FALLBACK VECTORIAL DEDICADO) ----
  vh_helmet: `
    <path d="M11 26 C11 13.5 16.5 9 24 9 C31.5 9 37 13.5 37 26 L35 37.5 L29.5 34.5 V24.5 H26 V31.5 H22 V24.5 H18.5 V34.5 L13 37.5 Z" fill="url(#ig-iron)" stroke="#161b24" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M13 21.5 H35 M24 9 V31.5" stroke="url(#ig-steel)" stroke-width="2.3" stroke-linecap="round"/>
    <path d="M13 28 L16.5 38.5 M35 28 L31.5 38.5" stroke="url(#ig-leather)" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="17" cy="21.5" r="1.1" fill="#e2e8f0"/>
    <circle cx="31" cy="21.5" r="1.1" fill="#e2e8f0"/>
  `,
  vh_chest: `
    <path d="M12.5 11.5 L19.5 9 H28.5 L35.5 11.5 L38.5 18.5 L34 22 L33.5 38.5 C28 41 20 41 14.5 38.5 L14 22 L9.5 18.5 Z" fill="url(#ig-leather)" stroke="#211208" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M15 16.5 L24 19 L33 16.5 L32 22.5 L24 24.8 L16 22.5 Z" fill="url(#ig-iron)" stroke="#18202c" stroke-width="1.3"/>
    <path d="M15.5 24 L24 26.2 L32.5 24 L31.8 29.8 L24 31.8 L16.2 29.8 Z" fill="url(#ig-iron)" stroke="#18202c" stroke-width="1.3"/>
    <path d="M16.5 31.2 L24 33 L31.5 31.2 L31 36.8 L24 38.5 L17 36.8 Z" fill="url(#ig-iron)" stroke="#18202c" stroke-width="1.3"/>
    <circle cx="18" cy="19.5" r="1" fill="#e2e8f0"/><circle cx="30" cy="19.5" r="1" fill="#e2e8f0"/>
    <circle cx="18" cy="27" r="1" fill="#e2e8f0"/><circle cx="30" cy="27" r="1" fill="#e2e8f0"/>
  `,
  vh_gauntlets: `
    <rect x="8.5" y="13" width="12.5" height="23.5" rx="3.5" fill="url(#ig-leather)" stroke="#211208" stroke-width="1.7"/>
    <rect x="27" y="13" width="12.5" height="23.5" rx="3.5" fill="url(#ig-leather)" stroke="#211208" stroke-width="1.7"/>
    <rect x="9" y="22.5" width="11.5" height="5.5" rx="1.4" fill="url(#ig-steel)" stroke="#18202c" stroke-width="1.2"/>
    <rect x="27.5" y="22.5" width="11.5" height="5.5" rx="1.4" fill="url(#ig-steel)" stroke="#18202c" stroke-width="1.2"/>
    <circle cx="12" cy="25.2" r="1" fill="#1e293b"/><circle cx="17.5" cy="25.2" r="1" fill="#1e293b"/>
    <circle cx="30.5" cy="25.2" r="1" fill="#1e293b"/><circle cx="36" cy="25.2" r="1" fill="#1e293b"/>
  `,
  vh_legs: `
    <path d="M12.5 18 H35.5 L34.5 39 H25.5 L24 25 L22.5 39 H13.5 Z" fill="url(#ig-marble)" stroke="#3b3124" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M11 10 H37 L38 22.5 L32 23.5 L30.5 17.5 L28 24 L24 24.5 L20 24 L17.5 17.5 L16 23.5 L10 22.5 Z" fill="url(#ig-leather)" stroke="#241308" stroke-width="1.6" stroke-linejoin="round"/>
    <rect x="11" y="10" width="26" height="4.5" fill="#4f2d14" stroke="#241308" stroke-width="1.2"/>
    <rect x="21" y="9.8" width="6" height="5" rx="1" fill="url(#ig-iron)" stroke="#141821" stroke-width="1.1"/>
  `,
  vh_boots: `
    <path d="M8.5 11.5 H19.5 V30.5 L23.5 37 H7.5 V31.5 Z" fill="url(#ig-leather)" stroke="#211208" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M27.5 11.5 H38.5 V30.5 L41.5 37 H26 V31.5 Z" fill="url(#ig-leather)" stroke="#211208" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M10.5 12 H18.5 V29 H10.5 Z" fill="url(#ig-steel)" stroke="#18202c" stroke-width="1.4"/>
    <path d="M29.5 12 H37.5 V29 H29.5 Z" fill="url(#ig-steel)" stroke="#18202c" stroke-width="1.4"/>
    <path d="M14.5 13 V28 M33.5 13 V28" stroke="#ffffff" stroke-width="1.2" opacity="0.65"/>
  `,
  vh_shield: `
    <circle cx="24" cy="24" r="16.8" fill="url(#ig-wood)" stroke="url(#ig-iron)" stroke-width="3.4"/>
    <path d="M13 15 V33 M19 10 V38 M29 10 V38 M35 15 V33" stroke="#3b200c" stroke-width="1.3"/>
    <circle cx="24" cy="24" r="5.5" fill="url(#ig-steel)" stroke="#18202c" stroke-width="1.5"/>
    <circle cx="24" cy="24" r="2.2" fill="#e2e8f0"/>
    <circle cx="24" cy="8.5" r="1.1" fill="#e2e8f0"/><circle cx="24" cy="39.5" r="1.1" fill="#e2e8f0"/>
    <circle cx="8.5" cy="24" r="1.1" fill="#e2e8f0"/><circle cx="39.5" cy="24" r="1.1" fill="#e2e8f0"/>
  `,
  vh_sword: swordIcon('ig-steel', 'ig-iron', false),

  // ---- UI & HUD ICONS ----
  gold_coin: `
    <circle cx="24" cy="24" r="17.5" fill="url(#ig-gold)" stroke="#5c3406" stroke-width="2.1"/>
    <circle cx="24" cy="24" r="13.2" fill="none" stroke="#fff6c2" stroke-width="1.4" stroke-dasharray="3.2 2"/>
    <circle cx="24" cy="24" r="10.8" fill="rgba(168,104,14,0.28)"/>
    <path d="M24 14.5 L26.7 20.4 L32.8 21.1 L28.3 25.2 L29.5 31.2 L24 28.2 L18.5 31.2 L19.7 25.2 L15.2 21.1 L21.3 20.4 Z" fill="#fff7c4" stroke="#854b09" stroke-width="1"/>
    <path d="M13.5 15 A14.5 14.5 0 0 1 28.5 10.5" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" opacity="0.72" fill="none"/>
  `,
  hero_shield: `
    <path d="M24 6 L38 11 V23 C38 33 31 39 24 42 C17 39 10 33 10 23 V11 Z" fill="url(#ig-bronze)" stroke="#2b1908" stroke-width="2"/>
    <path d="M24 10 L34 14 V23 C34 30 29 35 24 38 C19 35 14 30 14 23 V14 Z" fill="url(#ig-crimson)"/>
    <circle cx="24" cy="23" r="6" fill="url(#ig-gold)" stroke="#5c3808" stroke-width="1.2"/>
  `,
  bag_cargo: `
    <path d="M16 14 H32 L37 36 C37 39 34 41 30 41 H18 C14 41 11 39 11 36 Z" fill="url(#ig-leather)" stroke="#241409" stroke-width="1.8"/>
    <path d="M18 14 C18 8 30 8 30 14" fill="none" stroke="#c98f4a" stroke-width="3" stroke-linecap="round"/>
    <rect x="14" y="21" width="20" height="5" rx="2" fill="#4f2d14"/>
    <rect x="21" y="20" width="6" height="7" rx="1.5" fill="url(#ig-gold)" stroke="#3d2408" stroke-width="1.2"/>
  `,
  market_scales: `
    <path d="M24 9 V37 M15 38 H33" stroke="url(#ig-gold)" stroke-width="3" stroke-linecap="round"/>
    <path d="M10 15 H38" stroke="url(#ig-gold)" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M12 15 L8 26 H16 Z M36 15 L32 26 H40 Z" fill="none" stroke="#e5be75" stroke-width="1.5"/>
    <path d="M7 26 Q12 31 17 26 Z M31 26 Q36 31 41 26 Z" fill="url(#ig-bronze)" stroke="#3b220a" stroke-width="1.2"/>
  `,
  craft_anvil: `
    <path d="M8 21 H38 C38 26 34 28 30 28 H28 L32 37 H14 L18 28 H14 C10 28 8 25 8 21 Z" fill="url(#ig-iron)" stroke="#141821" stroke-width="1.8"/>
    <path d="M10 21 H36" stroke="#f1f5f9" stroke-width="2"/>
    <path d="M21 17 L32 8 L36 12 L25 21 Z" fill="url(#ig-gold)" stroke="#3b2006" stroke-width="1.4"/>
    ${starGlint(15, 13, 3.2, '#fde047')}
  `,
  build_temple: `
    <path d="M7 18 L24 8 L41 18 Z" fill="url(#ig-marble)" stroke="#2b241c" stroke-width="1.8" stroke-linejoin="round"/>
    <rect x="10" y="18" width="28" height="3.5" fill="url(#ig-gold)"/>
    <rect x="12" y="21.5" width="4.5" height="14" fill="url(#ig-marble)" stroke="#4a4033" stroke-width="1"/>
    <rect x="21.7" y="21.5" width="4.5" height="14" fill="url(#ig-marble)" stroke="#4a4033" stroke-width="1"/>
    <rect x="31.5" y="21.5" width="4.5" height="14" fill="url(#ig-marble)" stroke="#4a4033" stroke-width="1"/>
    <rect x="8" y="35.5" width="32" height="5" rx="1.5" fill="url(#ig-stone)" stroke="#2b241c" stroke-width="1.4"/>
  `,
  sail_ship: `
    <path d="M8 31 H40 L35 39 H13 Z" fill="url(#ig-wood)" stroke="#241408" stroke-width="1.8"/>
    <path d="M23 9 V31" stroke="#5c3416" stroke-width="2.6"/>
    <path d="M24 11 C34 15 35 23 24 28 Z" fill="#f7eedc" stroke="#4f3d2b" stroke-width="1.4"/>
    <path d="M24 17 H31" stroke="#c4452b" stroke-width="2.8"/>
    <path d="M8 41 Q16 38 24 41 T40 41" fill="none" stroke="#67bfe0" stroke-width="2.2" stroke-linecap="round"/>
  `,
  quest_scroll: `
    <path d="M13 10 H35 V37 H13 Z" fill="#f2e1bc" stroke="#4f361a" stroke-width="1.8"/>
    <rect x="10" y="8" width="28" height="5" rx="2.5" fill="url(#ig-gold)" stroke="#4f320d" stroke-width="1.4"/>
    <rect x="10" y="35" width="28" height="5" rx="2.5" fill="url(#ig-gold)" stroke="#4f320d" stroke-width="1.4"/>
    <path d="M17 19 H31 M17 24 H29 M17 29 H25" stroke="#7c562c" stroke-width="2" stroke-linecap="round"/>
    <circle cx="30" cy="30" r="3.5" fill="url(#ig-crimson)"/>
  `,
  whirlwind_skill: `
    <path d="M10 24 A14 14 0 1 1 38 24" fill="none" stroke="url(#ig-gold)" stroke-width="4" stroke-linecap="round"/>
    <path d="M36 26 A12 12 0 1 1 14 18" fill="none" stroke="#67bfe0" stroke-width="3" stroke-linecap="round"/>
    <circle cx="24" cy="24" r="4" fill="#fff4b8"/>
  `,
  moon_rest: `
    <path d="M31 11 A13 13 0 1 0 36 33 A10 10 0 1 1 31 11 Z" fill="url(#ig-gold)" stroke="#5c3808" stroke-width="1.6"/>
    ${starGlint(34, 17, 3, '#fff4b8')}
  `,
  sound_on: `
    <path d="M10 19 H17 L26 11 V37 L17 29 H10 Z" fill="url(#ig-gold)" stroke="#3d2408" stroke-width="1.6"/>
    <path d="M31 17 A8 8 0 0 1 31 31 M35 13 A13 13 0 0 1 35 35" fill="none" stroke="#f5ecdc" stroke-width="2.2" stroke-linecap="round"/>
  `,
  sound_off: `
    <path d="M10 19 H17 L26 11 V37 L17 29 H10 Z" fill="url(#ig-stone)" stroke="#2b241c" stroke-width="1.6"/>
    <path d="M31 19 L39 29 M39 19 L31 29" stroke="#ef5347" stroke-width="2.6" stroke-linecap="round"/>
  `,
  chronicle: `
    <rect x="9" y="10" width="30" height="28" rx="3" fill="#e8d6b3" stroke="#4f361a" stroke-width="1.8"/>
    <rect x="13" y="14" width="10" height="8" rx="1" fill="url(#ig-bronze)"/>
    <path d="M26 16 H35 M26 20 H35 M13 27 H35 M13 32 H30" stroke="#5e4324" stroke-width="2" stroke-linecap="round"/>
  `,

  // ---- MADERAS ----
  roble: logPile('ig-wood', '#e8c89b'),
  pino: logPile('ig-wood', '#f6dfb8', '<path d="M10 16.5 Q14 8.5 21 12 Q16 18 10 16.5 Z" fill="url(#ig-emerald)" stroke="#0f3d23" stroke-width="1"/>'),
  caoba: timberBeam('ig-cedar', 'ig-iron'),
  ebano: timberBeam('ig-ebony', 'ig-gold', '#e9d5ff'),

  // ---- GEMAS FACETADAS ----
  resina_ambar: facetedGem('ig-amber', 'ig-amber-fire', 'ig-amber-halo', '#fffbeb', '#5c2806'),
  rubi: facetedGem('ig-ruby', 'ig-ruby-fire', 'ig-ruby-halo', '#ffe4e6', '#450716'),
  gema_verde: facetedGem('ig-emerald', 'ig-emerald-fire', 'ig-emerald-halo', '#d1fae5', '#064e3b'),
  esmeralda: facetedGem('ig-emerald', 'ig-emerald-fire', 'ig-emerald-halo', '#d1fae5', '#064e3b'),
  perla: `
    <circle cx="24" cy="24" r="20" fill="url(#ig-emerald-halo)"/>
    <ellipse cx="24" cy="39.5" rx="12" ry="3" fill="rgba(0,0,0,0.45)"/>
    <path d="M7 29 C7 16 15.5 10.5 24 10.5 C32.5 10.5 41 16 41 29 C35 36.5 13 36.5 7 29 Z" fill="#d9c6b4" stroke="#3d2c22" stroke-width="1.6"/>
    <path d="M11 29 C15.5 21.5 32.5 21.5 37 29 C30.5 35.5 17.5 35.5 11 29 Z" fill="#7c4f44"/>
    <circle cx="24" cy="24.5" r="8.5" fill="url(#ig-pearl-orb)" stroke="#526075" stroke-width="1.3"/>
    <ellipse cx="21" cy="21" rx="3" ry="2.2" fill="#ffffff" opacity="0.92" transform="rotate(-24 21 21)"/>
    ${starGlint(29, 17, 4.0, '#ffffff')}
  `,

  // ---- PIEDRA Y MINERALES ----
  piedra: `
    <ellipse cx="24" cy="39.5" rx="16" ry="3.8" fill="rgba(0,0,0,0.42)"/>
    <path d="M8 33 L12 16 L24 9.5 L37 15 L41 32 L31 39.5 L14 38.5 Z" fill="url(#ig-stone)" stroke="#211d18" stroke-width="1.7" stroke-linejoin="round"/>
    <polygon points="12,16 24,9.5 29,23 16,26" fill="rgba(255,255,255,0.28)"/>
    <polygon points="24,9.5 37,15 41,32 29,23" fill="rgba(0,0,0,0.22)"/>
    <path d="M15 28 L29 23 L35 33 M24 10 L26 22" fill="none" stroke="rgba(34,28,22,0.42)" stroke-width="1.4"/>
  `,
  carbon: oreChunk('#201f26', 'ig-iron', '#cbd5e1'),
  cobre: oreChunk('#4a413b', 'ig-copper', '#ffe0bd'),
  hierro: oreChunk('#383e4a', 'ig-iron', '#f1f5f9'),
  plata: oreChunk('#3f4754', 'ig-steel', '#ffffff'),
  oro_mineral: oreChunk('#3c362e', 'ig-gold', '#fffbeb'),
  mitril: `
    <circle cx="24" cy="24" r="21" fill="url(#ig-mithril-halo)"/>
    <ellipse cx="24" cy="40.5" rx="14" ry="3.2" fill="rgba(0,0,0,0.45)"/>
    <polygon points="24,5 33,19 29,40 19,40 15,19" fill="url(#ig-mithril)" stroke="#082f49" stroke-width="1.6" stroke-linejoin="round"/>
    <polygon points="24,5 15,19 21,23 24,13" fill="rgba(255,255,255,0.52)"/>
    <polygon points="14,16 20,25 18,39 10,36 9,23" fill="url(#ig-mithril)" stroke="#082f49" stroke-width="1.4" stroke-linejoin="round"/>
    <polygon points="34,15 40,23 38,37 30,39 28,25" fill="url(#ig-mithril)" stroke="#082f49" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M24 8 L25.5 21 L24 35" stroke="#ffffff" stroke-width="1.6" opacity="0.75" fill="none"/>
    ${starGlint(24, 9, 4.8, '#ffffff')}
    ${starGlint(35, 19, 3.0, '#bae6fd')}
  `,

  // ---- FISH ----
  sardina: `
    <path d="M9 24 C15 15 29 15 37 24 C29 33 15 33 9 24 Z" fill="url(#ig-steel)" stroke="#1e293b" stroke-width="1.6"/>
    <path d="M36 24 L43 17 V31 Z" fill="#64748b" stroke="#1e293b" stroke-width="1.4"/>
    <circle cx="16" cy="22" r="2" fill="#0f172a"/><path d="M16 19 C22 17 28 19 33 22" stroke="#38bdf8" stroke-width="2" fill="none"/>
  `,
  atun: `
    <path d="M7 24 C14 13 29 13 38 24 C29 35 14 35 7 24 Z" fill="url(#ig-mithril)" stroke="#0c2d42" stroke-width="1.8"/>
    <path d="M37 24 L44 16 V32 Z" fill="#0369a1" stroke="#0c2d42" stroke-width="1.5"/>
    <path d="M15 26 C21 29 27 29 32 25" stroke="#e0f2fe" stroke-width="2.4" fill="none"/>
    <circle cx="14" cy="22" r="2.2" fill="#0f172a"/>
  `,
  langosta: `
    <ellipse cx="25" cy="27" rx="9" ry="12" fill="url(#ig-crimson)" stroke="#3d0b0b" stroke-width="1.6"/>
    <path d="M18 17 C11 13 10 8 15 9 C18 10 18 13 20 15" fill="url(#ig-crimson)" stroke="#3d0b0b" stroke-width="1.5"/>
    <path d="M32 17 C39 13 40 8 35 9 C32 10 32 13 30 15" fill="url(#ig-crimson)" stroke="#3d0b0b" stroke-width="1.5"/>
    <path d="M18 24 H32 M18 30 H32" stroke="#fca5a5" stroke-width="1.3"/>
  `,

  // ---- CROPS & SEEDS ----
  trigo: `
    <path d="M15 39 L31 11 M21 39 L36 16" stroke="#c48a20" stroke-width="2.4" stroke-linecap="round"/>
    <ellipse cx="23" cy="24" rx="3" ry="5.5" fill="url(#ig-gold)" transform="rotate(-25 23 24)"/>
    <ellipse cx="27" cy="18" rx="3" ry="5.5" fill="url(#ig-gold)" transform="rotate(-25 27 18)"/>
    <ellipse cx="32" cy="13" rx="2.8" ry="5" fill="url(#ig-gold)" transform="rotate(-25 32 13)"/>
    <ellipse cx="29" cy="27" rx="3" ry="5.5" fill="url(#ig-gold)" transform="rotate(20 29 27)"/>
    <ellipse cx="34" cy="21" rx="2.8" ry="5" fill="url(#ig-gold)" transform="rotate(20 34 21)"/>
  `,
  algodon: `
    <path d="M13 33 Q24 23 36 15" stroke="#4d6e2c" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <ellipse cx="20" cy="28" rx="6" ry="7.5" fill="url(#ig-emerald)" stroke="#1b3d1e" stroke-width="1.5" transform="rotate(-15 20 28)"/>
    <ellipse cx="31" cy="23" rx="6" ry="7.5" fill="#3a5e2c" stroke="#1b3d1e" stroke-width="1.5" transform="rotate(15 31 23)"/>
    <circle cx="18.5" cy="25" r="1.8" fill="#d9f99d" opacity="0.7"/>
  `,
  cafe: `
    <path d="M24 10 V16 M20 12 Q24 8 29 12" stroke="#3f6212" stroke-width="2.5" fill="none"/>
    <circle cx="19" cy="20" r="5" fill="#6b21a8" stroke="#2e1065" stroke-width="1.3"/>
    <circle cx="29" cy="20" r="5" fill="#7e22ce" stroke="#2e1065" stroke-width="1.3"/>
    <circle cx="24" cy="26" r="5.2" fill="#9333ea" stroke="#2e1065" stroke-width="1.3"/>
    <circle cx="19" cy="31" r="4.8" fill="#6b21a8" stroke="#2e1065" stroke-width="1.3"/>
    <circle cx="29" cy="31" r="4.8" fill="#7e22ce" stroke="#2e1065" stroke-width="1.3"/>
    <circle cx="24" cy="36" r="4.5" fill="#581c87" stroke="#2e1065" stroke-width="1.3"/>
  `,
  hierba_olimpo: `
    <path d="M24 39 V16" stroke="#1f5c35" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M24 31 C13 30 10 21 17 17 C22 19 24 25 24 31 Z" fill="url(#ig-emerald)" stroke="#134024" stroke-width="1.4"/>
    <path d="M24 27 C35 26 38 17 31 13 C26 15 24 21 24 27 Z" fill="url(#ig-emerald)" stroke="#134024" stroke-width="1.4"/>
    <circle cx="24" cy="13" r="4" fill="#fef08a" stroke="#a16207" stroke-width="1.2"/>
  `,
  especias: `
    <path d="M12 31 H36 L33 39 H15 Z" fill="url(#ig-bronze)" stroke="#3d220a" stroke-width="1.6"/>
    <path d="M14 31 C16 20 32 20 34 31 Z" fill="url(#ig-crimson)"/>
    <path d="M18 25 L24 14 L27 25 M29 26 L34 16" stroke="#fbbf24" stroke-width="2" stroke-linecap="round"/>
  `,
  semilla_trigo: `<path d="M14 34 C14 23 34 23 34 34 L31 40 H17 Z" fill="url(#ig-leather)" stroke="#2b1708" stroke-width="1.6"/><path d="M24 26 V15 M24 20 C17 17 17 11 24 15 C31 11 31 17 24 20 Z" fill="url(#ig-emerald)" stroke="#144023" stroke-width="1.4"/>`,
  semilla_algodon: `<path d="M14 34 C14 23 34 23 34 34 L31 40 H17 Z" fill="url(#ig-leather)" stroke="#2b1708" stroke-width="1.6"/><circle cx="21" cy="21" r="4.5" fill="url(#ig-emerald)" stroke="#144023" stroke-width="1.3"/><circle cx="28" cy="18" r="4.5" fill="#4d7c0f" stroke="#144023" stroke-width="1.3"/>`,
  semilla_cafe: `<path d="M14 34 C14 23 34 23 34 34 L31 40 H17 Z" fill="url(#ig-leather)" stroke="#2b1708" stroke-width="1.6"/><circle cx="24" cy="18" r="5" fill="#9333ea" stroke="#2e1065" stroke-width="1.4"/>`,
  semilla_especias: `<path d="M14 34 C14 23 34 23 34 34 L31 40 H17 Z" fill="url(#ig-leather)" stroke="#2b1708" stroke-width="1.6"/><path d="M24 10 L28 19 L24 25 L20 19 Z" fill="url(#ig-crimson)" stroke="#4c0519" stroke-width="1.3"/>`,

  // ---- MONSTER LOOT ----
  piel_jabali: `
    <path d="M12 14 C18 10 30 10 36 14 L39 24 L35 37 C28 40 20 40 13 37 L9 24 Z" fill="url(#ig-leather)" stroke="#241308" stroke-width="1.8"/>
    <path d="M18 17 V34 M24 15 V36 M30 17 V34" stroke="rgba(40,20,8,0.45)" stroke-width="2" stroke-linecap="round"/>
  `,
  colmillo_jabali: `
    <path d="M13 35 C12 22 20 11 36 10 C28 18 24 27 22 38 Z" fill="url(#ig-marble)" stroke="#3d3428" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M16 32 C17 22 22 16 31 13" fill="none" stroke="#ffffff" stroke-width="1.6" opacity="0.7"/>
  `,
  cuerno_satiro: `
    <path d="M12 34 C12 18 22 10 35 12 C40 13 39 21 33 21 C29 21 28 18 25 20 C21 23 21 31 20 37 Z" fill="url(#ig-stone)" stroke="#26201a" stroke-width="1.8"/>
    <path d="M15 30 H21 M16 24 H23 M21 17 L25 20 M28 13 L30 18" stroke="#574b3e" stroke-width="1.6"/>
  `,
  hueso_antiguo: `
    <circle cx="24" cy="21" r="11" fill="url(#ig-marble)" stroke="#2b241c" stroke-width="1.8"/>
    <rect x="18" y="29" width="12" height="9" rx="2" fill="url(#ig-marble)" stroke="#2b241c" stroke-width="1.6"/>
    <circle cx="20" cy="21" r="2.8" fill="#1c1917"/><circle cx="28" cy="21" r="2.8" fill="#1c1917"/>
    <circle cx="20" cy="21" r="1.2" fill="#38bdf8"/><circle cx="28" cy="21" r="1.2" fill="#38bdf8"/>
  `,
  nucleo_obsidiana: `
    <polygon points="24,6 39,18 35,38 13,38 9,18" fill="#26222b" stroke="#0f0d12" stroke-width="1.8"/>
    <circle cx="24" cy="24" r="8" fill="url(#ig-copper)"/>
    <circle cx="24" cy="24" r="4" fill="#fef08a"/>
    <path d="M24 16 L24 8 M31 24 L38 20 M17 24 L10 20 M24 32 L24 38" stroke="#f97316" stroke-width="2"/>
  `,

  // ---- REFINED ----
  tablon_noble: `
    <ellipse cx="24" cy="38.5" rx="18" ry="3.5" fill="rgba(0,0,0,0.42)"/>
    <rect x="6.5" y="12" width="35" height="10.5" rx="2" fill="url(#ig-wood)" stroke="#241206" stroke-width="1.6"/>
    <path d="M8 14 H40" stroke="rgba(255,238,200,0.38)" stroke-width="1.2"/>
    <path d="M11 17.5 H37" stroke="rgba(55,26,8,0.45)" stroke-width="1.2"/>
    <rect x="6.5" y="24.5" width="35" height="10.5" rx="2" fill="url(#ig-cedar)" stroke="#241206" stroke-width="1.6"/>
    <path d="M8 26.5 H40" stroke="rgba(255,232,195,0.34)" stroke-width="1.2"/>
    <path d="M11 30 H37" stroke="rgba(55,26,8,0.45)" stroke-width="1.2"/>
    <circle cx="10.5" cy="17.2" r="1.6" fill="url(#ig-steel)" stroke="#1e293b" stroke-width="0.7"/>
    <circle cx="37.5" cy="17.2" r="1.6" fill="url(#ig-steel)" stroke="#1e293b" stroke-width="0.7"/>
    <circle cx="10.5" cy="29.8" r="1.6" fill="url(#ig-steel)" stroke="#1e293b" stroke-width="0.7"/>
    <circle cx="37.5" cy="29.8" r="1.6" fill="url(#ig-steel)" stroke="#1e293b" stroke-width="0.7"/>
  `,
  bloque_marmol: `
    <ellipse cx="24" cy="40" rx="16" ry="3.5" fill="rgba(0,0,0,0.44)"/>
    <polygon points="9,16 24,8.5 39,16 39,33 24,40.5 9,33" fill="url(#ig-marble)" stroke="#332e26" stroke-width="1.7" stroke-linejoin="round"/>
    <polygon points="9,16 24,8.5 39,16 24,23.5" fill="#ffffff" opacity="0.52"/>
    <polygon points="24,23.5 39,16 39,33 24,40.5" fill="rgba(0,0,0,0.18)"/>
    <path d="M9 16 L24 23.5 L39 16 M24 23.5 V40.5" stroke="#857c6c" stroke-width="1.4" fill="none"/>
    <path d="M13 24 L20 29 M28 30 L35 23" stroke="rgba(120,112,96,0.42)" stroke-width="1.3" stroke-linecap="round"/>
    ${starGlint(24, 12, 3.2, '#ffffff')}
  `,
  cuero_curtido: `
    <rect x="10" y="12" width="28" height="24" rx="5" fill="url(#ig-leather)" stroke="#2b1708" stroke-width="1.8"/>
    <path d="M10 19 H38 M10 29 H38" stroke="#e5be75" stroke-width="2" stroke-dasharray="4 3"/>
    <circle cx="24" cy="24" r="4" fill="url(#ig-gold)" stroke="#4f320d" stroke-width="1.2"/>
  `,
  cobre_refinado: refinedMetalBloom('ig-copper', '#ffe0b8'),
  hierro_refinado: refinedMetalBloom('ig-iron', '#e2e8f0'),
  plata_refinada: refinedMetalBloom('ig-steel', '#ffffff'),
  oro_refinado: refinedMetalBloom('ig-gold', '#fff9c4'),
  oricalco_refinado: refinedMetalBloom('ig-mithril', '#e0fbff'),
  lingote_bronce: ingotBar('ig-bronze', 'rgba(255,232,188,0.68)', '#ffe6ad'),
  lingote_hierro: ingotBar('ig-iron', 'rgba(235,242,250,0.62)', '#f1f5f9'),
  lingote_plata: ingotBar('ig-steel', 'rgba(255,255,255,0.85)', '#ffffff'),
  lingote_acero: ingotBar('ig-steel', 'rgba(240,248,255,0.75)', '#e0f2fe'),
  lingote_oro: ingotBar('ig-gold', 'rgba(255,250,210,0.85)', '#fffbeb'),
  lingote_oricalco: ingotBar('ig-mithril', 'rgba(230,252,255,0.88)', '#e0fbff'),

  // ---- LUXURY TRADE GOODS ----
  anfora_aceite: `
    <path d="M19 9 H29 L27 16 C35 20 35 33 28 39 H20 C13 33 13 20 21 16 Z" fill="url(#ig-copper)" stroke="#381808" stroke-width="1.8"/>
    <path d="M19 13 C12 14 12 22 17 24 M29 13 C36 14 36 22 31 24" fill="none" stroke="#b85b28" stroke-width="2.4"/>
    <path d="M16 25 H32 M17 30 H31" stroke="#f5d26b" stroke-width="2"/>
  `,
  vino_egeo: `
    <path d="M15 11 H33 L30 24 C29 28 26 30 24 30 C22 30 19 28 18 24 Z" fill="url(#ig-gold)" stroke="#4f300a" stroke-width="1.6"/>
    <path d="M17 16 H31 L29 24 C27 27 21 27 19 24 Z" fill="url(#ig-crimson)"/>
    <path d="M24 30 V38 M17 39 H31" stroke="url(#ig-gold)" stroke-width="3" stroke-linecap="round"/>
  `,
  caliz_rubi: `
    <path d="M14 11 H34 L31 24 C30 28 27 30 24 30 C21 30 18 28 17 24 Z" fill="url(#ig-gold)" stroke="#4f300a" stroke-width="1.8"/>
    <polygon points="24,15 28,20 24,25 20,20" fill="url(#ig-ruby)" stroke="#3d0815" stroke-width="1"/>
    <path d="M24 30 V38 M16 39 H32" stroke="url(#ig-gold)" stroke-width="3.2" stroke-linecap="round"/>
  `,
  joya_perla: `
    <path d="M9 31 L14 16 L24 23 L34 16 L39 31 Z" fill="url(#ig-gold)" stroke="#4f300a" stroke-width="1.8" stroke-linejoin="round"/>
    <circle cx="24" cy="18" r="5" fill="url(#ig-pearl-orb)" stroke="#6b5c4d" stroke-width="1.2"/>
    <circle cx="14" cy="24" r="2.5" fill="url(#ig-ruby)"/>
    <circle cx="34" cy="24" r="2.5" fill="url(#ig-ruby)"/>
  `,
  estatua_bronce: `
    <rect x="13" y="34" width="22" height="7" rx="1.5" fill="url(#ig-marble)" stroke="#3b352c" stroke-width="1.5"/>
    <path d="M19 34 L20 20 H28 L29 34 Z" fill="url(#ig-bronze)" stroke="#2b1908" stroke-width="1.5"/>
    <circle cx="24" cy="14" r="5" fill="url(#ig-gold)" stroke="#3d2408" stroke-width="1.4"/>
    <path d="M32 10 V34" stroke="#f5c84c" stroke-width="2.2" stroke-linecap="round"/>
  `,

  // ---- CONSUMABLES ----
  pocion_ambrosia: potionBottle('ig-crimson', '#ffc9c9'),
  elixir_vigor: potionBottle('ig-mithril', '#e0f2fe'),
  nectar_olimpo: potionBottle('ig-gold', '#ffffff'),
  pan_dorado: `
    <path d="M9 28 C9 17 17 13 24 13 C31 13 39 17 39 28 C39 33 34 36 24 36 C14 36 9 33 9 28 Z" fill="url(#ig-gold)" stroke="#5c340b" stroke-width="1.8"/>
    <path d="M16 17 L20 24 M23 15 L27 23 M30 17 L33 24" stroke="#8c4e14" stroke-width="2" stroke-linecap="round"/>
  `,

  // ---- WEAPONS, ARMORS & AMULETS ----
  espada_bronce: swordIcon('ig-bronze', 'ig-gold', false),
  lanza_hierro: `
    <path d="M10 38 L33 15" stroke="#6e421e" stroke-width="3.6" stroke-linecap="round"/>
    <path d="M29 13 L41 7 L35 19 Z" fill="url(#ig-steel)" stroke="#1e293b" stroke-width="1.6"/>
    <circle cx="31" cy="17" r="2.5" fill="url(#ig-gold)"/>
  `,
  hoja_acero: swordIcon('ig-steel', 'ig-gold', true),
  filo_oricalco: swordIcon('ig-mithril', 'ig-gold', true),
  tunica_viajero: armorIcon('ig-leather', 'ig-bronze'),
  coraza_cuero: armorIcon('ig-bronze', 'ig-gold'),
  armadura_hoplita: armorIcon('ig-gold', 'ig-crimson'),
  egida_titan: armorIcon('ig-mithril', 'ig-gold'),
  amuleto_colmillo: `
    <path d="M14 11 C14 25 34 25 34 11" fill="none" stroke="#c99342" stroke-width="2.4"/>
    <path d="M19 22 C19 31 23 38 29 40 C26 32 26 26 27 22 Z" fill="url(#ig-marble)" stroke="#3b3328" stroke-width="1.6"/>
  `,
  anillo_rubi: `
    <circle cx="24" cy="27" r="11" fill="none" stroke="url(#ig-gold)" stroke-width="4.8"/>
    <polygon points="24,9 31,16 24,23 17,16" fill="url(#ig-ruby)" stroke="#3d0815" stroke-width="1.4"/>
    ${starGlint(22, 13, 3.2, '#ffffff')}
  `,
  sello_mercader: `
    <circle cx="24" cy="24" r="14" fill="url(#ig-gold)" stroke="#5c3808" stroke-width="2"/>
    <circle cx="24" cy="24" r="9" fill="url(#ig-emerald)" stroke="#144023" stroke-width="1.4"/>
    <path d="M24 18 V30 M19 24 H29" stroke="#fef08a" stroke-width="2"/>
  `,
  talisman_titan: `
    <polygon points="24,7 38,16 34,35 24,41 14,35 10,16" fill="url(#ig-mithril)" stroke="#082f49" stroke-width="1.8"/>
    <circle cx="24" cy="24" r="6" fill="url(#ig-copper)" stroke="#fef08a" stroke-width="1.6"/>
  `,

  // ---- TOOLS ----
  tool_axe: `
    <path d="M11 39 L33 14" stroke="url(#ig-wood)" stroke-width="4.2" stroke-linecap="round"/>
    <path d="M13 36 L17 32" stroke="#45230b" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M25 11 C33 8.5 40 14 38.5 23 C33.5 22 29 19.5 25.5 16 Z" fill="url(#ig-steel)" stroke="#18202c" stroke-width="1.6"/>
    <path d="M35.5 13 C38 15.5 38 19.5 37 22" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" opacity="0.75"/>
  `,
  tool_pickaxe: `
    <path d="M11 38 L32 17" stroke="url(#ig-wood)" stroke-width="4" stroke-linecap="round"/>
    <path d="M16 11 C27 8.5 36.5 15 39.5 27.5 C34.5 22.5 27.5 18 19 16 Z" fill="url(#ig-steel)" stroke="#18202c" stroke-width="1.6"/>
    <path d="M22 12 C28 12.5 33.5 16 36.5 22" fill="none" stroke="#ffffff" stroke-width="1.3" stroke-linecap="round" opacity="0.7"/>
  `,
  tool_rod: `
    <path d="M11 39 Q22 14 37 11" fill="none" stroke="#8c5424" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M37 11 V31 C37 35 32 35 32 31" fill="none" stroke="#e2e8f0" stroke-width="1.8"/>
    <circle cx="32" cy="31" r="2.4" fill="url(#ig-crimson)"/>
  `,
  tool_hoe: `
    <path d="M11 39 L33 15" stroke="url(#ig-wood)" stroke-width="4" stroke-linecap="round"/>
    <path d="M25.5 11 L39.5 18 L35 24.5 L24.5 16 Z" fill="url(#ig-bronze)" stroke="#2b1908" stroke-width="1.6"/>
  `,
  tool_hammer: `
    <path d="M12 38 L31 19" stroke="url(#ig-wood)" stroke-width="3.8" stroke-linecap="round"/>
    <path d="M24 10 L38 24 L32 30 L18 16 Z" fill="url(#ig-stone)" stroke="#1f1c18" stroke-width="1.7" stroke-linejoin="round"/>
  `,

  // ---- BUILDINGS ----
  market_stall: `
    <rect x="9" y="21" width="30" height="18" rx="2" fill="url(#ig-marble)" stroke="#2b241c" stroke-width="1.6"/>
    <path d="M6 21 L10 11 H38 L42 21 Z" fill="url(#ig-crimson)" stroke="#3d120c" stroke-width="1.6"/>
    <path d="M14 11 V21 M22 11 V21 M30 11 V21" stroke="#f7eedc" stroke-width="3"/>
    <rect x="20" y="27" width="8" height="12" rx="4" fill="#472510"/>
  `,
  artisan_forge: `
    <rect x="9" y="19" width="30" height="20" rx="2" fill="url(#ig-stone)" stroke="#1f1b18" stroke-width="1.6"/>
    <rect x="30" y="9" width="7" height="11" fill="#4a433d" stroke="#1f1b18" stroke-width="1.4"/>
    <path d="M18 39 C18 29 30 29 30 39 Z" fill="#2b1208"/>
    <path d="M21 38 C21 32 24 29 24 29 C24 29 27 32 27 38 Z" fill="url(#ig-gold)"/>
  `,
  stone_warehouse: `
    <rect x="8" y="20" width="32" height="19" rx="2" fill="url(#ig-marble)" stroke="#2b241c" stroke-width="1.6"/>
    <path d="M6 20 L24 10 L42 20 Z" fill="url(#ig-bronze)" stroke="#38200a" stroke-width="1.6"/>
    <rect x="17" y="26" width="14" height="13" rx="2" fill="#5c3416" stroke="#241408" stroke-width="1.4"/>
  `,
  watchtower: `
    <rect x="15" y="16" width="18" height="24" fill="url(#ig-stone)" stroke="#24201b" stroke-width="1.6"/>
    <path d="M12 16 H36 V11 H32 V14 H27 V11 H21 V14 H16 V11 H12 Z" fill="url(#ig-marble)" stroke="#24201b" stroke-width="1.4"/>
    <path d="M24 4 C28 9 27 12 24 13 C21 12 20 9 24 4 Z" fill="url(#ig-gold)"/>
  `,
  healing_shrine: `
    <path d="M8 19 L24 9 L40 19 Z" fill="url(#ig-mithril)" stroke="#0c3a4f" stroke-width="1.6"/>
    <rect x="12" y="19" width="5" height="16" fill="url(#ig-marble)" stroke="#4a4033" stroke-width="1"/>
    <rect x="31" y="19" width="5" height="16" fill="url(#ig-marble)" stroke="#4a4033" stroke-width="1"/>
    <path d="M24 22 V32 M19 27 H29" stroke="url(#ig-emerald)" stroke-width="3.2" stroke-linecap="round"/>
    <rect x="9" y="35" width="30" height="5" fill="url(#ig-stone)"/>
  `,
  lumber_camp: `
    <path d="M8 22 L24 11 L40 22 V38 H8 Z" fill="url(#ig-wood)" stroke="#241408" stroke-width="1.6"/>
    <circle cx="24" cy="29" r="7" fill="url(#ig-steel)" stroke="#1e293b" stroke-width="1.6" stroke-dasharray="3 2"/>
    <circle cx="24" cy="29" r="2.5" fill="#475569"/>
  `,
  farm_terrace: `
    <rect x="8" y="16" width="32" height="22" rx="4" fill="#613c1f" stroke="#2b190a" stroke-width="1.8"/>
    <path d="M12 22 H36 M12 27 H36 M12 32 H36" stroke="#85552e" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M24 20 V11 M24 16 C18 13 18 8 24 12 C30 8 30 13 24 16 Z" fill="url(#ig-emerald)"/>
  `,
  bronze_brazier: `
    <rect x="20" y="25" width="8" height="14" fill="url(#ig-bronze)" stroke="#2b1908" stroke-width="1.4"/>
    <path d="M12 21 H36 L32 27 H16 Z" fill="url(#ig-bronze)" stroke="#2b1908" stroke-width="1.6"/>
    <path d="M24 7 C31 14 31 20 24 21 C17 20 17 14 24 7 Z" fill="url(#ig-copper)"/>
    <path d="M24 12 C27 16 27 20 24 20 C21 20 21 16 24 12 Z" fill="#fef08a"/>
  `,
  workbench: `
    <rect x="7" y="15" width="34" height="8" rx="2" fill="url(#ig-wood)" stroke="#241408" stroke-width="1.6"/>
    <rect x="10" y="23" width="5" height="16" fill="url(#ig-wood)" stroke="#241408" stroke-width="1.4"/>
    <rect x="33" y="23" width="5" height="16" fill="url(#ig-wood)" stroke="#241408" stroke-width="1.4"/>
    <rect x="15" y="30" width="18" height="4" fill="url(#ig-wood)" stroke="#241408" stroke-width="1.2"/>
    <path d="M16 11 H26 V15 H16 Z" fill="url(#ig-steel)" stroke="#1e293b" stroke-width="1.2"/>
  `,
  furnace: `
    <path d="M10 39 V21 L18 11 H30 L38 21 V39 Z" fill="url(#ig-stone)" stroke="#1f1a15" stroke-width="1.8"/>
    <path d="M18 39 V28 C18 24 30 24 30 28 V39 Z" fill="#1c120c" stroke="#2c221a" stroke-width="1.4"/>
    <path d="M24 26 C28 30 28 36 24 37 C20 36 20 30 24 26 Z" fill="url(#ig-copper)"/>
    <path d="M24 30 C26 33 26 36 24 36 C22 36 22 33 24 30 Z" fill="#fef08a"/>
  `,
  storage_chest: `
    <rect x="8" y="17" width="32" height="22" rx="3" fill="url(#ig-wood)" stroke="#241408" stroke-width="1.8"/>
    <path d="M8 24 H40" stroke="url(#ig-bronze)" stroke-width="3"/>
    <rect x="20" y="21" width="8" height="8" rx="1.5" fill="url(#ig-gold)" stroke="#2b1908" stroke-width="1.3"/>
    <rect x="13" y="17" width="4" height="22" fill="url(#ig-bronze)" opacity="0.65"/>
    <rect x="31" y="17" width="4" height="22" fill="url(#ig-bronze)" opacity="0.65"/>
  `,
  refuge_house: `
    <path d="M7 23 L24 9 L41 23 Z" fill="url(#ig-crimson)" stroke="#2b140d" stroke-width="1.8" stroke-linejoin="round"/>
    <rect x="11" y="23" width="26" height="16" fill="url(#ig-marble)" stroke="#3b3126" stroke-width="1.6"/>
    <rect x="20" y="28" width="8" height="11" rx="1" fill="url(#ig-wood)" stroke="#241408" stroke-width="1.3"/>
    <rect x="14" y="27" width="4" height="4" fill="#fef08a" stroke="#5c4223" stroke-width="1"/>
    <rect x="30" y="27" width="4" height="4" fill="#fef08a" stroke="#5c4223" stroke-width="1"/>
  `,
  alchemy_tower: `
    <path d="M14 39 L17 17 H31 L34 39 Z" fill="url(#ig-stone)" stroke="#1f1c18" stroke-width="1.6"/>
    <path d="M13 18 L24 6 L35 18 Z" fill="url(#ig-emerald)" stroke="#0f3d23" stroke-width="1.6"/>
    <circle cx="24" cy="26" r="4.2" fill="url(#ig-emerald)" stroke="#0f3d23" stroke-width="1.2"/>
    <circle cx="24" cy="26" r="1.8" fill="#d1fae5"/>
  `,
  private_shipyard: `
    <path d="M9 32 H39 L34 39 H14 Z" fill="url(#ig-wood)" stroke="#241408" stroke-width="1.6"/>
    <path d="M23 10 V32" stroke="#5c3416" stroke-width="2.6"/>
    <path d="M24 12 L36 25 H24 Z" fill="url(#ig-marble)" stroke="#4a4033" stroke-width="1.3"/>
    <path d="M22 15 L13 26 H22 Z" fill="url(#ig-gold)" stroke="#5c3d0d" stroke-width="1.2"/>
  `,
  treasure_vault: `
    <path d="M10 21 C10 11 38 11 38 21 Z" fill="url(#ig-gold)" stroke="#4a3109" stroke-width="1.6"/>
    <rect x="9" y="21" width="30" height="18" fill="url(#ig-marble)" stroke="#3b3126" stroke-width="1.6"/>
    <rect x="19" y="26" width="10" height="13" rx="4" fill="url(#ig-bronze)" stroke="#2b1908" stroke-width="1.4"/>
    <circle cx="24" cy="32" r="2" fill="#fef08a"/>
  `,
  hephaestus_anvil: `
    <path d="M8 20 H38 L33 27 H15 Z" fill="url(#ig-iron)" stroke="#111827" stroke-width="1.8"/>
    <path d="M17 27 H31 L34 38 H14 Z" fill="url(#ig-steel)" stroke="#111827" stroke-width="1.6"/>
    <path d="M24 9 C28 13 28 18 24 19 C20 18 20 13 24 9 Z" fill="url(#ig-copper)"/>
  `,
  hand_craft: `
    <path d="M14 26 V16 C14 14 17 14 17 16 V22 M17 22 V12 C17 10 21 10 21 12 V22 M21 22 V11 C21 9 25 9 25 11 V22 M25 22 V13 C25 11 29 11 29 13 V24 C32 22 35 24 33 28 L29 36 C27 39 24 40 20 40 C16 40 13 37 13 33 V26 Z" fill="#f0c59b" stroke="#2b190d" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M18 27 H26" stroke="#c49468" stroke-width="1.5" stroke-linecap="round"/>
  `,
  pieza_filo_bronce: `
    <path d="M12 34 L27 14 L36 12 L34 22 L20 38 Z" fill="url(#ig-bronze)" stroke="#23150a" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M24 22 L29 25 L26 28" fill="none" stroke="#1c1108" stroke-width="1.6"/>
    <path d="M18 32 L32 16" stroke="rgba(255,240,200,0.5)" stroke-width="1.2"/>
  `,
  pieza_asta_hierro: `
    <path d="M10 38 L32 16" stroke="url(#ig-wood)" stroke-width="4.2" stroke-linecap="round"/>
    <path d="M27 21 L39 9 L36 22 Z" fill="url(#ig-iron)" stroke="#18202c" stroke-width="1.5"/>
    <circle cx="26" cy="22" r="2.2" fill="url(#ig-bronze)"/>
  `,
  pieza_empunadura_espartana: `
    <path d="M13 24 L25 36" stroke="url(#ig-gold)" stroke-width="4.8" stroke-linecap="round"/>
    <path d="M18 31 L10 39" stroke="url(#ig-leather)" stroke-width="4" stroke-linecap="round"/>
    <circle cx="9" cy="40" r="3.4" fill="url(#ig-bronze)" stroke="#241508" stroke-width="1.3"/>
    <path d="M21 26 L34 13 L37 16 L24 29 Z" fill="url(#ig-steel)" stroke="#1b2430" stroke-width="1.4"/>
  `,
  pieza_nucleo_forja: `
    <polygon points="24,6 37,16 33,36 15,36 11,16" fill="url(#ig-mithril)" stroke="#0f2537" stroke-width="1.8"/>
    <polygon points="24,13 31,20 28,31 20,31 17,20" fill="url(#ig-gold)" stroke="#4a2e08" stroke-width="1.2"/>
    <circle cx="24" cy="22" r="3" fill="#fff7cc"/>
  `,
  yelmo_cuero: `
    <path d="M12 28 C12 14 18 9 24 9 C30 9 36 14 36 28 L34 37 L28 33 H20 L14 37 Z" fill="url(#ig-leather)" stroke="#241409" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M16 25 H32" stroke="#c89a5b" stroke-width="2"/>
    <path d="M24 10 V24" stroke="#472710" stroke-width="1.5"/>
  `,
  yelmo_bronce: `
    <path d="M19 6 C25 4 33 7 37 15 L33 17 C29 12 24 10 19 11 Z" fill="url(#ig-crimson)" stroke="#4a0e0e" stroke-width="1.4"/>
    <path d="M12 27 C12 14 17 10 24 10 C31 10 36 14 36 27 L34 39 L27 36 V26 H21 V36 L14 39 Z" fill="url(#ig-bronze)" stroke="#2b1908" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M16 21 H32" stroke="#1e1207" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M24 19 V27" stroke="#5e3711" stroke-width="2"/>
  `,
  brazales_cuero: `
    <rect x="9" y="13" width="12" height="23" rx="3" fill="url(#ig-leather)" stroke="#261408" stroke-width="1.7"/>
    <rect x="27" y="13" width="12" height="23" rx="3" fill="url(#ig-leather)" stroke="#261408" stroke-width="1.7"/>
    <path d="M9 19 H21 M9 28 H21 M27 19 H39 M27 28 H39" stroke="#b88442" stroke-width="2"/>
  `,
  brazales_bronce: `
    <path d="M10 13 H21 L22 36 H9 Z" fill="url(#ig-bronze)" stroke="#2b1908" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M27 13 H38 L39 36 H26 Z" fill="url(#ig-bronze)" stroke="#2b1908" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M10 20 H21 M27 20 H38" stroke="#f5d58c" stroke-width="1.6"/>
    <circle cx="15.5" cy="29" r="1.8" fill="#5e3711"/><circle cx="32.5" cy="29" r="1.8" fill="#5e3711"/>
  `,
  grebas_cuero: `
    <path d="M11 10 H37 L35 38 H26 L24 24 L22 38 H13 Z" fill="url(#ig-leather)" stroke="#241408" stroke-width="1.8" stroke-linejoin="round"/>
    <rect x="11" y="10" width="26" height="5" fill="#4a2912" stroke="#241408" stroke-width="1.2"/>
    <rect x="21" y="10" width="6" height="5" fill="url(#ig-bronze)"/>
  `,
  grebas_bronce: `
    <path d="M11 10 H37 L36 38 H26 L24 23 L22 38 H12 Z" fill="url(#ig-bronze)" stroke="#2b1908" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M12 16 H36" stroke="#4f2f0d" stroke-width="2.2"/>
    <circle cx="17" cy="28" r="3" fill="url(#ig-gold)" stroke="#3d2409" stroke-width="1.1"/>
    <circle cx="31" cy="28" r="3" fill="url(#ig-gold)" stroke="#3d2409" stroke-width="1.1"/>
  `,
  botas_cuero: `
    <path d="M9 12 H19 V31 L22 36 H8 V32 L9 12 Z" fill="url(#ig-leather)" stroke="#241408" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M27 12 H37 V31 L40 36 H26 V32 L27 12 Z" fill="url(#ig-leather)" stroke="#241408" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M9 20 H19 M27 20 H37" stroke="#b88442" stroke-width="1.8"/>
  `,
  botas_bronce: `
    <path d="M9 11 H19 V30 L23 36 H8 V31 L9 11 Z" fill="url(#ig-bronze)" stroke="#2b1908" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M27 11 H37 V30 L41 36 H26 V31 L27 11 Z" fill="url(#ig-bronze)" stroke="#2b1908" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M14 14 V28 M32 14 V28" stroke="#f5d58c" stroke-width="1.5"/>
  `,
  escudo_madera: `
    <circle cx="24" cy="24" r="16" fill="url(#ig-wood)" stroke="url(#ig-iron)" stroke-width="3.2"/>
    <path d="M13 18 H35 M13 30 H35" stroke="#3b200c" stroke-width="1.4"/>
    <circle cx="24" cy="24" r="4.8" fill="url(#ig-iron)" stroke="#1e242e" stroke-width="1.4"/>
  `,
  escudo_bronce: `
    <circle cx="24" cy="24" r="16.5" fill="url(#ig-bronze)" stroke="#5c3610" stroke-width="2.4"/>
    <circle cx="24" cy="24" r="12.5" fill="none" stroke="#f5d58c" stroke-width="1.5" stroke-dasharray="4 2"/>
    <path d="M24 12 L28 24 L24 36 L20 24 Z" fill="url(#ig-gold)" stroke="#4a2e09" stroke-width="1.2"/>
    <circle cx="24" cy="24" r="3.6" fill="#fff2bd" stroke="#5c3610" stroke-width="1.2"/>
  `,
  lanza_primitiva: `
    <path d="M10 38 L32 16" stroke="url(#ig-wood)" stroke-width="3.8" stroke-linecap="round"/>
    <path d="M27 14 L40 8 L34 21 Z" fill="url(#ig-stone)" stroke="#1f1c18" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M26 19 L30 23" stroke="#92400e" stroke-width="2.6" stroke-linecap="round"/>
  `,
  campfire: `
    <path d="M11 35 L37 29 M11 29 L37 35" stroke="url(#ig-wood)" stroke-width="4.4" stroke-linecap="round"/>
    <circle cx="13" cy="37" r="3" fill="url(#ig-stone)" stroke="#24201b" stroke-width="1.2"/>
    <circle cx="24" cy="38.5" r="3.2" fill="url(#ig-stone)" stroke="#24201b" stroke-width="1.2"/>
    <circle cx="35" cy="37" r="3" fill="url(#ig-stone)" stroke="#24201b" stroke-width="1.2"/>
    <path d="M24 9 C32 17 33 27 24 31 C15 27 16 17 24 9 Z" fill="url(#ig-copper)" stroke="#5c2108" stroke-width="1.4"/>
    <path d="M24 16 C28 21 28 28 24 30 C20 28 20 21 24 16 Z" fill="#fef08a"/>
  `,
  recipe_scroll: `
    <path d="M13 10 H35 V37 H13 Z" fill="#f6e7c6" stroke="#4f361a" stroke-width="1.8"/>
    <rect x="10" y="8" width="28" height="5" rx="2.5" fill="url(#ig-gold)" stroke="#4f320d" stroke-width="1.4"/>
    <rect x="10" y="35" width="28" height="5" rx="2.5" fill="url(#ig-gold)" stroke="#4f320d" stroke-width="1.4"/>
    <path d="M17 18 H31 M17 23 H28 M17 28 H24" stroke="#7c562c" stroke-width="1.9" stroke-linecap="round"/>
    <path d="M30 25 L31.6 28.4 L35 29 L32.5 31.3 L33.1 34.8 L30 33 L26.9 34.8 L27.5 31.3 L25 29 L28.4 28.4 Z" fill="url(#ig-gold)" stroke="#7c470b" stroke-width="0.9"/>
  `,
  auto_mine: `
    <path d="M11 22 A13 13 0 0 1 35 16" fill="none" stroke="url(#ig-gold)" stroke-width="3" stroke-linecap="round"/>
    <polygon points="36,11 38,19 30,17" fill="#f5c85b"/>
    <path d="M37 26 A13 13 0 0 1 13 32" fill="none" stroke="url(#ig-emerald)" stroke-width="3" stroke-linecap="round"/>
    <polygon points="12,37 10,29 18,31" fill="#56c286"/>
    <path d="M18 30 L30 18 M21 17 C26 17 30 21 31 27" fill="none" stroke="#f8fafc" stroke-width="2.4" stroke-linecap="round"/>
  `,
  slot_helmet: `<path d="M15 28 C15 16 19 12 24 12 C29 12 33 16 33 28 L31 36 L26 33 V26 H22 V33 L17 36 Z" fill="none" stroke="rgba(182,152,104,0.34)" stroke-width="2"/>`,
  slot_armor: `<path d="M14 12 L19 10 H29 L34 12 L38 19 L33 23 V37 H15 V23 L10 19 Z" fill="none" stroke="rgba(182,152,104,0.34)" stroke-width="2"/>`,
  slot_gauntlets: `<rect x="11" y="15" width="10" height="19" rx="2" fill="none" stroke="rgba(182,152,104,0.34)" stroke-width="2"/><rect x="27" y="15" width="10" height="19" rx="2" fill="none" stroke="rgba(182,152,104,0.34)" stroke-width="2"/>`,
  slot_legs: `<path d="M13 11 H35 L33 37 H26 L24 23 L22 37 H15 Z" fill="none" stroke="rgba(182,152,104,0.34)" stroke-width="2"/>`,
  slot_boots: `<path d="M11 13 H19 V30 L22 35 H10 Z M28 13 H36 V30 L39 35 H27 Z" fill="none" stroke="rgba(182,152,104,0.34)" stroke-width="2"/>`,
  slot_weapon: `<path d="M16 33 L33 12 M13 27 L21 35 M15 34 L10 39" fill="none" stroke="rgba(182,152,104,0.34)" stroke-width="2.2" stroke-linecap="round"/>`,
  slot_shield: `<circle cx="24" cy="24" r="13" fill="none" stroke="rgba(182,152,104,0.34)" stroke-width="2"/><circle cx="24" cy="24" r="3" fill="none" stroke="rgba(182,152,104,0.34)" stroke-width="1.6"/>`
};

// ============================================================================
// Atlas de Íconos 2D HD (Sets Individuales con Auto-Probe + Planillas)
// ============================================================================
const SINGLE_ICON_SPECS = new Map();
const SPRITE_DATA_URLS = Object.create(null);
const RESOLVED_SOURCE_URLS = Object.create(null);
const MISSING_SINGLE_KEYS = new Set();
const ASYNC_ICON_KEYS = new Set();

const SINGLE_EXTS = Object.freeze(['.png', '.webp', '.jpg', '.jpeg']);
const SHEET_EXTS = Object.freeze(['.jpg', '.png', '.webp', '.jpeg']);
const MAX_CONCURRENT_ICON_LOADS = 4;

const DEFAULT_SET_CANDIDATES = Object.freeze({
  helmet: Object.freeze(['helmet', 'casco', 'yelmo']),
  chest: Object.freeze(['chestplate', 'chest', 'armor', 'pechera', 'pecho']),
  gauntlets: Object.freeze(['gauntlet', 'gauntlets', 'gloves', 'guantes', 'guante', 'manos']),
  legs: Object.freeze(['leg_armor', 'legs', 'leg', 'greaves', 'piernas', 'pantalon', 'pantalones']),
  boots: Object.freeze(['boot', 'boots', 'botas', 'bota']),
  shield: Object.freeze(['shield', 'escudo']),
  mace: Object.freeze(['mace', 'weapon', 'maza'])
});

let defsMounted = false;
let sheetsBootstrapped = false;
let cachedOutputMime = null;
let sharedProcessor = null;
const singleLoadStarted = new Set();
const iconLoadQueue = [];
let activeIconLoads = 0;

function enqueueIconTask(taskFn) {
  iconLoadQueue.push(taskFn);
  drainIconQueue();
}

function drainIconQueue() {
  while (activeIconLoads < MAX_CONCURRENT_ICON_LOADS && iconLoadQueue.length > 0) {
    const fn = iconLoadQueue.shift();
    activeIconLoads++;
    Promise.resolve()
      .then(fn)
      .catch(() => {})
      .finally(() => {
        activeIconLoads--;
        drainIconQueue();
      });
  }
}

/**
 * Registra un ícono individual suelto (arma especial, escudo, mascota, ala, etc.)
 * con auto-detección de extensión (.png/.webp/.jpg).
 */
export function registerSingleIcon(key, basePaths) {
  if (!key || !basePaths) return;
  const list = Array.isArray(basePaths) ? basePaths : [basePaths];
  const cleanPaths = Array.from(
    new Set(list.filter(Boolean).map((p) => String(p).replace(/\.(png|webp|jpe?g)$/i, '')))
  );
  if (cleanPaths.length === 0) return;

  SINGLE_ICON_SPECS.set(key, { key, basePaths: cleanPaths });
  ASYNC_ICON_KEYS.add(key);

  if (sheetsBootstrapped && typeof document !== 'undefined') {
    preloadSingleIcon(key);
  }
}

/**
 * Registra los 7 íconos de cualquier set de armadura para carga automática.
 * Prioriza `<prefijo>_<slot>` (ej. `vh_helmet.png`) seguido del nombre canónico
 * (`helmet.png`) para evitar peticiones 404 innecesarias.
 */
export function registerArmorSetIcons(prefix, baseDir, customCandidates = null, options = {}) {
  const dir = String(baseDir || '').replace(/\/+$/, '');
  const map = customCandidates || DEFAULT_SET_CANDIDATES;
  const preferPrefixed = options.preferPrefixed !== false;

  for (const [suffix, names] of Object.entries(map)) {
    const key = `${prefix}_${suffix}`;
    const ordered = preferPrefixed ? [key, ...(names || [])] : [...(names || []), key];
    const stems = Array.from(new Set(ordered));
    registerSingleIcon(key, stems.map((s) => `${dir}/${s}`));
  }
}

// Set 001 — Guardia de la Llanura (archivos canónicos sin prefijo: helmet.png, chestplate.png, etc.)
registerArmorSetIcons('gl', './assets/icons/sets/guardia_llanura', null, { preferPrefixed: false });

// Set 002 — Vanguardia de Hierro (archivos con prefijo vh_*.png)
registerArmorSetIcons('vh', './assets/icons/sets/vanguardia_hierro', {
  helmet: ['helmet', 'casco', 'yelmo'],
  chest: ['chestplate', 'chest', 'armor', 'pechera', 'pecho'],
  gauntlets: ['gauntlet', 'gauntlets', 'vh_gauntlet', 'gloves', 'guantes', 'guante', 'manos'],
  legs: ['leg_armor', 'legs', 'leg', 'greaves', 'piernas', 'pantalon', 'pantalones'],
  boots: ['boot', 'boots', 'vh_boot', 'botas', 'bota'],
  shield: ['shield', 'escudo'],
  sword: ['sword', 'weapon', 'espada']
});

const SPRITE_SHEETS = Object.freeze([
  {
    basePath: './assets/icons/sheets/sheet_tools',
    exts: SHEET_EXTS,
    cols: 6,
    rows: 4,
    map: [
      ['tool_axe_1', 'tool_axe_2', 'tool_axe_3', 'tool_axe_4', 'tool_axe_5', 'tool_axe_6'],
      ['tool_pickaxe_1', 'tool_pickaxe_2', 'tool_pickaxe_3', 'tool_pickaxe_4', 'tool_pickaxe_5', 'tool_pickaxe_6'],
      ['tool_hoe_1', 'tool_hoe_2', 'tool_hoe_3', 'tool_hoe_4', 'tool_hoe_5', 'tool_hoe_6'],
      ['tool_rod_1', 'tool_rod_2', 'tool_rod_3', 'tool_rod_4', 'tool_rod_5', 'tool_rod_6']
    ],
    aliases: {
      tool_axe: 'tool_axe_1',
      tool_pickaxe: 'tool_pickaxe_1',
      pico_madera: 'tool_pickaxe_1',
      tool_hoe: 'tool_hoe_1',
      tool_rod: 'tool_rod_1'
    }
  },
  {
    basePath: './assets/icons/sheets/sheet_materials',
    exts: SHEET_EXTS,
    cols: 6,
    rows: 4,
    map: [
      ['roble', 'pino', 'tablon_noble', 'caoba', 'ebano', 'piedra'],
      ['bloque_marmol', 'carbon', 'cobre', 'hierro', 'plata', 'oro_mineral'],
      ['mitril', 'cobre_refinado', 'hierro_refinado', 'plata_refinada', 'oro_refinado', 'oricalco_refinado'],
      ['lingote_bronce', 'lingote_hierro', 'lingote_plata', 'lingote_acero', 'lingote_oro', 'lingote_oricalco']
    ]
  },
  {
    basePath: './assets/icons/sheets/sheet_gems_loot',
    exts: SHEET_EXTS,
    cols: 6,
    rows: 4,
    map: [
      ['rubi', 'resina_ambar', 'gema_verde', 'perla', 'gold_coin', 'recipe_scroll'],
      ['pan_dorado', 'pocion_ambrosia', 'elixir_vigor', 'nectar_olimpo', 'trigo', 'hierba_olimpo'],
      ['sardina', 'atun', 'langosta', 'piel_jabali', 'colmillo_jabali', 'cuero_curtido'],
      ['cuerno_satiro', 'hueso_antiguo', 'nucleo_obsidiana', 'amuleto_colmillo', 'anillo_rubi', 'talisman_titan']
    ],
    aliases: {
      esmeralda: 'gema_verde',
      quest_scroll: 'recipe_scroll'
    }
  },
  {
    basePath: './assets/icons/sheets/sheet_buildings',
    exts: SHEET_EXTS,
    cols: 4,
    rows: 3,
    map: [
      ['campfire', 'workbench', 'furnace', 'storage_chest'],
      ['farm_terrace', 'refuge_house', 'healing_shrine', 'alchemy_tower'],
      ['private_shipyard', 'treasure_vault', 'hephaestus_anvil', 'bronze_brazier']
    ],
    aliases: {
      sail_ship: 'private_shipyard',
      craft_anvil: 'hephaestus_anvil',
      build_temple: 'healing_shrine',
      stone_cottage: 'refuge_house'
    }
  }
]);

for (let s = 0; s < SPRITE_SHEETS.length; s++) {
  const sh = SPRITE_SHEETS[s];
  for (let r = 0; r < sh.map.length; r++) {
    const row = sh.map[r];
    for (let c = 0; c < row.length; c++) {
      if (row[c]) ASYNC_ICON_KEYS.add(row[c]);
    }
  }
  if (sh.aliases) {
    for (const alias of Object.keys(sh.aliases)) ASYNC_ICON_KEYS.add(alias);
  }
}

function getBestOutputMime() {
  if (cachedOutputMime) return cachedOutputMime;
  try {
    const probe = document.createElement('canvas');
    probe.width = 2;
    probe.height = 2;
    const test = probe.toDataURL('image/webp');
    cachedOutputMime = test.startsWith('data:image/webp') ? 'image/webp' : 'image/png';
  } catch {
    cachedOutputMime = 'image/png';
  }
  return cachedOutputMime;
}

export function ensureIconDefs() {
  if (defsMounted || typeof document === 'undefined') return;
  if (document.getElementById('merc-svg-defs')) {
    defsMounted = true;
    return;
  }
  const holder = document.createElement('div');
  holder.style.cssText = 'position:fixed;width:0;height:0;overflow:hidden;pointer-events:none;';
  holder.innerHTML = `<svg id="merc-svg-defs" width="0" height="0" aria-hidden="true">${SVG_DEFS}</svg>`;
  document.body.prepend(holder);
  defsMounted = true;
}

/**
 * Prueba extensión en el bucle externo (primero todos los .png, luego .webp, .jpg)
 * para resolver nombres reales al primer intento sin inundar el servidor con 404.
 */
function loadImageWithFallback(basePaths, exts = SHEET_EXTS) {
  const paths = Array.isArray(basePaths) ? basePaths : [basePaths];
  const candidates = [];
  for (let j = 0; j < exts.length; j++) {
    for (let i = 0; i < paths.length; i++) {
      candidates.push(`${paths[i]}${exts[j]}`);
    }
  }

  return new Promise((resolve) => {
    let idx = 0;
    const tryNext = () => {
      if (idx >= candidates.length) return resolve(null);
      const url = candidates[idx++];
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.decoding = 'async';
      img.onload = () => {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          resolve({ img, url });
        } else {
          tryNext();
        }
      };
      img.onerror = tryNext;
      img.src = url;
    };
    tryNext();
  });
}

function createImageProcessor(outSize = 128) {
  const tmp = document.createElement('canvas');
  const ctx = tmp.getContext('2d', { willReadFrequently: true });
  const out = document.createElement('canvas');
  out.width = outSize;
  out.height = outSize;
  const octx = out.getContext('2d');
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';

  let visited = new Uint8Array(0);
  let queue = new Int32Array(0);
  const mime = getBestOutputMime();

  const ensureBuffers = (totalPixels) => {
    if (visited.length < totalPixels) {
      visited = new Uint8Array(totalPixels);
      queue = new Int32Array(totalPixels);
    }
  };

  return (img, sx, sy, sw, sh, fallbackSrc = null) => {
    const safeW = Math.max(1, Math.floor(sw));
    const safeH = Math.max(1, Math.floor(sh));

    if (tmp.width !== safeW || tmp.height !== safeH) {
      tmp.width = safeW;
      tmp.height = safeH;
    } else {
      ctx.clearRect(0, 0, safeW, safeH);
    }

    ctx.drawImage(img, sx, sy, safeW, safeH, 0, 0, safeW, safeH);

    let imgData;
    try {
      imgData = ctx.getImageData(0, 0, safeW, safeH);
    } catch {
      return fallbackSrc;
    }

    const d = imgData.data;
    const total = safeW * safeH;
    ensureBuffers(total);

    const mx = Math.min(2, Math.floor((safeW - 1) / 2));
    const my = Math.min(2, Math.floor((safeH - 1) / 2));
    const corners = [
      (my * safeW + mx) * 4,
      (my * safeW + (safeW - 1 - mx)) * 4,
      ((safeH - 1 - my) * safeW + mx) * 4,
      ((safeH - 1 - my) * safeW + (safeW - 1 - mx)) * 4
    ];

    let transparentCorners = 0;
    const opaqueCorners = [];
    for (let i = 0; i < 4; i++) {
      const o = corners[i];
      if (d[o + 3] < 40) {
        transparentCorners++;
      } else {
        opaqueCorners.push([d[o], d[o + 1], d[o + 2]]);
      }
    }

    // Detectar fondo sólido uniforme (blanco puro o gris cálido estudio de Meshy)
    let bgR = 255;
    let bgG = 255;
    let bgB = 255;
    let shouldStripBg = false;
    let bgTolerance = 32;

    if (transparentCorners < 3 && opaqueCorners.length >= 2) {
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let neutralCount = 0;

      for (let i = 0; i < opaqueCorners.length; i++) {
        const [r, g, b] = opaqueCorners[i];
        const maxC = r > g ? (r > b ? r : b) : (g > b ? g : b);
        const minC = r < g ? (r < b ? r : b) : (g < b ? g : b);
        const lum = (r + g + b) / 3;
        if (lum >= 85 && maxC - minC <= 36) {
          sumR += r;
          sumG += g;
          sumB += b;
          neutralCount++;
        }
      }

      if (neutralCount >= 2) {
        bgR = Math.round(sumR / neutralCount);
        bgG = Math.round(sumG / neutralCount);
        bgB = Math.round(sumB / neutralCount);

        let agreeCount = 0;
        for (let i = 0; i < opaqueCorners.length; i++) {
          const [r, g, b] = opaqueCorners[i];
          const diff = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
          if (diff <= 60) agreeCount++;
        }

        const isVeryBright = (bgR + bgG + bgB) / 3 >= 218;
        if (agreeCount >= 3 || (isVeryBright && agreeCount >= 2)) {
          shouldStripBg = true;
          bgTolerance = isVeryBright ? 38 : 32;
        }
      }
    }

    if (shouldStripBg) {
      const isBgPixel = (o) => {
        if (d[o + 3] < 25) return true;
        const r = d[o];
        const g = d[o + 1];
        const b = d[o + 2];
        const maxC = r > g ? (r > b ? r : b) : (g > b ? g : b);
        const minC = r < g ? (r < b ? r : b) : (g < b ? g : b);
        if (maxC - minC > 36) return false;
        const dr = Math.abs(r - bgR);
        const dg = Math.abs(g - bgG);
        const db = Math.abs(b - bgB);
        return dr <= bgTolerance && dg <= bgTolerance && db <= bgTolerance;
      };

      visited.fill(0, 0, total);
      let head = 0;
      let tail = 0;

      const pushIfBg = (x, y) => {
        const p = y * safeW + x;
        if (visited[p]) return;
        if (isBgPixel(p * 4)) {
          visited[p] = 1;
          queue[tail++] = p;
        }
      };

      for (let x = 0; x < safeW; x++) {
        pushIfBg(x, 0);
        pushIfBg(x, safeH - 1);
      }
      for (let y = 1; y < safeH - 1; y++) {
        pushIfBg(0, y);
        pushIfBg(safeW - 1, y);
      }

      while (head < tail) {
        const p = queue[head++];
        d[p * 4 + 3] = 0;
        const x = p % safeW;
        const y = (p - x) / safeW;
        if (x > 0) pushIfBg(x - 1, y);
        if (x < safeW - 1) pushIfBg(x + 1, y);
        if (y > 0) pushIfBg(x, y - 1);
        if (y < safeH - 1) pushIfBg(x, y + 1);
      }

      // Anti-halo 1px en el contorno contra el color de fondo real muestreado
      const haloLimit = bgTolerance + 30;
      for (let y = 1; y < safeH - 1; y++) {
        const rowOff = y * safeW;
        for (let x = 1; x < safeW - 1; x++) {
          const p = rowOff + x;
          if (visited[p]) continue;
          if (visited[p - 1] || visited[p + 1] || visited[p - safeW] || visited[p + safeW]) {
            const o = p * 4;
            const r = d[o];
            const g = d[o + 1];
            const b = d[o + 2];
            const sat = Math.max(r, g, b) - Math.min(r, g, b);
            const dist = (Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB)) / 3;
            if (sat < 38 && dist < haloLimit) {
              const ratio = Math.max(
                0,
                Math.min(1, (dist - bgTolerance * 0.45) / (haloLimit - bgTolerance * 0.45))
              );
              d[o + 3] = Math.round(d[o + 3] * ratio);
            }
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);
    }

    // Auto-recorte por bounding box real y centrado proporcional en outSize×outSize
    let minX = safeW;
    let minY = safeH;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < safeH; y++) {
      const rowOff = y * safeW;
      for (let x = 0; x < safeW; x++) {
        if (d[(rowOff + x) * 4 + 3] > 24) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX <= minX || maxY <= minY) return fallbackSrc;

    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    const pad = Math.round(outSize * 0.05);
    const avail = outSize - pad * 2;
    const scale = Math.min(avail / bw, avail / bh);
    const dw = Math.max(1, Math.round(bw * scale));
    const dh = Math.max(1, Math.round(bh * scale));
    const dx = Math.round((outSize - dw) / 2);
    const dy = Math.round((outSize - dh) / 2);

    octx.clearRect(0, 0, outSize, outSize);
    octx.drawImage(tmp, minX, minY, bw, bh, dx, dy, dw, dh);
    try {
      return mime === 'image/webp' ? out.toDataURL('image/webp', 0.92) : out.toDataURL('image/png');
    } catch {
      return fallbackSrc;
    }
  };
}

function getSharedProcessor() {
  if (!sharedProcessor) {
    sharedProcessor = createImageProcessor(128);
  }
  return sharedProcessor;
}

function buildImgElementFromSvg(el, url, key) {
  const size = Number(el.dataset.spriteSize || 24);
  const img = document.createElement('img');
  img.className = el.getAttribute('class') || 'game-icon';
  img.src = url;
  img.width = size;
  img.height = size;
  img.alt = '';
  img.draggable = false;
  img.decoding = 'async';
  img.dataset.spriteKey = key;
  img.style.cssText = `width:${size}px;height:${size}px;object-fit:contain;display:inline-block;vertical-align:middle;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.75))`;
  return img;
}

function upgradeMountedSprites(onlyKey = null) {
  if (typeof document === 'undefined') return;
  const selector = onlyKey
    ? `svg[data-sprite-key="${escapeSelectorVal(onlyKey)}"]`
    : 'svg[data-sprite-key]';
  const nodes = document.querySelectorAll(selector);
  for (let i = 0; i < nodes.length; i++) {
    const el = nodes[i];
    const key = el.dataset.spriteKey;
    const url = SPRITE_DATA_URLS[key];
    if (!url) continue;
    el.replaceWith(buildImgElementFromSvg(el, url, key));
  }
}

function preloadSingleIcon(key) {
  if (singleLoadStarted.has(key)) return;
  const spec = SINGLE_ICON_SPECS.get(key);
  if (!spec) return;
  singleLoadStarted.add(key);

  enqueueIconTask(async () => {
    const hit = await loadImageWithFallback(spec.basePaths, SINGLE_EXTS);
    if (!hit) {
      MISSING_SINGLE_KEYS.add(key);
      console.info(
        `[Icons] Falta imagen HD para "${key}" (usando SVG). Guardá "${spec.basePaths[0]}.png".`
      );
      return;
    }
    const processImage = getSharedProcessor();
    const processed = processImage(
      hit.img,
      0,
      0,
      hit.img.naturalWidth,
      hit.img.naturalHeight,
      hit.url
    );
    SPRITE_DATA_URLS[key] = processed || hit.url;
    RESOLVED_SOURCE_URLS[key] = hit.url;
    MISSING_SINGLE_KEYS.delete(key);
    upgradeMountedSprites(key);
  });
}

export function preloadIconSheets() {
  if (typeof document === 'undefined') return;

  for (const key of SINGLE_ICON_SPECS.keys()) {
    preloadSingleIcon(key);
  }

  if (sheetsBootstrapped) return;
  sheetsBootstrapped = true;

  for (let s = 0; s < SPRITE_SHEETS.length; s++) {
    const sheet = SPRITE_SHEETS[s];
    enqueueIconTask(async () => {
      const hit = await loadImageWithFallback(sheet.basePath, sheet.exts || SHEET_EXTS);
      if (!hit || !hit.img.naturalWidth || !hit.img.naturalHeight) return;

      const { img } = hit;
      const cellW = img.naturalWidth / sheet.cols;
      const cellH = img.naturalHeight / sheet.rows;
      const sliceCell = getSharedProcessor();

      for (let r = 0; r < sheet.rows; r++) {
        const rowKeys = sheet.map[r];
        if (!rowKeys) continue;
        const sy = Math.floor(r * cellH);
        const sh = Math.floor((r + 1) * cellH) - sy;
        for (let c = 0; c < sheet.cols; c++) {
          const key = rowKeys[c];
          if (!key) continue;
          const sx = Math.floor(c * cellW);
          const sw = Math.floor((c + 1) * cellW) - sx;
          const url = sliceCell(img, sx, sy, sw, sh, null);
          if (url) SPRITE_DATA_URLS[key] = url;
        }
      }

      if (sheet.aliases) {
        for (const [alias, target] of Object.entries(sheet.aliases)) {
          if (SPRITE_DATA_URLS[target]) {
            SPRITE_DATA_URLS[alias] = SPRITE_DATA_URLS[target];
          }
        }
      }

      upgradeMountedSprites();
    });
  }
}

export function getIconUrl(iconKey) {
  if (typeof iconKey !== 'string' || !iconKey) return null;
  const baseKey = iconKey.replace(/_[1-6]$/, '');
  return SPRITE_DATA_URLS[iconKey] || SPRITE_DATA_URLS[baseKey] || null;
}

export function getIconLoadReport() {
  return {
    loadedSingle: { ...RESOLVED_SOURCE_URLS },
    missingSingle: Array.from(MISSING_SINGLE_KEYS)
  };
}

export function toolIconKey(toolKey, level = 1) {
  const lv = Math.max(1, Math.min(6, Math.floor(Number(level) || 1)));
  return `tool_${toolKey}_${lv}`;
}

export function iconHTML(iconKey, size = 24, className = '') {
  preloadIconSheets();

  const rawKey = typeof iconKey === 'string' ? iconKey : '';
  const baseKey = rawKey.replace(/_[1-6]$/, '');
  const imgSrc = SPRITE_DATA_URLS[rawKey] || SPRITE_DATA_URLS[baseKey];
  const safeClass = escapeAttr(className);
  const safeSize = Math.max(8, Math.round(Number(size) || 24));

  if (imgSrc) {
    return `<img class="game-icon ${safeClass}" src="${escapeAttr(imgSrc)}" data-sprite-key="${escapeAttr(rawKey)}" width="${safeSize}" height="${safeSize}" alt="" draggable="false" decoding="async" style="width:${safeSize}px;height:${safeSize}px;object-fit:contain;display:inline-block;vertical-align:middle;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.75))" />`;
  }

  ensureIconDefs();
  const body = ICONS[rawKey] || ICONS[baseKey] || ICONS.gold_coin;
  const pendingKey = ASYNC_ICON_KEYS.has(rawKey)
    ? rawKey
    : ASYNC_ICON_KEYS.has(baseKey)
      ? baseKey
      : '';
  const pendingAttr = pendingKey
    ? ` data-sprite-key="${escapeAttr(pendingKey)}" data-sprite-size="${safeSize}"`
    : '';
  return `<svg class="game-icon ${safeClass}"${pendingAttr} width="${safeSize}" height="${safeSize}" viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`;
}

export function mountStaticIcons() {
  ensureIconDefs();
  preloadIconSheets();
  const nodes = document.querySelectorAll('[data-icon]');
  for (let i = 0; i < nodes.length; i++) {
    const el = nodes[i];
    const key = el.dataset.icon;
    const size = Number(el.dataset.size || 22);
    el.innerHTML = iconHTML(key, size);
  }
}
