// ************ Lógica do Metrônomo *****************************
// Agenda os cliques no relógio do AudioContext (lookahead de 25 ms, 100 ms à
// frente) para não atrasar. Compasso configurável (2/4, 3/4, 4/4, 6/8, 5/4,
// 7/8) com o primeiro tempo acentuado; subdivisão opcional; tap tempo.
//
// API global (usada pelo HTML do popup e pelo script-floating-popup.js):
//   startStopMetronome(), setBPM(bpm), updateMetronomeDisplay(),
//   setTimeSignature('3/4'), setSubdivision(2), tapTempo(), nudgeBPM(±5)

let audioCtx = null; // Contexto de áudio da Web Audio API
let isPlaying = false; // Estado do metrônomo
let schedulerTimer = null; // Timer do scheduler
let tempoBPM = 120; // BPM padrão
let beat = 0; // Tempo atual dentro do compasso (0-based)

/** Compasso: quantos tempos por compasso e a figura que vale um tempo. */
let beatsPerBar = 4;
let beatUnit = 4;
/** Subdivisão por tempo: 1 = só o tempo, 2 = colcheias, 3 = tercinas, 4 = semicolcheias. */
let subdivision = 1;

// ** PROGRAMAÇÃO DE ALTA PRECISÃO (SCHEDULING) **
let notesInQueue = []; // Notas futuras (para sincronia visual)
let nextNoteTime = 0.0; // Tempo em que a próxima nota será tocada (s)
let tickIndex = 0; // Índice do tick dentro do tempo (subdivisão)
const scheduleAheadTime = 0.1; // 100 ms à frente
const lookahead = 25.0; // 25 ms entre rodadas do scheduler

const BPM_MIN = 20;
const BPM_MAX = 300;

/** Tap tempo: instantes dos últimos toques. */
let tapTimes = [];

function ensureAudioContext() {
    if (audioCtx === null) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    } else if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    return audioCtx;
}

/**
 * Programa um clique sonoro.
 * @param {number} time - tempo (s) no relógio do AudioContext
 * @param {string} kind - 'accent' | 'beat' | 'sub'
 */
/** Volume do click (0–1), salvo no navegador. */
let clickVolume = (function () {
    try { const v = parseFloat(window.localStorage.getItem('musicpages-click-volume')); return isNaN(v) ? 0.8 : Math.min(1, Math.max(0, v)); } catch (e) { return 0.8; }
}());

function setClickVolume(v) {
    clickVolume = Math.min(1, Math.max(0, parseFloat(v) || 0));
    try { window.localStorage.setItem('musicpages-click-volume', String(clickVolume)); } catch (e) { /* ignore */ }
    const out = document.getElementById('clickVolumeValue');
    if (out) out.textContent = Math.round(clickVolume * 100) + '%';
    const slider = document.getElementById('clickVolume');
    if (slider && Number(slider.value) !== Math.round(clickVolume * 100)) slider.value = Math.round(clickVolume * 100);
}

/** Está tocando? (usado pela "Base para praticar") */
function isMetronomePlaying() {
    return isPlaying;
}

function scheduleClick(time, kind) {
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    osc.type = kind === 'sub' ? 'triangle' : 'sine';
    const freq = kind === 'accent' ? 1320 : (kind === 'beat' ? 880 : 660);
    const vol = (kind === 'accent' ? 1 : (kind === 'beat' ? 0.8 : 0.35)) * Math.max(0.0001, clickVolume);
    osc.frequency.setValueAtTime(freq, time);

    gainNode.gain.setValueAtTime(vol, time);
    gainNode.gain.exponentialRampToValueAtTime(0.001, time + 0.03);

    osc.start(time);
    osc.stop(time + 0.05);
}

/**
 * Agenda o próximo tick (tempo ou subdivisão) e avança o relógio.
 */
function nextNote() {
    const kind = tickIndex === 0 ? (beat === 0 ? 'accent' : 'beat') : 'sub';
    scheduleClick(nextNoteTime, kind);
    notesInQueue.push({ time: nextNoteTime, beat: beat, sub: tickIndex });

    // x/8: o tempo é a colcheia (metade da duração)
    const secondsPerBeat = (60.0 / tempoBPM) * (beatUnit === 8 ? 0.5 : 1);
    nextNoteTime += secondsPerBeat / subdivision;

    tickIndex = (tickIndex + 1) % subdivision;
    if (tickIndex === 0) beat = (beat + 1) % beatsPerBar;
}

/**
 * Scheduler: roda a cada `lookahead` ms e agenda tudo que cai na janela.
 */
function scheduler() {
    while (nextNoteTime < audioCtx.currentTime + scheduleAheadTime) {
        nextNote();
    }
    schedulerTimer = setTimeout(scheduler, lookahead);
}

/**
 * Indicador visual (requestAnimationFrame): pisca o ponto e acende o tempo atual.
 */
function updateVisualIndicator() {
    const currentTime = audioCtx.currentTime;
    const indicator = document.getElementById('clickIndicator');

    let fired = null;
    while (notesInQueue.length && notesInQueue[0].time < currentTime + 0.02) {
        fired = notesInQueue.shift();
    }

    if (fired && fired.sub === 0) {
        if (indicator) {
            indicator.classList.add('flash');
            indicator.classList.toggle('flash--accent', fired.beat === 0);
            setTimeout(() => indicator.classList.remove('flash'), 60);
        }
        renderBeatDots(fired.beat);
    }

    if (isPlaying) {
        requestAnimationFrame(updateVisualIndicator);
    }
}

/** Desenha/atualiza os pontos dos tempos do compasso. */
function renderBeatDots(activeBeat) {
    const holder = document.getElementById('beatDots');
    if (!holder) return;
    if (holder.childElementCount !== beatsPerBar) {
        holder.innerHTML = '';
        for (let i = 0; i < beatsPerBar; i++) {
            const dot = document.createElement('span');
            dot.className = 'beat-dot' + (i === 0 ? ' beat-dot--accent' : '');
            holder.appendChild(dot);
        }
    }
    const dots = holder.children;
    for (let i = 0; i < dots.length; i++) {
        dots[i].classList.toggle('is-on', activeBeat === i);
    }
}

/**
 * Atualiza o display (BPM, compasso) a partir dos controles.
 */
function updateMetronomeDisplay() {
    const display = document.getElementById('metronomeDisplay');
    const bpmInput = document.getElementById('bpmInput');
    const slider = document.getElementById('bpmSlider');

    if (bpmInput) {
        let newBPM = parseInt(bpmInput.value, 10);
        if (isNaN(newBPM)) newBPM = tempoBPM;
        newBPM = Math.min(BPM_MAX, Math.max(BPM_MIN, newBPM));
        bpmInput.value = newBPM;
        tempoBPM = newBPM;
    }
    if (slider && parseInt(slider.value, 10) !== tempoBPM) slider.value = tempoBPM;
    if (display) display.innerText = `${tempoBPM} BPM`;

    const sigLabel = document.getElementById('timeSigLabel');
    if (sigLabel) sigLabel.innerText = `${beatsPerBar}/${beatUnit}`;

    renderBeatDots(-1);
}

/**
 * Define o BPM (presets, slider, tap, ±).
 * @param {number} bpm
 */
function setBPM(bpm) {
    const novoBPM = parseInt(bpm, 10);
    if (isNaN(novoBPM)) return;
    tempoBPM = Math.min(BPM_MAX, Math.max(BPM_MIN, novoBPM));
    const bpmInput = document.getElementById('bpmInput');
    if (bpmInput) bpmInput.value = tempoBPM;
    updateMetronomeDisplay();
    // Tocando: o scheduler usa tempoBPM no próximo tick — nada a reiniciar.
    // Avisa outros módulos (ex.: Base para praticar) para seguirem o mesmo BPM
    if (typeof document !== 'undefined' && typeof CustomEvent !== 'undefined') {
        document.dispatchEvent(new CustomEvent('bpm-changed', { detail: { bpm: tempoBPM, source: 'metronome' } }));
    }
}

/** Soma/subtrai no BPM (ex.: ±5). */
function nudgeBPM(delta) {
    setBPM(tempoBPM + (parseInt(delta, 10) || 0));
}

/**
 * Define o compasso. Aceita "4/4", "3/4", "6/8"...
 * @param {string} sig
 */
function setTimeSignature(sig) {
    const parts = String(sig).split('/');
    const b = parseInt(parts[0], 10);
    const u = parseInt(parts[1], 10);
    if (!b || !u) return;
    beatsPerBar = b;
    beatUnit = u;
    beat = 0;
    tickIndex = 0;
    const select = document.getElementById('timeSigSelect');
    if (select && select.value !== `${b}/${u}`) select.value = `${b}/${u}`;
    updateMetronomeDisplay();
}

/** Define a subdivisão por tempo (1, 2, 3 ou 4). */
function setSubdivision(n) {
    const v = parseInt(n, 10);
    if (!v || v < 1 || v > 4) return;
    subdivision = v;
    tickIndex = 0;
    const select = document.getElementById('subdivisionSelect');
    if (select && parseInt(select.value, 10) !== v) select.value = String(v);
    const btns = document.querySelectorAll('[data-subdivision]');
    for (let i = 0; i < btns.length; i++) {
        btns[i].classList.toggle('segmented__btn--active', parseInt(btns[i].getAttribute('data-subdivision'), 10) === v);
        btns[i].setAttribute('aria-pressed', parseInt(btns[i].getAttribute('data-subdivision'), 10) === v ? 'true' : 'false');
    }
}

/** Tap tempo: a média dos últimos intervalos vira o BPM. */
function tapTempo() {
    const now = Date.now();
    if (tapTimes.length && now - tapTimes[tapTimes.length - 1] > 2000) tapTimes = [];
    tapTimes.push(now);
    if (tapTimes.length > 6) tapTimes.shift();
    if (tapTimes.length >= 2) {
        let sum = 0;
        for (let i = 1; i < tapTimes.length; i++) sum += tapTimes[i] - tapTimes[i - 1];
        const avg = sum / (tapTimes.length - 1);
        setBPM(Math.round(60000 / avg));
    }
    const tapBtn = document.getElementById('tapTempoBtn');
    if (tapBtn) {
        tapBtn.classList.add('is-tapped');
        setTimeout(() => tapBtn.classList.remove('is-tapped'), 120);
    }
}

/**
 * Inicia / para o metrônomo.
 */
function startStopMetronome() {
    const bpmInput = document.getElementById('bpmInput');
    const startStopButton = document.getElementById('startStopButton');

    if (bpmInput) {
        const v = parseInt(bpmInput.value, 10);
        if (isNaN(v) || v < BPM_MIN || v > BPM_MAX) {
            bpmInput.value = Math.min(BPM_MAX, Math.max(BPM_MIN, isNaN(v) ? 120 : v));
        }
    }
    updateMetronomeDisplay();

    if (!isPlaying) {
        isPlaying = true;
        if (startStopButton) {
            startStopButton.innerText = '■ Parar';
            startStopButton.classList.add('is-playing');
        }
        ensureAudioContext();
        nextNoteTime = audioCtx.currentTime + 0.05;
        beat = 0;
        tickIndex = 0;
        notesInQueue = [];
        scheduler();
        requestAnimationFrame(updateVisualIndicator);
    } else {
        isPlaying = false;
        if (startStopButton) {
            startStopButton.innerText = '▶ Iniciar';
            startStopButton.classList.remove('is-playing');
        }
        clearTimeout(schedulerTimer);
        schedulerTimer = null;
        notesInQueue = [];
        renderBeatDots(-1);
        if (audioCtx && audioCtx.state !== 'closed') {
            audioCtx.suspend();
        }
    }
}

document.addEventListener("DOMContentLoaded", function () {
    setClickVolume(clickVolume); // reflete o volume salvo no slider
    const slider = document.getElementById('bpmSlider');
    if (slider) {
        slider.addEventListener('input', function () { setBPM(slider.value); });
    }
    const sigSelect = document.getElementById('timeSigSelect');
    if (sigSelect) {
        sigSelect.addEventListener('change', function () { setTimeSignature(sigSelect.value); });
    }
    updateMetronomeDisplay();
    setSubdivision(subdivision);
});
