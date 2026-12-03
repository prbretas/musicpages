/**
 * script-audio-engine.js
 * AudioEngine singleton — módulo central de síntese de áudio da aplicação MusicPages.
 *
 * Implementado como IIFE que expõe um objeto global `AudioEngine` em `window`.
 * Compatível com navegadores sem build step (sem ES6 imports/exports).
 *
 * Requirements: 7.1, 7.2, 7.3, 7.4, 7.5
 */

/* global window */

/**
 * Calcula a frequência em Hz de uma nota MIDI.
 * Fórmula: 440 * 2^((midiNote - 69) / 12)   (A4 = MIDI 69 = 440 Hz)
 *
 * @param {number} midiNote - Número MIDI da nota [0-127]
 * @returns {number} Frequência em Hz
 */
function midiToFrequency(midiNote) {
  return 440 * Math.pow(2, (midiNote - 69) / 12);
}

/**
 * Parâmetros ADSR padrão aplicados a cada nota tocada pelo AudioEngine.
 * attack  : tempo de subida até amplitude máxima (segundos)
 * decay   : tempo de queda até o nível de sustain (segundos)
 * sustain : nível de amplitude durante a fase de sustain [0.0 – 1.0]
 * release : tempo de queda de sustain até silêncio (segundos)
 */
var DEFAULT_ADSR = {
  attack:  0.006,
  decay:   0.35,
  sustain: 0.35,
  release: 0.45
};

var AudioEngine = (function () {
  'use strict';

  // ------------------------------------------------------------------
  // Estado privado
  // ------------------------------------------------------------------

  /** Singleton do AudioContext; null até a primeira chamada de getAudioContext() */
  var _ctx = null;

  /** Timbre global: 'piano' (voz composta) ou um tipo de onda do OscillatorNode */
  var _timbre = 'piano';

  /** Barramento de saída: ganho + compressor (evita clipping em acordes) */
  var _masterNode = null;
  function _master() {
    var ctx = getAudioContext();
    if (!_masterNode) {
      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.knee.value = 24;
      comp.ratio.value = 4;
      comp.attack.value = 0.003;
      comp.release.value = 0.25;
      var vol = ctx.createGain();
      vol.gain.value = 0.35;
      vol.connect(comp);
      comp.connect(ctx.destination);
      _masterNode = vol;
    }
    return _masterNode;
  }

  /** Notas atualmente sustentadas via stopNote */
  var _activeNotes = {};

  /** Tempo máximo que uma nota "segurada" pode soar sem receber o soltar (ms) */
  var HOLD_MAX_MS = 5000;

  /**
   * Solta todas as notas sustentadas (pânico). Usado quando a página perde o
   * foco, a tela gira, um instrumento é reconstruído ou o modo tocar muda.
   */
  function stopAllNotes() {
    var keys = Object.keys(_activeNotes);
    for (var i = 0; i < keys.length; i++) stopNote(Number(keys[i]));
  }

  // ------------------------------------------------------------------
  // API pública
  // ------------------------------------------------------------------

  /**
   * Verifica se a Web Audio API está disponível no navegador atual.
   *
   * @returns {boolean} true se AudioContext (ou webkitAudioContext) existir
   */
  function isSupported() {
    return !!(
      (typeof window !== 'undefined') &&
      (window.AudioContext || window.webkitAudioContext)
    );
  }

  /**
   * Retorna o AudioContext singleton, criando-o na primeira chamada.
   * Todas as chamadas subsequentes reutilizam o mesmo contexto.
   *
   * @returns {AudioContext|null} O AudioContext compartilhado, ou null se não suportado
   */
  function getAudioContext() {
    if (!isSupported()) {
      return null;
    }
    if (!_ctx) {
      var AudioContextClass = window.AudioContext || window.webkitAudioContext;
      // latencyHint 'interactive': buffer menor = resposta mais rápida ao toque
      try {
        _ctx = new AudioContextClass({ latencyHint: 'interactive' });
      } catch (e) {
        _ctx = new AudioContextClass();
      }
    }
    return _ctx;
  }

  /**
   * Retoma o AudioContext se estiver suspenso (política de autoplay dos navegadores).
   * Deve ser chamado em resposta direta a um evento de interação do usuário.
   *
   * @returns {Promise<void>} Promise que resolve quando o contexto está rodando
   */
  function resumeIfSuspended() {
    var ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      return ctx.resume();
    }
    return Promise.resolve();
  }

  /**
   * Retorna o timbre atualmente selecionado.
   *
   * @returns {string} Um dos valores: 'sine' | 'square' | 'sawtooth' | 'triangle'
   */
  function getTimbre() {
    return _timbre;
  }

  /**
   * Define o timbre global para todos os OscillatorNodes criados subsequentemente.
   * A seleção se aplica ao Virtual_Keyboard e ao Fretboard simultaneamente.
   *
   * @param {string} type - Tipo de onda: 'sine' | 'square' | 'sawtooth' | 'triangle'
   */
  function setTimbre(type) {
    var valid = ['piano', 'sine', 'square', 'sawtooth', 'triangle'];
    if (valid.indexOf(type) !== -1) {
      _timbre = type;
    }
  }

  /**
   * Sintetiza e reproduz uma nota usando OscillatorNode + GainNode + envelope ADSR.
   * Os nós são criados e descartados automaticamente após a fase de release.
   *
   * @param {number} midiNote - Número MIDI da nota [0-127]
   * @param {string} [timbre]  - Tipo de onda (usa getTimbre() se omitido)
   * @param {object} [adsr]    - Parâmetros ADSR { attack, decay, sustain, release }
   *                            (usa DEFAULT_ADSR para valores omitidos)
   * @returns {Promise<void>}
   */
  function playNote(midiNote, timbre, adsr) {
    var ctx0 = getAudioContext();
    if (!ctx0) return Promise.resolve();
    // Caminho rápido: contexto já rodando -> sintetiza no mesmo tick do evento
    // (sem esperar microtask/resume), o que corta o atraso percebido ao tocar.
    if (ctx0.state === 'running') {
      _synth(midiNote, timbre, adsr);
      return Promise.resolve();
    }
    return resumeIfSuspended().then(function () {
      _synth(midiNote, timbre, adsr);
    });
  }

  function _synth(midiNote, timbre, adsr) {
    (function () {
      var ctx = getAudioContext();
      if (!ctx) {
        return;
      }

      var now = ctx.currentTime;
      var freq = midiToFrequency(midiNote);

      // Parâmetros ADSR (merge com defaults)
      var attack  = (adsr && adsr.attack  != null) ? adsr.attack  : DEFAULT_ADSR.attack;
      var decay   = (adsr && adsr.decay   != null) ? adsr.decay   : DEFAULT_ADSR.decay;
      var sustain = (adsr && adsr.sustain != null) ? adsr.sustain : DEFAULT_ADSR.sustain;
      var release = (adsr && adsr.release != null) ? adsr.release : DEFAULT_ADSR.release;
      var hold    = adsr && adsr.hold === true;

      if (_activeNotes[midiNote]) {
        stopNote(midiNote);
      }

      // Voz "piano": fundamental + harmônicos que decaem mais rápido,
      // filtro passa-baixas que fecha com o tempo e saída pelo compressor.
      var voiceType = timbre || getTimbre();
      var gain = ctx.createGain();
      var filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 0.7;
      var brightness = Math.min(8000, Math.max(1200, freq * 6));
      filter.frequency.setValueAtTime(brightness, now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(600, freq * 1.5), now + attack + decay + 0.6);

      var oscs = [];
      function addOsc(type, mult, level) {
        var o = ctx.createOscillator();
        var g = ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq * mult, now);
        g.gain.value = level;
        o.connect(g);
        g.connect(filter);
        o.start(now);
        oscs.push(o);
      }
      if (voiceType === 'piano') {
        addOsc('triangle', 1, 0.55);
        addOsc('sine', 2, 0.22);
        addOsc('sine', 3, 0.08);
        addOsc('sine', 4.01, 0.03);
      } else {
        addOsc(voiceType, 1, 0.5);
      }

      filter.connect(gain);
      gain.connect(_master());

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(1.0, now + attack);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, sustain), now + attack + decay);

      var osc = oscs[0];

      if (hold) {
        _activeNotes[midiNote] = {
          osc: osc,
          oscs: oscs,
          gain: gain,
          release: release,
          // Válvula de segurança: se o "soltar" nunca chegar (tela girou,
          // elemento foi reconstruído, dedo saiu do navegador), a nota não
          // fica presa para sempre.
          safety: setTimeout(function () { stopNote(midiNote); }, HOLD_MAX_MS)
        };
        return;
      }

      gain.gain.exponentialRampToValueAtTime(0.0001, now + attack + decay + release);
      var stopTime = now + attack + decay + release + 0.05;
      for (var i = 0; i < oscs.length; i++) oscs[i].stop(stopTime);
    }());
  }

  /**
   * Destrava o áudio no primeiro toque na página (política de autoplay) e
   * aquece o barramento, para que a primeira nota não pague o custo do resume.
   */
  function _installUnlock() {
    if (typeof document === 'undefined') return;
    var done = false;
    function unlock() {
      if (done) return;
      var ctx = getAudioContext();
      if (!ctx) return;
      var p = ctx.state === 'suspended' ? ctx.resume() : Promise.resolve();
      p.then(function () {
        if (ctx.state === 'running') {
          done = true;
          _master();
          ['pointerdown', 'touchstart', 'keydown'].forEach(function (ev) {
            document.removeEventListener(ev, unlock, true);
          });
        }
      }).catch(function () {});
    }
    ['pointerdown', 'touchstart', 'keydown'].forEach(function (ev) {
      document.addEventListener(ev, unlock, { capture: true, passive: true });
    });
  }
  _installUnlock();

  /** Solta tudo quando o navegador deixa de mandar eventos de toque. */
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', function () { if (document.hidden) stopAllNotes(); });
    window.addEventListener('blur', stopAllNotes);
    window.addEventListener('pagehide', stopAllNotes);
    window.addEventListener('orientationchange', stopAllNotes);
    document.addEventListener('pointercancel', stopAllNotes, true);
    document.addEventListener('fullscreenchange', stopAllNotes);
  }

  /**
   * Solta uma nota sustentada. releaseOverride (s) permite um decaimento
   * mais longo — é o "pedal de sustain" do teclado.
   */
  function stopNote(midiNote, releaseOverride) {
    var ctx = getAudioContext();
    if (!ctx || !_activeNotes[midiNote]) {
      return;
    }

    var active = _activeNotes[midiNote];
    if (active.safety) clearTimeout(active.safety);
    var rel = (typeof releaseOverride === 'number' && releaseOverride > 0) ? releaseOverride : active.release;
    var now = ctx.currentTime;
    active.gain.gain.cancelScheduledValues(now);
    active.gain.gain.setValueAtTime(Math.max(0.0001, active.gain.gain.value || 0.0001), now);
    active.gain.gain.exponentialRampToValueAtTime(0.0001, now + rel);
    var list = active.oscs || [active.osc];
    for (var i = 0; i < list.length; i++) list[i].stop(now + rel + 0.05);
    delete _activeNotes[midiNote];
  }

  // ------------------------------------------------------------------
  // Retorno da API pública
  // ------------------------------------------------------------------

  return {
    isSupported:        isSupported,
    getAudioContext:    getAudioContext,
    resumeIfSuspended:  resumeIfSuspended,
    getTimbre:          getTimbre,
    setTimbre:          setTimbre,
    playNote:           playNote,
    stopNote:           stopNote,
    stopAllNotes:       stopAllNotes
  };

}());

// Expor no escopo global do navegador
if (typeof window !== 'undefined') {
  window.AudioEngine = AudioEngine;
}

// Export condicional para testabilidade com Node.js / Vitest
if (typeof module !== 'undefined') {
  module.exports = { AudioEngine: AudioEngine, midiToFrequency: midiToFrequency };
}
