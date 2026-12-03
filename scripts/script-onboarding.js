/**
 * script-onboarding.js
 * Faixa de boas-vindas na primeira visita: três passos para o usuário não se
 * perder (escolher a escala, ver no instrumento, treinar o ouvido).
 * Some ao clicar em "Entendi" e não volta (localStorage).
 *
 * Sem build step, IIFE.
 */

/* global document, window */

var Onboarding = (function () {
  'use strict';

  var KEY = 'musicpages-onboarded';

  function _seen() {
    try { return window.localStorage.getItem(KEY) === '1'; } catch (e) { return false; }
  }

  function _markSeen() {
    try { window.localStorage.setItem(KEY, '1'); } catch (e) { /* ignore */ }
  }

  function _step(n, title, text, href) {
    var a = document.createElement(href ? 'a' : 'div');
    a.className = 'welcome__step';
    if (href) a.href = href;
    a.innerHTML =
      '<span class="welcome__num">' + n + '</span>' +
      '<span class="welcome__body"><b></b><small></small></span>';
    a.querySelector('b').textContent = title;
    a.querySelector('small').textContent = text;
    return a;
  }

  function render() {
    var main = document.getElementById('appMain');
    if (!main || document.querySelector('.welcome')) return;

    var box = document.createElement('section');
    box.className = 'welcome';
    box.setAttribute('aria-label', 'Como usar o MusicPages');

    var head = document.createElement('div');
    head.className = 'welcome__head';
    head.innerHTML = '<h2>Bem-vindo ao MusicPages</h2><p>Tudo na página acompanha a escala escolhida no topo. Três passos para começar:</p>';

    var steps = document.createElement('div');
    steps.className = 'welcome__steps';
    steps.appendChild(_step(1, 'Escolha a tônica e a escala', 'Na barra do topo. Tudo abaixo muda junto.', null));
    steps.appendChild(_step(2, 'Veja e ouça no instrumento', 'Braço, acordes e teclado mostram a escala. Clique para ouvir.', '#fretboardContainer'));
    steps.appendChild(_step(3, 'Treine o ouvido', 'Exercícios curtos de 10 perguntas, do iniciante ao avançado.', '#exercisesSection'));

    var foot = document.createElement('div');
    foot.className = 'welcome__foot';
    var tip = document.createElement('span');
    tip.className = 'welcome__tip';
    tip.innerHTML = 'Em dúvida sobre algum assunto, clique no <span class="info-btn info-btn--demo" aria-hidden="true">i</span> ao lado do título.';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-sm welcome__dismiss';
    btn.textContent = 'Entendi';
    btn.addEventListener('click', dismiss);
    var tour = document.createElement('button');
    tour.type = 'button';
    tour.className = 'btn-sm welcome__tour';
    tour.setAttribute('data-tour-start', '');
    tour.textContent = 'Fazer o tour (2 min)';
    tour.addEventListener('click', function () { dismiss(); });
    foot.appendChild(tip);
    foot.appendChild(tour);
    foot.appendChild(btn);

    box.appendChild(head);
    box.appendChild(steps);
    box.appendChild(foot);
    main.insertBefore(box, main.firstChild);
  }

  function dismiss() {
    var box = document.querySelector('.welcome');
    if (!box) return;
    _markSeen();
    box.classList.add('welcome--hide');
    window.setTimeout(function () { if (box.parentNode) box.parentNode.removeChild(box); }, 220);
  }

  /**
   * Celular: braço e tabela de intervalos rolam para o lado, mas nada diz
   * isso. Uma legenda curta abaixo do bloco, que some no primeiro deslize.
   */
  function scrollHints() {
    var targets = [
      { sel: '#fretboard', text: 'Deslize para o lado para ver todo o braço' },
      { sel: '#tabelaIntervalosResultado', text: 'Deslize para o lado para ver a tabela inteira' }
    ];
    targets.forEach(function (t) {
      var el = document.querySelector(t.sel);
      if (!el || el.parentNode.querySelector('.scroll-x-caption')) return;
      var cap = document.createElement('p');
      cap.className = 'scroll-x-caption';
      cap.innerHTML = '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16M14 6l6 6-6 6"/></svg><span></span>';
      cap.querySelector('span').textContent = t.text;
      el.parentNode.insertBefore(cap, el.nextSibling);
      function check() {
        var overflow = el.scrollWidth > el.clientWidth + 8;
        cap.classList.toggle('is-hidden', !overflow || el.scrollLeft > 20);
      }
      el.addEventListener('scroll', check, { passive: true });
      window.addEventListener('resize', check);
      window.setTimeout(check, 300);
      window.setTimeout(check, 1500);
      document.addEventListener('scale-changed', function () { window.setTimeout(check, 100); });
    });
  }

  function init() {
    scrollHints();
    if (_seen()) return;
    render();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  return { init: init, render: render, dismiss: dismiss };
}());

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Onboarding;
}
