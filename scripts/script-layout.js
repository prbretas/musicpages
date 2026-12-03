/**
 * script-layout.js
 * A tela é do usuário:
 *  - botão de minimizar (chevron) em cada seção/box — só o título fica;
 *  - painel "Personalizar tela": mostrar/ocultar cada parte, modos prontos
 *    (Tudo, Foco no instrumento, Teoria, Prática);
 *  - tudo lembrado no navegador (localStorage).
 *
 * Sem build step, IIFE. Usa InfoGuide.openHTML para o painel (fallback: alert).
 */

/* global document, window, InfoGuide */

var Layout = (function () {
  'use strict';

  var KEY = 'musicpages-layout';

  /** Partes da tela que o usuário controla (ordem = ordem da página). */
  var PARTS = [
    { id: 'scaleCalcSection', nome: 'Escala (hero e círculo)', grupo: 'Teoria', fixed: true },
    { id: 'scaleNotesBox', nome: 'Notas da escala', grupo: 'Teoria' },
    { id: 'harmonicFieldBox', nome: 'Campo harmônico', grupo: 'Teoria' },
    { id: 'intervalSection', nome: 'Tabela de intervalos', grupo: 'Teoria' },
    { id: 'circleOfFifthsContainer', nome: 'Ciclo de quintas', grupo: 'Teoria' },
    { id: 'fretboardContainer', nome: 'Braço do instrumento', grupo: 'Instrumento' },
    { id: 'chordVisualizerContainer', nome: 'Acordes do campo', grupo: 'Instrumento' },
    { id: 'chordLibrarySection', nome: 'Biblioteca de acordes', grupo: 'Instrumento' },
    { id: 'tecladoVirtualSection', nome: 'Teclado', grupo: 'Instrumento' },
    { id: 'backingSection', nome: 'Base para praticar', grupo: 'Prática' },
    { id: 'exercisesSection', nome: 'Exercícios', grupo: 'Prática' },
    { id: 'songsterrContainer', nome: 'Songsterr', grupo: 'Recursos' },
    { id: 'cifraClubContainer', nome: 'Cifra Club', grupo: 'Recursos' }
  ];

  var PRESETS = [
    { id: 'tudo', nome: 'Tudo', desc: 'Todas as partes visíveis', hidden: [] },
    { id: 'foco', nome: 'Foco no instrumento', desc: 'Braço, acordes, teclado e base', hidden: ['intervalSection', 'circleOfFifthsContainer', 'chordLibrarySection', 'exercisesSection', 'songsterrContainer', 'cifraClubContainer'] },
    { id: 'teoria', nome: 'Teoria', desc: 'Escala, intervalos, ciclo de quintas', hidden: ['chordLibrarySection', 'tecladoVirtualSection', 'backingSection', 'exercisesSection', 'songsterrContainer', 'cifraClubContainer'] },
    { id: 'pratica', nome: 'Prática', desc: 'Base, exercícios, braço e teclado', hidden: ['scaleNotesBox', 'harmonicFieldBox', 'intervalSection', 'circleOfFifthsContainer', 'chordLibrarySection', 'songsterrContainer', 'cifraClubContainer'] }
  ];

  var _state = { collapsed: {}, hidden: {} };

  /** Partes que começam ocultas na primeira visita (são extensas; o menu ou "Personalizar tela" ligam). */
  var DEFAULT_HIDDEN = ['backingSection', 'chordLibrarySection'];

  function _load() {
    var d = null;
    try { d = JSON.parse(window.localStorage.getItem(KEY) || 'null'); } catch (e) { /* ignore */ }
    if (d && typeof d === 'object') {
      _state = { collapsed: d.collapsed || {}, hidden: d.hidden || {} };
    } else {
      _state = { collapsed: {}, hidden: {} };
      DEFAULT_HIDDEN.forEach(function (id) { _state.hidden[id] = true; });
    }
  }
  function _save() {
    try { window.localStorage.setItem(KEY, JSON.stringify(_state)); } catch (e) { /* ignore */ }
  }

  function _el(id) { return document.getElementById(id); }
  function _heading(el) {
    // O h2 "dono" da parte: filho direto, ou o primeiro h2 que não pertença a outra parte
    var hs = el.querySelectorAll('h2');
    for (var i = 0; i < hs.length; i++) {
      var owner = hs[i].closest('[id]');
      if (owner === el) return hs[i];
    }
    return hs[0] || null;
  }

  // ------------------------------------------------------------------
  // Minimizar / expandir
  // ------------------------------------------------------------------
  function _applyCollapsed(id) {
    var el = _el(id);
    if (!el) return;
    var on = !!_state.collapsed[id];
    el.classList.toggle('is-collapsed', on);
    var btn = el.querySelector('.collapse-btn[data-collapse="' + id + '"]');
    if (btn) {
      btn.setAttribute('aria-expanded', on ? 'false' : 'true');
      btn.title = on ? 'Restaurar' : 'Minimizar';
      btn.innerHTML = on ? ICON_MAX : ICON_MIN;
    }
  }

  function toggleCollapse(id) {
    _state.collapsed[id] = !_state.collapsed[id];
    _save();
    _applyCollapsed(id);
    // Instrumentos precisam remedir ao reaparecer
    if (!_state.collapsed[id]) window.setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 50);
  }

  var ICON_MIN = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 12h14"/></svg>';
  var ICON_MAX = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><rect x="5" y="5" width="14" height="14" rx="2"/></svg>';

  /** Botão estilo "janela": no canto superior direito de cada bloco. */
  function _addCollapseButtons() {
    PARTS.forEach(function (p) {
      if (p.fixed) return;
      var el = _el(p.id);
      if (!el || el.querySelector(':scope > .collapse-btn')) return;
      var h2 = _heading(el);
      if (!h2) return;
      // O cabeçalho (ou o invólucro dele, ex.: .box-head) fica visível quando minimizado
      var keep = h2;
      while (keep.parentNode && keep.parentNode !== el) keep = keep.parentNode;
      keep.classList.add('collapse-keep');
      h2.classList.add('has-collapse');
      el.classList.add('collapsible');

      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'collapse-btn';
      b.setAttribute('data-collapse', p.id);
      b.setAttribute('aria-label', 'Minimizar ' + p.nome);
      b.innerHTML = ICON_MIN;
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); toggleCollapse(p.id); });
      el.appendChild(b);

      // Minimizado: clicar no título também restaura
      h2.addEventListener('click', function (e) {
        if (!el.classList.contains('is-collapsed')) return;
        if (e.target.closest('button, a, select, input')) return;
        toggleCollapse(p.id);
      });
      _applyCollapsed(p.id);
    });
  }

  // ------------------------------------------------------------------
  // Mostrar / ocultar
  // ------------------------------------------------------------------
  function _applyHidden() {
    PARTS.forEach(function (p) {
      var el = _el(p.id);
      if (!el) return;
      var hide = !!_state.hidden[p.id];
      el.classList.toggle('is-hidden-part', hide);
      // Link do menu fica apagado quando a parte está oculta
      var links = document.querySelectorAll('.app-sidebar a[href="#' + p.id + '"], .tabbar a[href="#' + p.id + '"]');
      for (var i = 0; i < links.length; i++) links[i].classList.toggle('is-dim', hide);
    });
    // Linha "Notas/Campo" some inteira se as duas estiverem ocultas
    var flex = document.querySelector('.flex-output');
    if (flex) flex.classList.toggle('is-hidden-part', !!(_state.hidden.scaleNotesBox && _state.hidden.harmonicFieldBox));
    var hiddenCount = Object.keys(_state.hidden).filter(function (k) { return _state.hidden[k]; }).length;
    var btn = document.querySelector('[data-layout-open]');
    if (btn) btn.classList.toggle('has-hidden', hiddenCount > 0);
    var badge = document.querySelector('.layout-badge');
    if (badge) badge.textContent = hiddenCount ? String(hiddenCount) : '';
  }

  function setHidden(id, hide) {
    _state.hidden[id] = !!hide;
    _save();
    _applyHidden();
    if (!hide) window.setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 50);
  }

  function applyPreset(presetId) {
    var p = null;
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === presetId) p = PRESETS[i];
    if (!p) return;
    _state.hidden = {};
    p.hidden.forEach(function (id) { _state.hidden[id] = true; });
    _state.collapsed = {};
    _save();
    _applyHidden();
    PARTS.forEach(function (part) { _applyCollapsed(part.id); });
    _renderPanel();
  }

  // ------------------------------------------------------------------
  // Painel "Personalizar tela"
  // ------------------------------------------------------------------
  function _panelHTML() {
    var html = '<p>Escolha o que aparece na página. As partes ocultas somem da tela (e do menu ficam apagadas); as outras você pode minimizar pelo botão <span class="collapse-btn collapse-btn--demo" aria-hidden="true">—</span> no canto de cada bloco (como numa janela); clique no título para restaurar.</p>';
    html += '<div class="lay-presets">';
    PRESETS.forEach(function (p) {
      html += '<button type="button" class="chip lay-preset" data-preset="' + p.id + '" title="' + p.desc + '">' + p.nome + '</button>';
    });
    html += '</div>';
    var groups = {};
    PARTS.forEach(function (p) { (groups[p.grupo] = groups[p.grupo] || []).push(p); });
    Object.keys(groups).forEach(function (g) {
      html += '<h4 class="lay-group">' + g + '</h4><div class="lay-list">';
      groups[g].forEach(function (p) {
        var on = !_state.hidden[p.id];
        html += '<label class="lay-item' + (p.fixed ? ' is-fixed' : '') + '">' +
          '<input type="checkbox" data-part="' + p.id + '"' + (on ? ' checked' : '') + (p.fixed ? ' disabled' : '') + '>' +
          '<span>' + p.nome + '</span>' + (p.fixed ? '<small>sempre visível</small>' : '') + '</label>';
      });
      html += '</div>';
    });
    html += '<p class="info-tip">Dica: minimize o que você consulta pouco e oculte o que não usa. O layout fica salvo neste navegador.</p>';
    return html;
  }

  function _renderPanel() {
    var body = document.querySelector('.info-modal__body .lay');
    if (!body) return;
    body.innerHTML = _panelHTML();
    _wirePanel(body);
  }

  function _wirePanel(root) {
    var boxes = root.querySelectorAll('input[data-part]');
    for (var i = 0; i < boxes.length; i++) {
      boxes[i].addEventListener('change', function () { setHidden(this.getAttribute('data-part'), !this.checked); });
    }
    var presets = root.querySelectorAll('.lay-preset');
    for (var j = 0; j < presets.length; j++) {
      presets[j].addEventListener('click', function () { applyPreset(this.getAttribute('data-preset')); });
    }
  }

  function openPanel() {
    if (typeof InfoGuide === 'undefined' || !InfoGuide.openHTML) return;
    InfoGuide.openHTML('Personalizar tela', '<div class="lay">' + _panelHTML() + '</div>', false);
    var root = document.querySelector('.info-modal__body .lay');
    if (root) _wirePanel(root);
  }

  // ------------------------------------------------------------------
  // Menu lateral recolhível (desktop)
  // ------------------------------------------------------------------
  var SB_KEY = 'musicpages-sidebar-collapsed';
  function _isDesktop() { return window.matchMedia && window.matchMedia('(min-width: 1100px)').matches; }

  function setSidebarCollapsed(on) {
    document.body.classList.toggle('sidebar-collapsed', !!on);
    try { window.localStorage.setItem(SB_KEY, on ? '1' : '0'); } catch (e) { /* ignore */ }
    var t = document.getElementById('sidebarToggle');
    if (t && _isDesktop()) {
      t.setAttribute('aria-expanded', on ? 'false' : 'true');
      t.title = on ? 'Abrir menu' : 'Recolher menu';
    }
    window.setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 280);
  }
  function toggleSidebar() { setSidebarCollapsed(!document.body.classList.contains('sidebar-collapsed')); }

  // Grupos do menu: fechados por padrão; o usuário abre o que quiser e fica lembrado
  var GROUPS_KEY = 'musicpages-menu-groups';
  function _initGroups() {
    var state = {};
    try { state = JSON.parse(window.localStorage.getItem(GROUPS_KEY) || '{}') || {}; } catch (e) { /* ignore */ }
    var groups = document.querySelectorAll('.app-sidebar details[data-group]');
    for (var i = 0; i < groups.length; i++) {
      (function (d) {
        var key = d.getAttribute('data-group');
        if (state[key]) d.open = true;
        d.addEventListener('toggle', function () {
          state[key] = d.open;
          try { window.localStorage.setItem(GROUPS_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
        });
      }(groups[i]));
    }
    // Abre o grupo do item ativo quando se navega pelo menu/âncora
    document.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('.app-sidebar a') : null;
      if (!a) return;
      var d = a.closest('details[data-group]');
      if (d && !d.open) d.open = true;
    }, true);
  }

  function _initSidebar() {
    _initGroups();
    var saved = false;
    try { saved = window.localStorage.getItem(SB_KEY) === '1'; } catch (e) { /* ignore */ }
    if (saved) document.body.classList.add('sidebar-collapsed');
    var col = document.querySelector('[data-sidebar-collapse]');
    if (col) col.addEventListener('click', function () { setSidebarCollapsed(true); });
    // No desktop, o botão ☰ do topo abre o menu recolhido (no celular, continua abrindo a gaveta)
    var t = document.getElementById('sidebarToggle');
    if (t) {
      t.addEventListener('click', function (e) {
        if (!_isDesktop()) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        toggleSidebar();
      }, true);
      if (_isDesktop()) t.setAttribute('aria-expanded', saved ? 'false' : 'true');
    }
  }

  function init() {
    _load();
    _initSidebar();
    _addCollapseButtons();
    _applyHidden();
    var opens = document.querySelectorAll('[data-layout-open]');
    for (var i = 0; i < opens.length; i++) opens[i].addEventListener('click', openPanel);
    // Títulos que são reconstruídos mais tarde (ex.: ciclo de quintas)
    window.setTimeout(_addCollapseButtons, 400);
    window.setTimeout(_addCollapseButtons, 1600);
    document.addEventListener('scale-changed', function () { window.setTimeout(_addCollapseButtons, 0); });
    // Link do menu para uma parte oculta: mostra de novo antes de rolar
    document.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('.app-sidebar a[href^="#"], .tabbar a[href^="#"]') : null;
      if (!a) return;
      var id = a.getAttribute('href').slice(1);
      if (_state.hidden[id]) setHidden(id, false);
      if (_state.collapsed[id]) toggleCollapse(id);
    }, true);
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  return { init: init, toggleSidebar: toggleSidebar, setSidebarCollapsed: setSidebarCollapsed, openPanel: openPanel, toggleCollapse: toggleCollapse, setHidden: setHidden, applyPreset: applyPreset, PARTS: PARTS, PRESETS: PRESETS };
}());

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Layout;
}
