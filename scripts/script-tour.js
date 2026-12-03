/**
 * script-tour.js
 * Tour guiado pela página ("primeiros passos"): ilumina cada parte com um
 * foco, explica o que ela faz num balão e avança com Próximo / Voltar /
 * Pular. Oferecido na primeira visita (faixa de boas-vindas) e sempre
 * disponível no menu ("Tour pelo site").
 *
 * Sem build step, IIFE.
 */

/* global document, window */

var Tour = (function () {
  'use strict';

  var KEY = 'musicpages-tour-done';

  /**
   * Passos. target = seletor do elemento a iluminar; se não existir ou
   * estiver oculto, o passo é pulado. prepare() roda antes (abrir grupo do
   * menu, expandir seção…). pos = onde o balão prefere ficar.
   */
  var STEPS = [
    { target: '#keyStrip, #topbarTonica', title: 'Comece pela tônica', pos: 'bottom',
      text: 'Escolha aqui a nota principal (tônica). Tudo na página — notas, acordes, braço, teclado, exercícios — passa a seguir essa escolha.' },
    { target: '#topbarEscala', title: 'Depois, a escala', pos: 'bottom',
      text: 'Maior, menor, modos gregos, pentatônicas, blues, bizantina… Troque aqui e veja todas as partes mudarem juntas.' },
    { target: '#scaleHeroText', title: 'A escala em uma olhada', pos: 'right',
      text: 'Nome, notas, sonoridade, onde é usada e músicas de exemplo. Aqui também dá para trocar: clique na letra grande (tônica), no nome da escala ou numa nota para torná-la a tônica — o topo acompanha. "Entender os modos / esta escala" abre a explicação completa.' },
    { target: '#scaleNotesBox', title: 'Notas da escala', pos: 'right',
      text: 'Cada nota com seu grau e intervalo. Clique para ouvir; "Tocar escala" toca a sequência inteira.' },
    { target: '#harmonicFieldBox', title: 'Campo harmônico', pos: 'left',
      text: 'Os acordes que nascem da escala (I, ii, iii…). Clique num acorde para ouvir e vê-lo no braço e no teclado. Alterne tríades e tétrades.' },
    { target: '#intervalSection', title: 'Tabela de intervalos', pos: 'top',
      text: 'A distância de cada nota até a tônica em nome, tons e semitons (casas no braço). Passe o mouse numa coluna para a explicação e clique para ouvir o intervalo.' },
    { target: '#fretboardContainer', title: 'Braço do instrumento', pos: 'top',
      text: 'A escala no braço, com as cores de cada nota. Ligue os shapes CAGED um de cada vez para estudar regiões; "Intervalos" mostra os graus; a afinação é editável. No celular, "Tela cheia" vira um instrumento de toque.' },
    { target: '#chordVisualizerContainer', title: 'Acordes do campo', pos: 'top',
      text: 'Diagramas dos acordes da escala, com várias posições (setas). Clique para ouvir em arpejo e depois o acorde inteiro.' },
    { target: '#chordLibrarySection', title: 'Biblioteca de acordes', pos: 'top',
      text: 'Qualquer fundamental × 24 tipos de acorde, com o nome das notas nas bolinhas. Minimize esta parte se não usar — o botão — no canto do bloco, como numa janela.' },
    { target: '#tecladoVirtualSection', title: 'Teclado', pos: 'top',
      text: 'A escala e os acordes no piano. Multitoque, deslize (glissando), oitavas − / + e o pedal Sustain. É o jeito mais claro de enxergar a teoria.' },
    { target: '#backingSection', title: 'Base para praticar', pos: 'top',
      text: 'Monte uma sequência de acordes (ou use uma pronta), toque em loop e improvise por cima. Para cada acorde, "Escalas que cabem" mostra o que você pode tocar — clique e a página inteira muda para aquela escala.' },
    { target: '#exercisesSection', title: 'Exercícios', pos: 'top',
      text: 'Treino auditivo: intervalos, maior × menor, qualidade do acorde e grau da escala. Comece no Iniciante; o progresso fica salvo.' },
    { target: '#circleOfFifthsContainer', title: 'Ciclo de quintas', pos: 'top',
      text: 'O mapa das tonalidades: vizinhas no círculo compartilham quase todas as notas. A tonalidade ativa fica destacada.' },
    { target: '[data-popup="metronome"]', title: 'Metrônomo', pos: 'bottom', any: true,
      text: 'Compassos, subdivisões (colcheias, tercinas…), tap tempo, volume do click. Abre num popup que você arrasta e redimensiona — e que a base de prática e o player controlam.' },
    { target: '.app-sidebar details[data-group="trilhas"]', title: 'Trilhas de estudo', pos: 'right',
      prepare: function () { _openGroup('trilhas'); },
      text: 'Não sabe por onde começar? Escolha uma trilha: a tela se organiza só com o que ela usa e um cartão no topo guia passo a passo — escala maior, escalas menores, modos, acordes, improvisação.' },
    { target: '.app-sidebar [data-popup="player"]', title: 'Player de estudo', pos: 'right',
      prepare: function () { _openGroup('pratica'); },
      text: 'Toque um vídeo do YouTube ou um arquivo seu mais devagar sem mudar a afinação, repita um trecho (A–B) e deixe o click por cima. Bases sugeridas por escala e histórico do que você usou.' },
    { target: '#scaleCalcSection .info-btn, #intervalSection .info-btn', title: 'Botão "i" — o professor de bolso', pos: 'bottom', any: true,
      text: 'Ao lado de cada título há um "i": explica o conceito, como ler e como usar aquela parte. Em dúvida, clique nele.' },
    { target: '[data-layout-open]', title: 'A tela é sua', pos: 'right',
      text: 'Minimize partes pelo botão — no canto de cada bloco ou escolha aqui o que aparece (modos Foco, Teoria, Prática). O menu também recolhe pelo «. Tudo fica lembrado.' }
  ];

  var _i = -1;
  var _root = null;
  var _onKey = null;
  var _onResize = null;
  var _activeTarget = null;

  // ------------------------------------------------------------------
  // Helpers
  // ------------------------------------------------------------------
  function _isMobile() { return window.matchMedia && window.matchMedia('(max-width: 1099px)').matches; }
  function _h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  function _openGroup(key) {
    var d = document.querySelector('.app-sidebar details[data-group="' + key + '"]');
    if (d && !d.open) d.open = true;
  }

  function _visible(el) {
    if (!el) return false;
    var r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return false;
    var cs = window.getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden';
  }

  function _findTarget(step) {
    if (step.prepare) { try { step.prepare(); } catch (e) { /* ignore */ } }
    var els = document.querySelectorAll(step.target);
    for (var i = 0; i < els.length; i++) {
      if (_visible(els[i])) return els[i];
    }
    return null;
  }

  /** Seção minimizada ou oculta é expandida/exibida temporariamente? Não: pula. */
  function _usable(el) {
    if (!el) return false;
    if (el.closest('.is-hidden-part')) return false;
    // Menu lateral no celular fica na gaveta: pula itens do menu
    if (_isMobile() && el.closest('.app-sidebar')) return false;
    return true;
  }

  // ------------------------------------------------------------------
  // Render
  // ------------------------------------------------------------------
  function _build() {
    if (_root) return _root;
    _root = _h('div', 'tour');
    _root.innerHTML =
      '<div class="tour__backdrop"></div>' +
      '<div class="tour__spot" aria-hidden="true"></div>' +
      '<div class="tour__box" role="dialog" aria-modal="true" aria-labelledby="tourTitle">' +
      '  <div class="tour__step"></div>' +
      '  <h3 id="tourTitle" class="tour__title"></h3>' +
      '  <p class="tour__text"></p>' +
      '  <div class="tour__nav">' +
      '    <button type="button" class="btn-xs btn-ghost tour__skip">Pular tour</button>' +
      '    <span class="tour__spacer"></span>' +
      '    <button type="button" class="btn-sm tour__prev">Voltar</button>' +
      '    <button type="button" class="btn-sm tour__next">Próximo</button>' +
      '  </div>' +
      '</div>';
    document.body.appendChild(_root);
    _root.querySelector('.tour__skip').addEventListener('click', end);
    _root.querySelector('.tour__prev').addEventListener('click', prev);
    _root.querySelector('.tour__next').addEventListener('click', next);
    _root.querySelector('.tour__backdrop').addEventListener('click', function () { /* clique fora não fecha: evita perder o passo sem querer */ });
    return _root;
  }

  function _place(el, step) {
    var pad = 8;
    var r = el.getBoundingClientRect();
    var spot = _root.querySelector('.tour__spot');
    spot.style.left = (r.left - pad) + 'px';
    spot.style.top = (r.top - pad) + 'px';
    spot.style.width = (r.width + pad * 2) + 'px';
    spot.style.height = (r.height + pad * 2) + 'px';

    var box = _root.querySelector('.tour__box');
    var bw = Math.min(380, window.innerWidth - 24);
    box.style.width = bw + 'px';
    var bh = box.offsetHeight || 180;
    var vw = window.innerWidth, vh = window.innerHeight;
    var pos = _isMobile() ? 'bottom' : (step.pos || 'bottom');
    var left, top;
    var gap = 14;
    if (pos === 'right' && r.right + gap + bw <= vw) { left = r.right + gap; top = r.top; }
    else if (pos === 'left' && r.left - gap - bw >= 0) { left = r.left - gap - bw; top = r.top; }
    else if (pos === 'top' && r.top - gap - bh >= 0) { left = r.left; top = r.top - gap - bh; }
    else if (r.bottom + gap + bh <= vh) { left = r.left; top = r.bottom + gap; }
    else if (r.top - gap - bh >= 0) { left = r.left; top = r.top - gap - bh; }
    else { left = r.left; top = Math.max(12, vh - bh - 12); } // alvo alto demais: balão no rodapé
    left = Math.min(Math.max(12, left), vw - bw - 12);
    top = Math.min(Math.max(12, top), vh - bh - 12);
    box.style.left = left + 'px';
    box.style.top = top + 'px';
  }

  function _show(idx, dir) {
    if (idx < 0) { return; }
    if (idx >= STEPS.length) { end(true); return; }
    var step = STEPS[idx];
    var el = _findTarget(step);
    if (!_usable(el)) { _show(idx + (dir < 0 ? -1 : 1), dir); return; }
    _i = idx;
    _build();
    _root.classList.add('is-on');
    document.body.classList.add('tour-open');

    if (_activeTarget) _activeTarget.classList.remove('tour-target');
    _activeTarget = el;
    el.classList.add('tour-target');

    // Rola o alvo para a tela (alvos grandes: o topo; pequenos: centro)
    var r = el.getBoundingClientRect();
    var big = r.height > window.innerHeight * 0.6;
    try { el.scrollIntoView({ block: big ? 'start' : 'center', behavior: 'smooth' }); } catch (e) { el.scrollIntoView(); }

    _root.querySelector('.tour__step').textContent = (idx + 1) + ' / ' + STEPS.length;
    _root.querySelector('.tour__title').textContent = step.title;
    _root.querySelector('.tour__text').textContent = step.text;
    _root.querySelector('.tour__prev').disabled = idx === 0;
    _root.querySelector('.tour__next').textContent = idx === STEPS.length - 1 ? 'Concluir' : 'Próximo';

    // Espera a rolagem suave terminar antes de posicionar
    var tries = 0, lastTop = null, stable = 0, myIdx = idx;
    (function settle() {
      if (_i !== myIdx) return; // usuário já avançou
      _place(el, step);
      var rr = el.getBoundingClientRect();
      if (lastTop !== null && Math.abs(rr.top - lastTop) < 0.5) stable++; else stable = 0;
      lastTop = rr.top;
      if (stable < 3 && ++tries < 30) { window.setTimeout(settle, 70); return; }
      // Rolagem não chegou lá (layout mudou no caminho): corrige na hora
      var vh = window.innerHeight;
      if (rr.top < 0 || (rr.bottom > vh && rr.height < vh * 0.6)) {
        var dest = window.scrollY + rr.top - (big ? 16 : Math.max(16, (vh - rr.height) / 2));
        window.scrollTo(0, Math.max(0, dest));
        _place(el, step);
      }
    }());
    _root.querySelector('.tour__next').focus();
  }

  function next() { _show(_i + 1, 1); }
  function prev() { _show(_i - 1, -1); }

  function start() {
    _build();
    _onKey = function (e) {
      if (e.key === 'Escape') end();
      else if (e.key === 'ArrowRight' || e.key === 'Enter') next();
      else if (e.key === 'ArrowLeft') prev();
    };
    _onResize = function () { if (_i >= 0 && _activeTarget) _place(_activeTarget, STEPS[_i]); };
    document.addEventListener('keydown', _onKey);
    window.addEventListener('resize', _onResize);
    window.addEventListener('scroll', _onResize, { passive: true });
    if (typeof window.Analytics !== 'undefined' && window.Analytics.event) { try { window.Analytics.event('tour-start'); } catch (e) { /* ignore */ } }
    _show(0, 1);
  }

  function end(completed) {
    if (_root) { _root.classList.remove('is-on'); }
    document.body.classList.remove('tour-open');
    if (_activeTarget) { _activeTarget.classList.remove('tour-target'); _activeTarget = null; }
    document.removeEventListener('keydown', _onKey);
    window.removeEventListener('resize', _onResize);
    window.removeEventListener('scroll', _onResize);
    _i = -1;
    try { window.localStorage.setItem(KEY, completed ? 'done' : 'skipped'); } catch (e) { /* ignore */ }
    if (completed) {
      try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
    }
  }

  function seen() {
    try { return !!window.localStorage.getItem(KEY); } catch (e) { return false; }
  }

  function init() {
    var opens = document.querySelectorAll('[data-tour-start]');
    for (var i = 0; i < opens.length; i++) {
      opens[i].addEventListener('click', function (e) {
        e.preventDefault();
        // Fecha a gaveta do menu no celular antes de começar
        if (typeof window.SidebarNav !== 'undefined' && window.SidebarNav.close) { try { window.SidebarNav.close(); } catch (err) { /* ignore */ } }
        window.setTimeout(start, 150);
      });
    }
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  return { start: start, end: end, next: next, prev: prev, seen: seen, STEPS: STEPS };
}());

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Tour;
}
