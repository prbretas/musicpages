/**
 * script-popup-resize.js
 * Popups redimensionáveis e com posição/tamanho lembrados.
 *
 * - Alça no canto inferior direito de cada .floating-popup (desktop)
 * - Limites: mínimo 300×220, máximo 96vw × 92vh (ou o tamanho da tela)
 * - Posição e tamanho salvos por popup (localStorage) e restaurados ao abrir
 * - O conteúdo se adapta ao tamanho via container queries (CSS)
 *
 * Não altera script-floating-popup.js: observa os popups já criados.
 */

/* global document, window */

var PopupResize = (function () {
  'use strict';

  var MIN_W = 300, MIN_H = 220;
  var KEY = 'musicpages-popup-geom-v2'; // v2: descarta geometrias salvas por versões com CSS quebrado

  function _isMobile() {
    return window.matchMedia && window.matchMedia('(max-width: 767px)').matches;
  }

  function _load() {
    try { return JSON.parse(window.localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function _save(all) {
    try { window.localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) { /* ignore */ }
  }
  function _remember(popup) {
    if (_isMobile()) return;
    var all = _load();
    var r = popup.getBoundingClientRect();
    all[popup.id] = { left: Math.round(r.left), top: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) };
    _save(all);
  }

  /** Largura reservada do menu lateral no desktop (0 se recolhido ou no celular). */
  function _sidebarW() {
    if (!(window.matchMedia && window.matchMedia('(min-width: 1100px)').matches)) return 0;
    if (document.body.classList.contains('sidebar-collapsed')) return 0;
    var sb = document.querySelector('.app-sidebar');
    return sb ? Math.round(sb.getBoundingClientRect().width) : 0;
  }

  /** Popups nunca ficam sobre o menu: se soltos ali, são empurrados para a direita. */
  function keepOffSidebar(popup) {
    if (!popup || popup.style.display === 'none') return;
    var sw = _sidebarW();
    if (!sw) return;
    var r = popup.getBoundingClientRect();
    var minLeft = sw + 8;
    if (r.left < minLeft) {
      var maxLeft = Math.max(minLeft, window.innerWidth - r.width - 8);
      popup.style.left = Math.min(minLeft, maxLeft) + 'px';
    }
  }

  function _maxW() { return Math.floor(window.innerWidth * 0.96); }
  function _maxH() { return Math.floor(window.innerHeight * 0.92); }

  function _clampGeom(g) {
    var w = Math.min(Math.max(g.width || MIN_W, MIN_W), _maxW());
    var h = Math.min(Math.max(g.height || MIN_H, MIN_H), _maxH());
    var minLeft = _sidebarW() ? _sidebarW() + 8 : 0;
    var left = Math.min(Math.max(g.left || 0, minLeft), window.innerWidth - Math.min(w, 120));
    var top = Math.min(Math.max(g.top || 0, 0), window.innerHeight - 48);
    return { left: left, top: top, width: w, height: h };
  }

  function _apply(popup, g) {
    popup.style.width = g.width + 'px';
    popup.style.height = g.height + 'px';
    popup.style.left = g.left + 'px';
    popup.style.top = g.top + 'px';
    popup.classList.add('is-sized');
  }

  /** Restaura a geometria salva quando o popup fica visível. */
  function _restore(popup) {
    if (_isMobile()) return;
    var all = _load();
    var g = all[popup.id];
    if (!g) return;
    // Geometria suspeita (canto 0,0 ou menor que o mínimo): ignora e apaga
    if (!(g.width >= MIN_W && g.height >= MIN_H && g.left >= 0 && g.top >= 0 && (g.left > 0 || g.top > 0))) {
      delete all[popup.id];
      _save(all);
      return;
    }
    // Espera o FloatingPopup centralizar (ele faz isso no open) e então aplica
    window.setTimeout(function () { _apply(popup, _clampGeom(g)); }, 0);
  }

  function _addHandle(popup) {
    if (popup.querySelector('.popup-resize')) return;
    var h = document.createElement('div');
    h.className = 'popup-resize';
    h.setAttribute('aria-hidden', 'true');
    h.title = 'Arraste para redimensionar';
    h.innerHTML = '<svg viewBox="0 0 12 12" width="12" height="12"><path d="M11 1v10H1" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M11 6v5H6" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
    popup.appendChild(h);

    var start = null;
    h.addEventListener('pointerdown', function (e) {
      if (_isMobile()) return;
      e.preventDefault();
      e.stopPropagation();
      var r = popup.getBoundingClientRect();
      start = { x: e.clientX, y: e.clientY, w: r.width, h: r.height, left: r.left, top: r.top };
      popup.classList.add('is-resizing');
      try { h.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    });
    h.addEventListener('pointermove', function (e) {
      if (!start) return;
      var w = Math.min(Math.max(start.w + (e.clientX - start.x), MIN_W), Math.min(_maxW(), window.innerWidth - start.left));
      var hh = Math.min(Math.max(start.h + (e.clientY - start.y), MIN_H), Math.min(_maxH(), window.innerHeight - start.top));
      popup.style.width = w + 'px';
      popup.style.height = hh + 'px';
      popup.classList.add('is-sized');
    });
    function end() {
      if (!start) return;
      start = null;
      popup.classList.remove('is-resizing');
      _remember(popup);
    }
    h.addEventListener('pointerup', end);
    h.addEventListener('pointercancel', end);

    // Ao soltar o cabeçalho depois de arrastar, lembra a posição
    var header = popup.querySelector('.popup-header');
    if (header) {
      var downAt = null;
      header.addEventListener('pointerdown', function (e) { downAt = { x: e.clientX, y: e.clientY }; });
      header.addEventListener('pointerup', function (e) {
        var moved = downAt && (Math.abs(e.clientX - downAt.x) > 4 || Math.abs(e.clientY - downAt.y) > 4);
        downAt = null;
        window.setTimeout(function () { keepOffSidebar(popup); if (moved) _remember(popup); }, 0);
      });
    }

    // Restaura quando o popup aparece (o FloatingPopup alterna style.display)
    if (typeof MutationObserver !== 'undefined') {
      var wasHidden = popup.style.display === 'none';
      var mo = new MutationObserver(function () {
        var hidden = popup.style.display === 'none';
        if (wasHidden && !hidden) { _restore(popup); window.setTimeout(function () { keepOffSidebar(popup); }, 30); }
        wasHidden = hidden;
      });
      mo.observe(popup, { attributes: true, attributeFilter: ['style'] });
    }

    // Duplo clique na alça: volta ao tamanho padrão
    h.addEventListener('dblclick', function () {
      popup.style.width = '';
      popup.style.height = '';
      popup.classList.remove('is-sized');
      var all = _load();
      delete all[popup.id];
      _save(all);
    });
  }

  function _scan() {
    var popups = document.querySelectorAll('.floating-popup');
    for (var i = 0; i < popups.length; i++) _addHandle(popups[i]);
  }

  function init() {
    _scan();
    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(_scan).observe(document.body, { childList: true });
    }
    // Menu reaberto: popups que estavam na área dele são empurrados
    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(function () {
        var popups = document.querySelectorAll('.floating-popup');
        for (var i = 0; i < popups.length; i++) keepOffSidebar(popups[i]);
      }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }
    window.addEventListener('resize', function () {
      // Mantém os popups abertos dentro da tela ao redimensionar a janela
      var popups = document.querySelectorAll('.floating-popup.is-sized');
      for (var i = 0; i < popups.length; i++) {
        if (popups[i].style.display === 'none') continue;
        var r = popups[i].getBoundingClientRect();
        _apply(popups[i], _clampGeom({ left: r.left, top: r.top, width: r.width, height: r.height }));
      }
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { window.setTimeout(init, 0); });
    else window.setTimeout(init, 0);
  }

  return { init: init, keepOffSidebar: keepOffSidebar };
}());

if (typeof module !== 'undefined' && module.exports) {
  module.exports = PopupResize;
}
