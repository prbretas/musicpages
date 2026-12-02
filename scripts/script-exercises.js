/**
 * script-exercises.js
 * Exercises — exercícios interativos de treino auditivo (inspirados na página
 * /dashboard/exercises do MusicOS, mas com exercícios de verdade usando o sintetizador).
 *
 * Exercícios:
 *   intervalos   — ouve duas notas e identifica o intervalo
 *   maior-menor  — ouve uma tríade e diz se é maior, menor (dim/aug nos níveis altos)
 *   tetrades     — ouve uma tétrade e identifica a qualidade (maj7, m7, 7, m7b5...)
 *   graus        — ouve a tônica e uma nota da escala ativa e diz o grau
 *
 * Cada sessão tem 10 perguntas. Progresso (tentativas, acertos, melhor sequência)
 * fica no localStorage do navegador. Sem build step, IIFE.
 */

/* global document, window, StudioAudio */

var Exercises = (function () {
  'use strict';

  var STORAGE = 'musicpages-exercises';
  var QUESTIONS_PER_SESSION = 10;
  var CHROMATIC = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

  var INTERVAL_NAMES = {
    1: '2ª menor', 2: '2ª maior', 3: '3ª menor', 4: '3ª maior', 5: '4ª justa', 6: 'Trítono',
    7: '5ª justa', 8: '6ª menor', 9: '6ª maior', 10: '7ª menor', 11: '7ª maior', 12: '8ª justa'
  };
  var TRIADS = { 'Maior': [0, 4, 7], 'Menor': [0, 3, 7], 'Diminuto': [0, 3, 6], 'Aumentado': [0, 4, 8] };
  var TETRADS = { 'maj7': [0, 4, 7, 11], 'm7': [0, 3, 7, 10], '7': [0, 4, 7, 10], 'm7b5': [0, 3, 6, 10], 'dim7': [0, 3, 6, 9], 'mMaj7': [0, 3, 7, 11] };
  var DEGREE_LABELS = ['1 (tônica)', '2', '3', '4', '5', '6', '7'];

  var EXERCISES = [
    { id: 'intervalos', title: 'Reconhecer intervalos', desc: 'Ouça duas notas em sequência e diga a distância entre elas.', icon: 'M3 12h3l2-6 4 12 3-9 2 3h4',
      levels: { 1: [2, 4, 5, 7, 12], 2: [1, 2, 3, 4, 5, 7, 9, 12], 3: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] } },
    { id: 'maior-menor', title: 'Maior ou menor?', desc: 'Ouça uma tríade e identifique a qualidade.', icon: 'M5 4v16M10 4v16M15 4v16M20 4v16M3 9h19M3 14h19',
      levels: { 1: ['Maior', 'Menor'], 2: ['Maior', 'Menor', 'Diminuto'], 3: ['Maior', 'Menor', 'Diminuto', 'Aumentado'] } },
    { id: 'tetrades', title: 'Qualidade do acorde', desc: 'Ouça uma tétrade e diga se é maj7, m7, 7, m7b5…', icon: 'M4 6h16M4 12h16M4 18h16',
      levels: { 1: ['maj7', 'm7'], 2: ['maj7', 'm7', '7', 'm7b5'], 3: ['maj7', 'm7', '7', 'm7b5', 'dim7', 'mMaj7'] } },
    { id: 'graus', title: 'Grau da escala', desc: 'Ouça a tônica e depois uma nota da escala ativa: qual é o grau?', icon: 'M9 19V6l12-3v13M9 19c0 1.1-1.3 2-3 2s-3-.9-3-2 1.3-2 3-2 3 .9 3 2zm12-3c0 1.1-1.3 2-3 2s-3-.9-3-2 1.3-2 3-2 3 .9 3 2zM9 10l12-3',
      levels: { 1: [0, 2, 4], 2: [0, 1, 2, 3, 4], 3: [0, 1, 2, 3, 4, 5, 6] } }
  ];
  var LEVEL_LABELS = { 1: 'Iniciante', 2: 'Intermediário', 3: 'Avançado' };

  var _container = null;
  var _scale = { tonicPc: 0, pcs: [0, 2, 4, 5, 7, 9, 11], notes: ['C', 'D', 'E', 'F', 'G', 'A', 'B'] };
  var _session = null;
  var _progress = {};

  // ------------------------------------------------------------------
  // Progresso
  // ------------------------------------------------------------------
  function _load() {
    try {
      var raw = window.localStorage.getItem(STORAGE);
      _progress = raw ? JSON.parse(raw) : {};
    } catch (e) { _progress = {}; }
  }
  function _save() {
    try { window.localStorage.setItem(STORAGE, JSON.stringify(_progress)); } catch (e) { /* sem storage */ }
  }
  function _stat(id) {
    if (!_progress[id]) _progress[id] = { attempts: 0, correct: 0, best: 0, sessions: 0 };
    return _progress[id];
  }
  function _totals() {
    var t = { attempts: 0, correct: 0, sessions: 0 };
    for (var k in _progress) {
      if (!Object.prototype.hasOwnProperty.call(_progress, k)) continue;
      t.attempts += _progress[k].attempts || 0;
      t.correct += _progress[k].correct || 0;
      t.sessions += _progress[k].sessions || 0;
    }
    return t;
  }

  // ------------------------------------------------------------------
  // Áudio
  // ------------------------------------------------------------------
  function _audio() { return typeof StudioAudio !== 'undefined' ? StudioAudio : null; }
  function _rand(n) { return Math.floor(Math.random() * n); }
  function _pick(arr) { return arr[_rand(arr.length)]; }

  function _playQuestion(q) {
    var a = _audio();
    if (!a) return;
    if (q.kind === 'sequence') a.playSequenceMidis(q.midis, 550);
    else if (q.kind === 'chord') a.playChordMidis(q.midis, 40);
    else if (q.kind === 'degree') {
      a.playChordMidis(q.context, 40);
      window.setTimeout(function () { a.playMidi(q.target); }, 900);
    }
  }

  // ------------------------------------------------------------------
  // Geração de perguntas
  // ------------------------------------------------------------------
  function _makeQuestion(ex, level) {
    var opts = ex.levels[level];
    var base = 55 + _rand(10); // G3..E4
    if (ex.id === 'intervalos') {
      var semis = _pick(opts);
      return { kind: 'sequence', midis: [base, base + semis], answer: String(semis),
        options: opts.map(function (s) { return { id: String(s), label: INTERVAL_NAMES[s] }; }) };
    }
    if (ex.id === 'maior-menor') {
      var name = _pick(opts);
      return { kind: 'chord', midis: TRIADS[name].map(function (s) { return base + s; }), answer: name,
        options: opts.map(function (n) { return { id: n, label: n }; }) };
    }
    if (ex.id === 'tetrades') {
      var q = _pick(opts);
      return { kind: 'chord', midis: TETRADS[q].map(function (s) { return base - 7 + s; }), answer: q,
        options: opts.map(function (n) { return { id: n, label: n }; }) };
    }
    if (ex.id === 'graus') {
      var pcs = _scale.pcs;
      var degs = opts.filter(function (d) { return d < pcs.length; });
      var deg = _pick(degs);
      var tonicMidi = 60 + _scale.tonicPc;
      var targetMidi = tonicMidi + ((pcs[deg] - _scale.tonicPc + 12) % 12);
      var ctx = [tonicMidi - 12, tonicMidi, tonicMidi + ((pcs[2 % pcs.length] - _scale.tonicPc + 12) % 12), tonicMidi + ((pcs[4 % pcs.length] - _scale.tonicPc + 12) % 12)];
      return { kind: 'degree', context: ctx, target: targetMidi, answer: String(deg),
        options: degs.map(function (d) { return { id: String(d), label: (DEGREE_LABELS[d] || String(d + 1)) + ' · ' + _scale.notes[d] }; }) };
    }
    return null;
  }

  // ------------------------------------------------------------------
  // Sessão
  // ------------------------------------------------------------------
  function start(exId, level) {
    var ex = null;
    for (var i = 0; i < EXERCISES.length; i++) if (EXERCISES[i].id === exId) ex = EXERCISES[i];
    if (!ex) return;
    _session = { ex: ex, level: level, index: 0, correct: 0, streak: 0, best: 0, answered: false, question: null, history: [] };
    _next();
  }

  function _next() {
    var s = _session;
    if (!s) return;
    if (s.index >= QUESTIONS_PER_SESSION) { _finish(); return; }
    s.question = _makeQuestion(s.ex, s.level);
    s.answered = false;
    _renderSession();
    window.setTimeout(function () { _playQuestion(s.question); }, 250);
  }

  function _answer(id) {
    var s = _session;
    if (!s || s.answered) return;
    s.answered = true;
    var ok = id === s.question.answer;
    var st = _stat(s.ex.id);
    st.attempts++;
    if (ok) { st.correct++; s.correct++; s.streak++; if (s.streak > s.best) s.best = s.streak; if (s.streak > st.best) st.best = s.streak; }
    else { s.streak = 0; }
    s.lastOk = ok;
    s.history.push(ok);
    _save();
    _renderSession();
  }

  function _finish() {
    var s = _session;
    var st = _stat(s.ex.id);
    st.sessions++;
    _save();
    s.done = true;
    _renderSession();
  }

  function stop() {
    _session = null;
    _renderHome();
  }

  // ------------------------------------------------------------------
  // Render
  // ------------------------------------------------------------------
  function _h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function _icon(d) {
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    svg.appendChild(p);
    return svg;
  }

  function _renderHome() {
    if (!_container) return;
    _container.innerHTML = '';
    var t = _totals();
    var pct = t.attempts ? Math.round((t.correct / t.attempts) * 100) : 0;

    if (t.sessions > 0) {
      var stats = _h('div', 'ex-stats');
      [['Sessões', String(t.sessions)], ['Respostas', String(t.attempts)], ['Acertos', pct + '%']].forEach(function (p) {
        var box = _h('div', 'ex-stat');
        box.appendChild(_h('span', 'ex-stat__label', p[0]));
        box.appendChild(_h('b', 'ex-stat__value', p[1]));
        stats.appendChild(box);
      });
      _container.appendChild(stats);
    } else {
      // Primeira vez: em vez de três zeros, uma orientação clara
      var welcome = _h('div', 'ex-welcome');
      welcome.appendChild(_h('b', '', 'Primeira vez por aqui?'));
      welcome.appendChild(document.createTextNode(' Comece por "Reconhecer intervalos" no nível Iniciante. Cada sessão tem ' + QUESTIONS_PER_SESSION + ' perguntas e você pode ouvir quantas vezes quiser.'));
      _container.appendChild(welcome);
    }

    var grid = _h('div', 'ex-grid');
    EXERCISES.forEach(function (ex) {
      var st = _stat(ex.id);
      var card = _h('article', 'ex-card');
      var head = _h('div', 'ex-card__head');
      var ico = _h('span', 'ex-card__ico');
      ico.appendChild(_icon(ex.icon));
      head.appendChild(ico);
      head.appendChild(_h('h3', 'ex-card__title', ex.title));
      card.appendChild(head);
      card.appendChild(_h('p', 'ex-card__desc', ex.desc));
      var meta = _h('p', 'ex-card__meta', st.attempts ? (Math.round((st.correct / st.attempts) * 100) + '% de acerto · melhor sequência ' + st.best) : 'Ainda não praticado');
      card.appendChild(meta);
      card.appendChild(_h('p', 'ex-card__cta', 'Escolha o nível para começar:'));
      var lv = _h('div', 'ex-card__levels');
      [1, 2, 3].forEach(function (level) {
        var b = _h('button', 'ex-level' + (level === 1 && !st.attempts ? ' ex-level--primary' : ''), '');
        b.type = 'button';
        b.setAttribute('aria-label', 'Começar ' + ex.title + ' no nível ' + LEVEL_LABELS[level]);
        b.innerHTML = '<svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true" fill="currentColor"><path d="M7 4l12 8-12 8z"/></svg><span></span>';
        b.querySelector('span').textContent = LEVEL_LABELS[level];
        b.addEventListener('click', function () { start(ex.id, level); });
        lv.appendChild(b);
      });
      card.appendChild(lv);
      grid.appendChild(card);
    });
    _container.appendChild(grid);

    var hint = _h('p', 'section__hint', 'Cada sessão tem ' + QUESTIONS_PER_SESSION + ' perguntas. O progresso fica salvo neste navegador.');
    hint.style.marginTop = '14px';
    _container.appendChild(hint);
  }

  function _renderSession() {
    var s = _session;
    if (!_container || !s) return;
    _container.innerHTML = '';

    var panel = _h('div', 'ex-panel');
    var top = _h('div', 'ex-panel__top');
    var back = _h('button', 'btn-ghost btn-sm', '← Exercícios');
    back.type = 'button';
    back.addEventListener('click', stop);
    top.appendChild(back);
    top.appendChild(_h('span', 'ex-panel__title', s.ex.title + ' · ' + LEVEL_LABELS[s.level]));
    top.appendChild(_h('span', 'ex-panel__count', s.done ? 'Fim' : (s.index + 1) + ' / ' + QUESTIONS_PER_SESSION));
    panel.appendChild(top);

    var bar = _h('div', 'ex-progress');
    for (var i = 0; i < QUESTIONS_PER_SESSION; i++) {
      var seg = _h('span', 'ex-progress__seg' + (i < s.history.length ? (s.history[i] ? ' is-ok' : ' is-bad') : ''));
      bar.appendChild(seg);
    }
    panel.appendChild(bar);

    if (s.done) {
      var res = _h('div', 'ex-result');
      res.appendChild(_h('b', 'ex-result__score', s.correct + ' / ' + QUESTIONS_PER_SESSION));
      res.appendChild(_h('p', 'ex-result__text', s.correct >= 9 ? 'Excelente! Ouvido afiado.' : (s.correct >= 6 ? 'Bom resultado. Repita para fixar.' : 'Continue praticando — comece pelo nível iniciante se precisar.')));
      res.appendChild(_h('p', 'ex-result__meta', 'Melhor sequência nesta sessão: ' + s.best));
      var again = _h('button', 'btn-primary', 'Jogar de novo');
      again.type = 'button';
      again.addEventListener('click', function () { start(s.ex.id, s.level); });
      res.appendChild(again);
      panel.appendChild(res);
      _container.appendChild(panel);
      return;
    }

    var q = s.question;
    var playRow = _h('div', 'ex-play');
    var playBtn = _h('button', 'btn-primary ex-play__btn', '▶ Ouvir' + (q.kind === 'degree' ? ' (tônica + nota)' : ''));
    playBtn.type = 'button';
    playBtn.addEventListener('click', function () { _playQuestion(q); });
    playRow.appendChild(playBtn);
    panel.appendChild(playRow);

    var opts = _h('div', 'ex-options');
    // Ordem fixa e natural (graus/intervalos crescentes): não embaralha entre pergunta e resposta.
    q.options.forEach(function (o) {
      var b = _h('button', 'ex-option', o.label);
      b.type = 'button';
      if (s.answered) {
        b.disabled = true;
        if (o.id === q.answer) b.classList.add('is-correct');
        else if (!s.lastOk && o.id === s.picked) b.classList.add('is-wrong');
      }
      b.addEventListener('click', function () { s.picked = o.id; _answer(o.id); });
      opts.appendChild(b);
    });
    panel.appendChild(opts);

    if (s.answered) {
      var fb = _h('div', 'ex-feedback ' + (s.lastOk ? 'is-ok' : 'is-bad'));
      var label = '';
      q.options.forEach(function (o) { if (o.id === q.answer) label = o.label; });
      fb.appendChild(_h('span', '', s.lastOk ? 'Certo! ' + label : 'Era ' + label + '.'));
      var next = _h('button', 'btn-primary btn-sm', s.index + 1 >= QUESTIONS_PER_SESSION ? 'Ver resultado' : 'Próxima →');
      next.type = 'button';
      next.addEventListener('click', function () { s.index++; _next(); });
      fb.appendChild(next);
      panel.appendChild(fb);
    }

    _container.appendChild(panel);
  }

  function init() {
    _container = document.getElementById('exercisesContainer');
    if (!_container) return;
    _load();
    _renderHome();

    document.addEventListener('scale-changed', function (e) {
      var d = e && e.detail;
      if (!d || !d.notes || !d.tonica) return;
      var a = _audio();
      var toPc = a ? a.pitchClass : function (n) { return CHROMATIC.indexOf(String(n).replace('♯', '#')); };
      _scale.tonicPc = toPc(d.tonica);
      _scale.pcs = d.notes.map(toPc).filter(function (x) { return x >= 0; });
      _scale.notes = d.notes.slice();
      if (!_session) _renderHome();
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }

  return { init: init, start: start, stop: stop, EXERCISES: EXERCISES };
}());

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Exercises;
}
