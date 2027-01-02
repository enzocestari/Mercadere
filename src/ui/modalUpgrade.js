// ============================================================================
// Mercadere — Ventana MEJORAR (Conectada al Centro Unificado de Forja y Mejoras)
// ============================================================================
import { renderUnifiedForgeModal } from './modalBlacksmith.js';

export function renderUpgradeModal(ui, titleEl, tabsEl, bodyEl) {
  renderUnifiedForgeModal(ui, titleEl, tabsEl, bodyEl, 'forge');
}
