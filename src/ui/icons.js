// ============================================================================
// Mercadere — Ultra-Lightweight Illustrated Vector RPG Icon Atlas (< 30 KB)
// Zero emojis: every coin, wood log, ore nugget, sword, potion, and building
// renders as crisp, shaded, resolution-independent vector game art.
// ============================================================================

const SVG_DEFS = `
<defs>
  <linearGradient id="ig-gold" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#fff4b8"/><stop offset="40%" stop-color="#f5c84c"/><stop offset="100%" stop-color="#9e6712"/>
  </linearGradient>
  <linearGradient id="ig-bronze" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#f2c480"/><stop offset="50%" stop-color="#b87833"/><stop offset="100%" stop-color="#5e3711"/>
  </linearGradient>
  <linearGradient id="ig-steel" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="#cbd5e1"/><stop offset="100%" stop-color="#475569"/>
  </linearGradient>
  <linearGradient id="ig-iron" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#d6dde6"/><stop offset="50%" stop-color="#7c8796"/><stop offset="100%" stop-color="#333b47"/>
  </linearGradient>
  <linearGradient id="ig-copper" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#ffbe8a"/><stop offset="50%" stop-color="#d96b27"/><stop offset="100%" stop-color="#6e2e0c"/>
  </linearGradient>
  <linearGradient id="ig-mithril" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#e0fbff"/><stop offset="45%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0369a1"/>
  </linearGradient>
  <linearGradient id="ig-ruby" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#ffb3b3"/><stop offset="45%" stop-color="#e11d48"/><stop offset="100%" stop-color="#700b24"/>
  </linearGradient>
  <linearGradient id="ig-wood" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#a86d3b"/><stop offset="55%" stop-color="#754520"/><stop offset="100%" stop-color="#45240d"/>
  </linearGradient>
  <linearGradient id="ig-cedar" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#c96b38"/><stop offset="55%" stop-color="#8c3c19"/><stop offset="100%" stop-color="#4f1e0a"/>
  </linearGradient>
  <linearGradient id="ig-ebony" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#6b4d7d"/><stop offset="50%" stop-color="#362442"/><stop offset="100%" stop-color="#191021"/>
  </linearGradient>
  <linearGradient id="ig-stone" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#e6dfd2"/><stop offset="55%" stop-color="#9e9585"/><stop offset="100%" stop-color="#575045"/>
  </linearGradient>
  <linearGradient id="ig-marble" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#fffdf8"/><stop offset="60%" stop-color="#ded5c3"/><stop offset="100%" stop-color="#9e9481"/>
  </linearGradient>
  <linearGradient id="ig-crimson" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#ff6b61"/><stop offset="55%" stop-color="#c92a2a"/><stop offset="100%" stop-color="#6e1111"/>
  </linearGradient>
  <linearGradient id="ig-emerald" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#9be8b8"/><stop offset="50%" stop-color="#2f9e60"/><stop offset="100%" stop-color="#155733"/>
  </linearGradient>
  <linearGradient id="ig-leather" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#b87c4b"/><stop offset="55%" stop-color="#7c4924"/><stop offset="100%" stop-color="#45250f"/>
  </linearGradient>
</defs>`;

function logPile(barkGrad, cutColor, accent = '') {
  return `
    <!-- Bottom left log -->
    <rect x="6" y="25" width="24" height="11" rx="4" fill="url(#${barkGrad})" stroke="#261408" stroke-width="1.6"/>
    <ellipse cx="29" cy="30.5" rx="4.2" ry="5.5" fill="${cutColor}" stroke="#261408" stroke-width="1.4"/>
    <ellipse cx="29" cy="30.5" rx="2" ry="2.8" fill="none" stroke="#6e421f" stroke-width="0.9"/>
    <!-- Bottom right log -->
    <rect x="16" y="27" width="24" height="11" rx="4" fill="url(#${barkGrad})" stroke="#261408" stroke-width="1.6"/>
    <ellipse cx="39" cy="32.5" rx="4.2" ry="5.5" fill="${cutColor}" stroke="#261408" stroke-width="1.4"/>
    <ellipse cx="39" cy="32.5" rx="2" ry="2.8" fill="none" stroke="#6e421f" stroke-width="0.9"/>
    <!-- Top stacked log -->
    <rect x="11" y="15" width="25" height="12" rx="4.5" fill="url(#${barkGrad})" stroke="#261408" stroke-width="1.6"/>
    <path d="M14 19 H30 M16 23 H28" stroke="rgba(255,235,205,0.2)" stroke-width="1.2" stroke-linecap="round"/>
    <ellipse cx="35" cy="21" rx="4.5" ry="6" fill="${cutColor}" stroke="#261408" stroke-width="1.4"/>
    <ellipse cx="35" cy="21" rx="2.3" ry="3.2" fill="none" stroke="#6e421f" stroke-width="1"/>
    <circle cx="35" cy="21" r="0.9" fill="#5c3314"/>
    ${accent}
  `;
}

function oreChunk(rockTone, veinGrad, sparkleColor = '#fff7cc') {
  return `
    <path d="M8 34 L12 16 L24 9 L38 15 L42 32 L32 40 L15 39 Z" fill="${rockTone}" stroke="#1c1815" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M12 16 L24 9 L28 22 L15 26 Z" fill="rgba(255,255,255,0.14)"/>
    <path d="M24 9 L38 15 L42 32 L28 22 Z" fill="rgba(0,0,0,0.22)"/>
    <!-- Embedded faceted ore veins -->
    <path d="M14 21 L20 14 L25 18 L21 25 Z" fill="url(#${veinGrad})" stroke="#241a0d" stroke-width="1.2"/>
    <path d="M27 24 L35 19 L38 27 L31 32 Z" fill="url(#${veinGrad})" stroke="#241a0d" stroke-width="1.2"/>
    <path d="M16 32 L24 28 L27 35 L19 37 Z" fill="url(#${veinGrad})" stroke="#241a0d" stroke-width="1.1"/>
    <!-- Specular glint star -->
    <path d="M20 12 L21 15 L24 16 L21 17 L20 20 L19 17 L16 16 L19 15 Z" fill="${sparkleColor}"/>
  `;
}

function ingotBar(grad, highlight = 'rgba(255,255,255,0.5)') {
  return `
    <path d="M7 30 L14 15 H34 L41 30 Z" fill="url(#${grad})" stroke="#1f1710" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M14 15 L17 20 H31 L34 15 Z" fill="${highlight}"/>
    <path d="M7 30 L14 35 H34 L41 30 Z" fill="rgba(0,0,0,0.34)" stroke="#1f1710" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M15 24 H33" stroke="rgba(255,255,255,0.28)" stroke-width="1.4" stroke-linecap="round"/>
  `;
}

function refinedMetalBloom(grad, glint = '#fff4c2') {
  return `
    <ellipse cx="24" cy="31" rx="15" ry="7.5" fill="rgba(0,0,0,0.35)"/>
    <path d="M10 29 C10 18 16 12 24 12 C32 12 38 18 38 29 C34 35 14 35 10 29 Z" fill="url(#${grad})" stroke="#201812" stroke-width="1.8"/>
    <path d="M14 23 C17 17 24 15 31 18" fill="none" stroke="rgba(255,255,255,0.52)" stroke-width="2.1" stroke-linecap="round"/>
    <circle cx="31" cy="24" r="2.2" fill="${glint}" opacity="0.8"/>
    <path d="M16 10 L17 13 L20 14 L17 15 L16 18 L15 15 L12 14 L15 13 Z" fill="${glint}"/>
  `;
}

function potionBottle(liquidGrad, glow = '#fff') {
  return `
    <rect x="20" y="7" width="8" height="5" rx="1.5" fill="#9c6434" stroke="#24160b" stroke-width="1.4"/>
    <path d="M18 12 H30 V16 L28 19 C35 22 37 29 34 36 C32 40 28 41 24 41 C20 41 16 40 14 36 C11 29 13 22 20 19 L18 16 Z" fill="rgba(220,238,248,0.24)" stroke="#231c17" stroke-width="1.8"/>
    <path d="M16 27 C17 24 31 24 32 27 C34 32 32 39 24 39 C16 39 14 32 16 27 Z" fill="url(#${liquidGrad})"/>
    <ellipse cx="24" cy="27" rx="8" ry="2.2" fill="${glow}" opacity="0.55"/>
    <path d="M18 25 C16 29 17 34 19 36" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.55"/>
  `;
}

function swordIcon(bladeGrad, guardGrad, curved = false) {
  const blade = curved
    ? `<path d="M13 33 L29 14 C33 9 37 7 40 8 C39 13 36 18 31 23 L17 36 Z" fill="url(#${bladeGrad})" stroke="#1c1917" stroke-width="1.6"/>`
    : `<path d="M14 32 L34 10 L40 8 L38 14 L18 36 Z" fill="url(#${bladeGrad})" stroke="#1c1917" stroke-width="1.6"/>`;
  return `
    ${blade}
    <path d="M18 32 L36 12" stroke="rgba(255,255,255,0.55)" stroke-width="1.3"/>
    <path d="M10 27 L21 38" stroke="url(#${guardGrad})" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M14 34 L8 40" stroke="#5c3416" stroke-width="3.6" stroke-linecap="round"/>
    <circle cx="8" cy="40" r="2.8" fill="url(#ig-gold)" stroke="#241608" stroke-width="1.2"/>
  `;
}

function armorIcon(bodyGrad, trimGrad) {
  return `
    <path d="M14 11 L20 9 H28 L34 11 L39 19 L34 23 L32 20 L33 38 C28 41 20 41 15 38 L16 20 L14 23 L9 19 Z" fill="url(#${bodyGrad})" stroke="#1c1610" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M20 9 Q24 14 28 9" fill="none" stroke="url(#${trimGrad})" stroke-width="2.4"/>
    <path d="M17 22 Q24 26 31 22 M17 29 H31" fill="none" stroke="url(#${trimGrad})" stroke-width="2"/>
    <circle cx="14" cy="15" r="3" fill="url(#${trimGrad})" stroke="#1c1610" stroke-width="1"/>
    <circle cx="34" cy="15" r="3" fill="url(#${trimGrad})" stroke="#1c1610" stroke-width="1"/>
  `;
}

const ICONS = {
  // ---- UI & HUD ICONS ----
  gold_coin: `
    <circle cx="24" cy="24" r="17" fill="url(#ig-gold)" stroke="#5c3808" stroke-width="2.2"/>
    <circle cx="24" cy="24" r="13" fill="none" stroke="#fff2b0" stroke-width="1.4" stroke-dasharray="3 2"/>
    <circle cx="24" cy="24" r="10.5" fill="rgba(168,112,18,0.28)"/>
    <path d="M24 15 L26.6 20.5 L32.5 21.2 L28.2 25.2 L29.4 31 L24 28 L18.6 31 L19.8 25.2 L15.5 21.2 L21.4 20.5 Z" fill="#fff3ba" stroke="#85510b" stroke-width="1"/>
    <path d="M14 15 A14 14 0 0 1 28 11" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" opacity="0.65" fill="none"/>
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
    <path d="M8 21 H38 C38 26 34 28 30 28 H28 L32 37 H14 L18 28 H14 C10 28 8 25 8 21 Z" fill="url(#ig-iron)" stroke="#181c24" stroke-width="1.8"/>
    <path d="M10 21 H36" stroke="#e2e8f0" stroke-width="2"/>
    <path d="M21 17 L32 8 L36 12 L25 21 Z" fill="url(#ig-bronze)" stroke="#2b1908" stroke-width="1.4"/>
    <circle cx="14" cy="14" r="2" fill="#f5c84c"/><circle cx="19" cy="10" r="1.5" fill="#fb923c"/>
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
    <circle cx="33" cy="17" r="2" fill="#fff4b8"/><circle cx="37" cy="23" r="1.4" fill="#fff4b8"/>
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

  // ---- WOODS ----
  roble: logPile('ig-wood', '#dfbd8c'),
  pino: logPile('ig-wood', '#f2d9b1', '<path d="M11 17 Q14 9 20 12 Q16 18 11 17 Z" fill="url(#ig-emerald)"/>'),
  caoba: logPile('ig-cedar', '#eba97a'),
  ebano: logPile('ig-ebony', '#b395c4', '<circle cx="18" cy="19" r="1.6" fill="#e0b3ff"/>'),
  resina_ambar: `
    <path d="M24 8 C33 17 37 25 35 33 C33 39 28 41 24 41 C20 41 15 39 13 33 C11 25 15 17 24 8 Z" fill="url(#ig-gold)" stroke="#613308" stroke-width="1.8"/>
    <ellipse cx="20" cy="24" rx="3.5" ry="6" fill="#fff7cc" opacity="0.55" transform="rotate(-18 20 24)"/>
  `,

  // ---- ORES & GEMS ----
  piedra: `
    <path d="M9 33 L13 17 L25 11 L37 16 L40 32 L30 39 L15 38 Z" fill="url(#ig-stone)" stroke="#24201b" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M13 17 L25 11 L29 24 L17 27 Z" fill="rgba(255,255,255,0.22)"/>
    <path d="M16 29 L29 24 L35 33" fill="none" stroke="rgba(36,30,24,0.4)" stroke-width="1.5"/>
  `,
  carbon: oreChunk('#242226', 'ig-iron', '#94a3b8'),
  cobre: oreChunk('#4a433d', 'ig-copper', '#ffd7b3'),
  hierro: oreChunk('#3e434d', 'ig-iron', '#e2e8f0'),
  plata: oreChunk('#454c57', 'ig-steel', '#ffffff'),
  oro_mineral: oreChunk('#3f3a34', 'ig-gold', '#fff9d6'),
  rubi: `
    <polygon points="24,7 37,17 33,38 15,38 11,17" fill="url(#ig-ruby)" stroke="#3d0815" stroke-width="1.8"/>
    <polygon points="24,13 31,19 28,32 20,32 17,19" fill="rgba(255,205,215,0.45)"/>
    <path d="M24 7 V13 M37 17 L31 19 M11 17 L17 19" stroke="rgba(255,255,255,0.5)" stroke-width="1.2"/>
  `,
  mitril: `
    <polygon points="24,6 32,20 28,40 20,40 16,20" fill="url(#ig-mithril)" stroke="#082f49" stroke-width="1.6"/>
    <polygon points="15,17 20,25 18,39 11,36 10,24" fill="url(#ig-mithril)" stroke="#082f49" stroke-width="1.4"/>
    <polygon points="33,16 39,23 37,37 30,39 29,25" fill="url(#ig-mithril)" stroke="#082f49" stroke-width="1.4"/>
    <path d="M24 9 L26 20 L24 34" stroke="#ffffff" stroke-width="1.6" opacity="0.7" fill="none"/>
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
  perla: `
    <path d="M8 29 C8 16 16 11 24 11 C32 11 40 16 40 29 C34 36 14 36 8 29 Z" fill="#d9c4b0" stroke="#4a372a" stroke-width="1.7"/>
    <path d="M12 29 C16 22 32 22 36 29 C30 35 18 35 12 29 Z" fill="#8f6356"/>
    <circle cx="24" cy="25" r="7.5" fill="url(#ig-marble)" stroke="#6b5c4d" stroke-width="1.2"/>
    <circle cx="21.5" cy="22.5" r="2.5" fill="#ffffff"/>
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
    <rect x="7" y="13" width="34" height="10" rx="2" fill="url(#ig-wood)" stroke="#261408" stroke-width="1.6"/>
    <rect x="7" y="25" width="34" height="10" rx="2" fill="url(#ig-cedar)" stroke="#261408" stroke-width="1.6"/>
    <path d="M11 18 H37 M11 30 H37" stroke="rgba(255,226,182,0.35)" stroke-width="1.4"/>
    <circle cx="11" cy="18" r="1.4" fill="#d4d4d8"/><circle cx="37" cy="18" r="1.4" fill="#d4d4d8"/>
    <circle cx="11" cy="30" r="1.4" fill="#d4d4d8"/><circle cx="37" cy="30" r="1.4" fill="#d4d4d8"/>
  `,
  bloque_marmol: `
    <polygon points="10,16 24,9 38,16 38,33 24,40 10,33" fill="url(#ig-marble)" stroke="#3b352c" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M10 16 L24 23 L38 16 M24 23 V40" stroke="#8c8270" stroke-width="1.5" fill="none"/>
    <path d="M14 25 L20 29 M29 28 L34 22" stroke="rgba(130,120,104,0.45)" stroke-width="1.3"/>
  `,
  cuero_curtido: `
    <rect x="10" y="12" width="28" height="24" rx="5" fill="url(#ig-leather)" stroke="#2b1708" stroke-width="1.8"/>
    <path d="M10 19 H38 M10 29 H38" stroke="#e5be75" stroke-width="2" stroke-dasharray="4 3"/>
    <circle cx="24" cy="24" r="4" fill="url(#ig-gold)" stroke="#4f320d" stroke-width="1.2"/>
  `,
  lingote_bronce: ingotBar('ig-bronze'),
  lingote_acero: ingotBar('ig-steel'),
  lingote_oro: ingotBar('ig-gold', '#ffffff'),
  lingote_oricalco: ingotBar('ig-mithril', '#ffffff'),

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
    <circle cx="24" cy="18" r="5" fill="url(#ig-marble)" stroke="#6b5c4d" stroke-width="1.2"/>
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
    <polygon points="24,10 30,16 24,22 18,16" fill="url(#ig-ruby)" stroke="#3d0815" stroke-width="1.4"/>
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
    <path d="M12 39 L33 14" stroke="#6e421e" stroke-width="3.8" stroke-linecap="round"/>
    <path d="M26 11 C33 9 39 14 38 22 C33 21 29 19 26 16 Z" fill="url(#ig-steel)" stroke="#1e293b" stroke-width="1.6"/>
  `,
  tool_pickaxe: `
    <path d="M12 38 L32 18" stroke="#6e421e" stroke-width="3.6" stroke-linecap="round"/>
    <path d="M17 11 C27 9 36 15 39 27 C34 22 27 18 19 16 Z" fill="url(#ig-steel)" stroke="#1e293b" stroke-width="1.6"/>
  `,
  tool_rod: `
    <path d="M11 39 Q22 14 37 11" fill="none" stroke="#8c5424" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M37 11 V31 C37 35 32 35 32 31" fill="none" stroke="#e2e8f0" stroke-width="1.8"/>
    <circle cx="32" cy="31" r="2.4" fill="url(#ig-crimson)"/>
  `,
  tool_hoe: `
    <path d="M12 39 L33 15" stroke="#6e421e" stroke-width="3.6" stroke-linecap="round"/>
    <path d="M26 11 L39 18 L35 24 L25 16 Z" fill="url(#ig-bronze)" stroke="#2b1908" stroke-width="1.6"/>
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
  lingote_hierro: ingotBar('ig-iron', 'rgba(226,232,240,0.48)'),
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
  // Piezas especiales de forja de armas (drop de enemigos)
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
  // Armaduras clásicas mitológicas (coherencia 1:1 WYSIWYG)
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
  // Nivel 2: Metales Refinados en Horno + Lingote de Plata Nv.3
  cobre_refinado: refinedMetalBloom('ig-copper', '#ffe0b8'),
  hierro_refinado: refinedMetalBloom('ig-iron', '#e2e8f0'),
  plata_refinada: refinedMetalBloom('ig-steel', '#ffffff'),
  oro_refinado: refinedMetalBloom('ig-gold', '#fff9c4'),
  oricalco_refinado: refinedMetalBloom('ig-mithril', '#e0fbff'),
  lingote_plata: ingotBar('ig-steel', 'rgba(255,255,255,0.72)'),
  // Armas, herramientas, hoguera, pergamino de receta y auto-minado
  lanza_primitiva: `
    <path d="M10 38 L32 16" stroke="url(#ig-wood)" stroke-width="3.8" stroke-linecap="round"/>
    <path d="M27 14 L40 8 L34 21 Z" fill="url(#ig-stone)" stroke="#1f1c18" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M26 19 L30 23" stroke="#92400e" stroke-width="2.6" stroke-linecap="round"/>
  `,
  tool_hammer: `
    <path d="M12 38 L31 19" stroke="url(#ig-wood)" stroke-width="3.8" stroke-linecap="round"/>
    <path d="M24 10 L38 24 L32 30 L18 16 Z" fill="url(#ig-stone)" stroke="#1f1c18" stroke-width="1.7" stroke-linejoin="round"/>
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
  // Siluetas tenues para slots vacíos del Paper-Doll
  slot_helmet: `<path d="M15 28 C15 16 19 12 24 12 C29 12 33 16 33 28 L31 36 L26 33 V26 H22 V33 L17 36 Z" fill="none" stroke="rgba(182,152,104,0.34)" stroke-width="2"/>`,
  slot_armor: `<path d="M14 12 L19 10 H29 L34 12 L38 19 L33 23 V37 H15 V23 L10 19 Z" fill="none" stroke="rgba(182,152,104,0.34)" stroke-width="2"/>`,
  slot_gauntlets: `<rect x="11" y="15" width="10" height="19" rx="2" fill="none" stroke="rgba(182,152,104,0.34)" stroke-width="2"/><rect x="27" y="15" width="10" height="19" rx="2" fill="none" stroke="rgba(182,152,104,0.34)" stroke-width="2"/>`,
  slot_legs: `<path d="M13 11 H35 L33 37 H26 L24 23 L22 37 H15 Z" fill="none" stroke="rgba(182,152,104,0.34)" stroke-width="2"/>`,
  slot_boots: `<path d="M11 13 H19 V30 L22 35 H10 Z M28 13 H36 V30 L39 35 H27 Z" fill="none" stroke="rgba(182,152,104,0.34)" stroke-width="2"/>`,
  slot_weapon: `<path d="M16 33 L33 12 M13 27 L21 35 M15 34 L10 39" fill="none" stroke="rgba(182,152,104,0.34)" stroke-width="2.2" stroke-linecap="round"/>`,
  slot_shield: `<circle cx="24" cy="24" r="13" fill="none" stroke="rgba(182,152,104,0.34)" stroke-width="2"/><circle cx="24" cy="24" r="3" fill="none" stroke="rgba(182,152,104,0.34)" stroke-width="1.6"/>`
};

let defsMounted = false;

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

const IMAGE_ICONS = {
  gl_helmet: './assets/icons/sets/guardia_llanura/helmet.png',
  gl_chest: './assets/icons/sets/guardia_llanura/chestplate.png',
  gl_gauntlets: './assets/icons/sets/guardia_llanura/gauntlet.png',
  gl_legs: './assets/icons/sets/guardia_llanura/leg_armor.png',
  gl_boots: './assets/icons/sets/guardia_llanura/boot.png',
  gl_mace: './assets/icons/sets/guardia_llanura/mace.png',
  gl_shield: './assets/icons/sets/guardia_llanura/shield.png'
};

export function iconHTML(iconKey, size = 24, className = '') {
  if (IMAGE_ICONS[iconKey]) {
    return `<img class="game-icon ${className}" src="${IMAGE_ICONS[iconKey]}" width="${size}" height="${size}" alt="" style="width:${size}px;height:${size}px;object-fit:contain;display:inline-block;vertical-align:middle;filter:drop-shadow(0 1px 2px rgba(0,0,0,0.65))" />`;
  }
  ensureIconDefs();
  const body = ICONS[iconKey] || ICONS.gold_coin;
  return `<svg class="game-icon ${className}" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`;
}

export function mountStaticIcons() {
  ensureIconDefs();
  document.querySelectorAll('[data-icon]').forEach((el) => {
    const key = el.dataset.icon;
    const size = Number(el.dataset.size || 22);
    el.innerHTML = iconHTML(key, size);
  });
}
