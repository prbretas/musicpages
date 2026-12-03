/**
 * script-analytics.js
 * Estatísticas de uso do MusicPages via GoatCounter (gratuito, sem cookies,
 * sem dados pessoais). Conta visitas da página e "eventos" de uso: qual
 * seção foi vista, acorde tocado, exercício iniciado, metrônomo, etc.
 *
 * Configuração: window.MUSICPAGES_ANALYTICS = { site: 'codigo-do-site' }
 * (definido no index.html). Sem código configurado, nada é carregado.
 *
 * Painel: https://<codigo>.goatcounter.com (login/senha definidos lá).
 *
 * Sem build step, IIFE. Não altera os outros módulos: observa eventos
 * customizados, cliques e a rolagem.
 */

/* global document, window */

var Analytics = (function () {
  'use strict';

  var _cfg = (typeof window !== 'undefined' && window.MUSICPAGES_ANALYTICS) || {};
  var _site = _cfg.site || '';
  var _enabled = !!_site;
  var _queue = [];
  var _seenSections = {};
  var _throttle = {};

  /** Evita contar o mesmo evento repetidas vezes seguidas (ex.: nota tocada). */
  function _once(key, ms) {
    var now = Date.now();
    if (_throttle[key] && now - _throttle[key] < ms) return false;
    _throttle[key] = now;
    return true;
  }

  /**
   * Registra um evento de uso. path vira o "caminho" no painel
   * (ex.: "acorde/tocar"), title a descrição legível.
   */
  function event(path, title) {
    if (!_enabled) return;
    var payload = { path: path, title: title || path, event: true };
    if (window.goatcounter && typeof window.goatcounter.count === 'function') {
      try { window.goatcounter.count(payload); } catch (e) { /* ignore */ }
    } else {
      _queue.push(payload);
    }
  }

  function _flush() {
    if (!window.goatcounter || typeof window.goatcounter.count !== 'function') return;
    var q = _queue.splice(0, _queue.length);
    for (var i = 0; i < q.length; i++) {
      try { window.goatcounter.count(q[i]); } catch (e) { /* ignore */ }
    }
  }

  function _loadScript() {
    // O count.js conta a visita da página sozinho ao carregar.
    window.goatcounter = window.goatcounter || {};
    window.goatcounter.endpoint = 'https://' + _site + '.goatcounter.com/count';
    // Visitas locais (file://, localhost) não contam
    window.goatcounter.no_onload = /^(localhost|127\.0\.0\.1|)$/.test(window.location.hostname);
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://gc.zgo.at/count.js';
    s.setAttribute('data-goatcounter', window.goatcounter.endpoint);
    s.onload = _flush;
    document.head.appendChild(s);
  }

  // ------------------------------------------------------------------
  // O que é contado
  // ------------------------------------------------------------------
  var SECTIONS = {
    scaleCalcSection: 'Escala e campo harmônico',
    intervalSection: 'Tabela de intervalos',
    fretboardContainer: 'Braço do instrumento',
    chordVisualizerContainer: 'Acordes do campo',
    chordLibrarySection: 'Biblioteca de acordes',
    tecladoVirtualSection: 'Teclado',
    backingSection: 'Base para praticar',
    exercisesSection: 'Exercícios',
    circleOfFifthsContainer: 'Ciclo de quintas'
  };

  function _watchSections() {
    if (typeof IntersectionObserver === 'undefined') return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting || en.intersectionRatio < 0.4) return;
        var id = en.target.id;
        if (_seenSections[id]) return;
        _seenSections[id] = true;
        event('secao/' + id, 'Seção vista: ' + SECTIONS[id]);
      });
    }, { threshold: [0.4] });
    for (var id in SECTIONS) {
      if (!Object.prototype.hasOwnProperty.call(SECTIONS, id)) continue;
      var el = document.getElementById(id);
      if (el) io.observe(el);
    }
  }

  function _watchEvents() {
    document.addEventListener('scale-changed', function (e) {
      var d = e.detail || {};
      if (!_once('scale', 1500)) return;
      event('escala/' + (d.tonica || '?') + '-' + (d.tipoEscala || '?'), 'Escala: ' + d.tonica + ' ' + d.tipoEscala);
    });
    document.addEventListener('chord-selected', function (e) {
      var d = e.detail || {};
      if (!_once('chord', 800)) return;
      event('acorde/tocar', 'Acorde tocado (' + (d.source || 'campo') + ')');
    });
    document.addEventListener('instrument-changed', function () {
      event('braco/instrumento', 'Instrumento trocado');
    });
    var _loadedAt = Date.now();
    document.addEventListener('fretboard-rebuilt', function () {
      if (Date.now() - _loadedAt < 3000) return; // construção inicial do braço
      if (_once('tuning', 2000)) event('braco/afinacao', 'Afinação alterada');
    });

    // Toques em instrumentos (contados no máximo uma vez por minuto)
    document.addEventListener('pointerdown', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      if (t.closest('.tecla')) { if (_once('key', 60000)) event('teclado/tocar', 'Teclado tocado'); return; }
      if (t.closest('.note-cell-fret')) { if (_once('fret', 60000)) event('braco/tocar', 'Nota tocada no braço'); return; }
    }, true);

    // Cliques em recursos
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      var hit = function (sel) { return t.closest(sel); };
      if (hit('#playScaleBtn')) return event('escala/tocar', 'Tocar escala');
      if (hit('#startStopButton')) return event('metronomo/iniciar', 'Metrônomo iniciado/parado');
      if (hit('[data-popup="metronome"]')) return event('metronomo/abrir', 'Metrônomo aberto');
      if (hit('[data-popup="player"]')) return event('player/abrir', 'Player de estudo aberto');
      if (hit('#spLoadYt')) return event('player/youtube', 'Player: YouTube carregado');
      if (hit('.sp-file')) return event('player/arquivo', 'Player: arquivo escolhido');
      if (hit('[data-popup="scale-structure"]')) return event('estruturas/abrir', 'Estruturas de escalas abertas');
      if (hit('.play-btn')) return event('tela-cheia/' + (hit('.play-btn').getAttribute('data-play') || ''), 'Modo tela cheia');
      if (hit('.info-btn')) return event('guia/' + (hit('.info-btn').getAttribute('data-info') || ''), 'Guia "i" aberto');
      if (hit('.bk-play')) return event('base/tocar', 'Base para praticar: tocar/parar');
      if (hit('.bk-scale')) return event('base/trocar-escala', 'Base: escala escolhida');
      if (hit('.kb-sustain')) return event('teclado/sustain', 'Sustain do teclado');
      if (hit('.ex-card')) return event('exercicios/iniciar', 'Exercício iniciado');
      if (hit('.ex-option')) { if (_once('ex-answer', 3000)) event('exercicios/responder', 'Exercício respondido'); return; }
      if (hit('.chord-lib-card')) return event('biblioteca/tocar', 'Acorde da biblioteca');
      if (hit('#chordKindToggle')) return event('campo/triades-tetrades', 'Tríades/Tétrades');
      if (hit('.shape-toggle-btn') || hit('.fret-filters')) { if (_once('fret-filter', 3000)) event('braco/filtros', 'Filtros/CAGED do braço'); return; }
      if (hit('.kb-octave')) { if (_once('oct', 3000)) event('teclado/oitava', 'Oitava do teclado'); return; }
      if (hit('.kb-chips')) { if (_once('kbchip', 2000)) event('teclado/acorde', 'Acorde no teclado'); return; }
      if (hit('#themeToggle')) return event('tema/alternar', 'Tema claro/escuro');
      if (hit('#circleOfFifthsContainer svg')) { if (_once('cof', 2000)) event('ciclo-quintas/clique', 'Ciclo de quintas'); return; }
    }, true);
  }

  /** Link discreto "Estatísticas" no rodapé do menu, que abre o painel. */
  function _adminLink() {
    var foot = document.querySelector('.sidebar-foot');
    if (!foot || foot.querySelector('.sidebar-foot__admin')) return;
    var a = document.createElement('a');
    a.className = 'sidebar-foot__admin';
    a.href = 'https://' + _site + '.goatcounter.com';
    a.target = '_blank';
    a.rel = 'noopener';
    a.title = 'Painel de estatísticas (login necessário)';
    a.innerHTML = '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 19V10M10 19V5M16 19v-7M22 19H2"/></svg><span>Estatísticas</span>';
    foot.appendChild(a);
  }

  function init() {
    if (!_enabled) return;
    _loadScript();
    _watchSections();
    _watchEvents();
    _adminLink();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  return { init: init, event: event, enabled: function () { return _enabled; } };
}());

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Analytics;
}
