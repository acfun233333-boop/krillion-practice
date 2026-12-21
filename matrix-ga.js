// Shared GA4 matrix cross-link & tool engagement tracker
(function (root) {
  'use strict';

  const RE_SHARE = /download|share|copy|png|export|certificate|challenge|导出|下载|分享|复制|证书/;
  const RE_GH_SLUG = /github\.io\/([^/?#]+)/;
  const RE_FORM_EL = /^(INPUT|SELECT|TEXTAREA)$/;
  const TOOL_DEBOUNCE_MS = 4000;

  function extractTargetSlug(href) {
    const m = String(href || '').match(RE_GH_SLUG);
    return m ? m[1] : String(href || '');
  }

  function classifyButtonEvent(id, text) {
    return RE_SHARE.test(`${id || ''} ${text || ''}`.toLowerCase()) ? 'share_or_download' : 'tool_use';
  }

  function bindMatrixGa(doc, win, loc) {
    if (!doc || !win || win.__matrixGaBound) return;
    win.__matrixGaBound = true;
    const siteSlug = ((loc && loc.pathname) || '').split('/').filter(Boolean)[0] || 'root';
    let lastToolTs = 0;

    const sendEvt = (name, params) => {
      try { if (typeof win.gtag === 'function') win.gtag('event', name, Object.assign({ site_slug: siteSlug }, params || {})); } catch {}
    };
    const trackTool = (label) => {
      const now = Date.now();
      if (now - lastToolTs > TOOL_DEBOUNCE_MS) {
        lastToolTs = now;
        sendEvt('tool_use', { action_label: String(label || '').trim().slice(0, 60) });
      }
    };

    doc.addEventListener('click', (e) => {
      const t = e && e.target;
      const a = t && t.closest ? t.closest('a[href]') : null;
      if (a) {
        const href = a.getAttribute('href') || '';
        if (a.hasAttribute('data-matrix-link') || (href.includes('acfun233333-boop.github.io/') && !href.includes(`/${siteSlug}/`))) {
          sendEvt('matrix_cross_click', { target_site: extractTargetSlug(href), link_text: (a.textContent || '').trim().slice(0, 60) });
        }
        return;
      }
      const btn = t && t.closest ? t.closest('button, [role="button"]') : null;
      if (!btn) return;
      const label = (btn.id || btn.textContent || '').trim().slice(0, 60);
      if (classifyButtonEvent(btn.id, btn.textContent) === 'share_or_download') sendEvt('share_or_download', { action_label: label });
      else trackTool(label);
    }, { passive: true });

    doc.addEventListener('change', (e) => {
      const el = e && e.target;
      if (el && RE_FORM_EL.test(el.tagName)) trackTool(el.id || el.name || el.tagName);
    }, { passive: true });
  }

  const api = { extractTargetSlug, classifyButtonEvent, bindMatrixGa, TOOL_DEBOUNCE_MS };
  root.MatrixGA = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document !== 'undefined' && typeof window !== 'undefined') {
    bindMatrixGa(document, window, typeof location !== 'undefined' ? location : null);
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
