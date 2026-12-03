/**
 * script-player.js
 * Player de estudo (popup): toque uma música do YouTube ou um arquivo seu
 * (MP3/WAV, fica só no navegador) com controle de velocidade sem mudar a
 * afinação, loop A–B, volume da música, click de metrônomo por cima com
 * volume próprio e BPM — detectado automaticamente para arquivos, digitado
 * ou batido (tap) para YouTube.
 *
 * Sem build step, IIFE. Depende de FloatingPopup (popup) e AudioEngine (click).
 */

/* global document, window, FloatingPopup, AudioEngine, YT */

var StudyPlayer = (function () {
  'use strict';

  var YT_RATES = [0.5, 0.75, 1, 1.25, 1.5];
  var _popup = null;
  var _root = null;
  var _mode = 'youtube';         // 'youtube' | 'file'
  var _yt = null;                // YT.Player
  var _ytReady = false;
  var _ytPending = null;         // videoId aguardando a API
  var _audio = null;             // HTMLAudioElement (arquivo)
  var _audioUrl = null;
  var _rate = 1;
  var _loopA = null;
  var _loopB = null;
  var _loopOn = false;
  var _bpm = 0;
  var _clickOn = false;
  var _musicVol = 0.9;
  var _syncingBpm = false;
  var _currentFile = null;
  var _uiTimer = null;
  var _taps = [];
  var _objectUrlName = '';

  // ------------------------------------------------------------------
  // Helpers
  // ------------------------------------------------------------------
  function $(sel) { return _root ? _root.querySelector(sel) : null; }
  function _h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function fmt(s) { if (!isFinite(s) || s < 0) s = 0; var m = Math.floor(s / 60); var r = Math.floor(s % 60); return m + ':' + (r < 10 ? '0' : '') + r; }

  function parseYouTubeId(url) {
    var u = String(url || '').trim();
    var m = u.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
    if (m) return m[1];
    if (/^[A-Za-z0-9_-]{11}$/.test(u)) return u;
    return null;
  }

  // ------------------------------------------------------------------
  // Transporte genérico (abstrai YouTube × arquivo)
  // ------------------------------------------------------------------
  function isPlaying() {
    if (_mode === 'youtube') return !!(_yt && _ytReady && _yt.getPlayerState && _yt.getPlayerState() === 1);
    return !!(_audio && !_audio.paused);
  }
  function current() {
    if (_mode === 'youtube') return (_yt && _ytReady && _yt.getCurrentTime) ? _yt.getCurrentTime() : 0;
    return _audio ? _audio.currentTime : 0;
  }
  function duration() {
    if (_mode === 'youtube') return (_yt && _ytReady && _yt.getDuration) ? _yt.getDuration() : 0;
    return (_audio && isFinite(_audio.duration)) ? _audio.duration : 0;
  }
  function seek(t) {
    if (_mode === 'youtube') { if (_yt && _ytReady) _yt.seekTo(t, true); }
    else if (_audio) _audio.currentTime = t;
  }
  function play() {
    if (_mode === 'youtube') { if (_yt && _ytReady) _yt.playVideo(); }
    else if (_audio) _audio.play().catch(function () {});
  }
  function pause() {
    if (_mode === 'youtube') { if (_yt && _ytReady) _yt.pauseVideo(); }
    else if (_audio) _audio.pause();
  }
  function setRate(r) {
    _rate = r;
    if (_mode === 'youtube') { if (_yt && _ytReady) _yt.setPlaybackRate(r); }
    else if (_audio) { _audio.playbackRate = r; }
    _paintRate();
  }
  function setMusicVol(v) {
    _musicVol = v;
    if (_yt && _ytReady) _yt.setVolume(Math.round(v * 100));
    if (_audio) _audio.volume = v;
  }

  // ------------------------------------------------------------------
  // YouTube
  // ------------------------------------------------------------------
  function _loadYTApi() {
    if (window.YT && window.YT.Player) { _ytReady = _ytReady || false; _createYT(); return; }
    if (document.getElementById('yt-iframe-api')) return;
    var s = document.createElement('script');
    s.id = 'yt-iframe-api';
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = function () { _status('Não foi possível carregar o YouTube (sem conexão ou bloqueado).'); };
    var prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function () { if (typeof prev === 'function') prev(); _createYT(); };
    document.head.appendChild(s);
  }

  function _createYT() {
    if (_yt) return;
    var host = $('#spYt');
    if (!host || !window.YT || !window.YT.Player) return;
    _yt = new YT.Player(host, {
      width: '100%', height: '100%',
      videoId: _ytPending || '',
      playerVars: { rel: 0, modestbranding: 1, playsinline: 1, controls: 1 },
      events: {
        onReady: function () {
          _ytReady = true;
          _yt.setVolume(Math.round(_musicVol * 100));
          if (_ytPending) { _status('Vídeo carregado. Defina o BPM (digite ou bata o tempo) e ligue o click.'); }
        },
        onStateChange: function (e) {
          if (e.data === 1) _onPlay(); else _onPauseLike();
          try {
            var vd = _yt.getVideoData && _yt.getVideoData();
            if (vd && vd.video_id && vd.title) _touchHistory(vd.video_id, { title: vd.title });
          } catch (err) { /* ignore */ }
        },
        onError: function () { _status('Esse vídeo não pode ser incorporado. Tente outro link.'); }
      }
    });
  }

  function loadYouTube(url) {
    var id = parseYouTubeId(url);
    if (!id) { _status('Cole um link do YouTube válido (youtube.com/watch?v=… ou youtu.be/…).'); return; }
    _setMode('youtube');
    _ytPending = id;
    var remembered = _recallBpm();
    if (remembered) setBpm(remembered);
    _touchHistory(id, { bpm: remembered || 0 });
    if (_yt && _ytReady) { _yt.loadVideoById(id); _status(remembered ? 'Vídeo carregado. BPM lembrado: ' + remembered + '.' : 'Vídeo carregado. Defina o BPM (digite ou bata o tempo) e ligue o click.'); }
    else _loadYTApi();
    _resetLoop();
    try { window.localStorage.setItem('musicpages-player-yt', url); } catch (e) { /* ignore */ }
  }

  // ------------------------------------------------------------------
  // Arquivo local
  // ------------------------------------------------------------------
  function loadFile(file, fromStore) {
    if (!file) return;
    _setMode('file');
    _currentFile = file;
    var keep = $('#spKeep');
    if (keep && fromStore) keep.checked = true; // já está guardado
    if (_audioUrl) { URL.revokeObjectURL(_audioUrl); _audioUrl = null; }
    if (!_audio) {
      _audio = new Audio();
      _audio.preload = 'auto';
      try { _audio.preservesPitch = true; _audio.mozPreservesPitch = true; _audio.webkitPreservesPitch = true; } catch (e) { /* ignore */ }
      _audio.addEventListener('play', _onPlay);
      _audio.addEventListener('pause', _onPauseLike);
      _audio.addEventListener('ended', _onPauseLike);
    }
    _audioUrl = URL.createObjectURL(file);
    _objectUrlName = file.name;
    _audio.src = _audioUrl;
    _audio.volume = _musicVol;
    _audio.playbackRate = _rate;
    _resetLoop();
    $('#spFileName').textContent = file.name;
    $('#spFileMeta').textContent = Math.round(file.size / 1024 / 1024 * 10) / 10 + ' MB';
    $('#spDrop').hidden = true;
    $('#spFileCard').hidden = false;
    _audio.addEventListener('loadedmetadata', function onMeta() {
      _audio.removeEventListener('loadedmetadata', onMeta);
      _paintFileMeta();
    });
    var known = _recallBpm();
    if (known) { setBpm(known); _status('BPM lembrado para este arquivo: ' + known + '.'); _maybeKeep(file); return; }
    _status('Analisando o BPM…');
    _detectBpm(file).then(function (bpm) {
      if (bpm) { setBpm(bpm); _status('BPM detectado: ' + bpm + '. Ajuste se precisar; o click acompanha a velocidade.'); }
      else _status('Não consegui detectar o BPM — digite ou bata o tempo.');
      _maybeKeep(file);
    }).catch(function () { _status('Não consegui analisar o arquivo — digite o BPM.'); _maybeKeep(file); });
  }

  /**
   * Detecção de BPM: energia por janelas (onset) + autocorrelação entre
   * 60 e 200 BPM. Aproximada, mas boa para a maioria das músicas com bateria.
   */
  function _detectBpm(file) {
    return file.arrayBuffer().then(function (buf) {
      var Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return 0;
      var ac = new AC();
      return ac.decodeAudioData(buf.slice(0)).then(function (decoded) {
        var sr = decoded.sampleRate;
        var ch = decoded.getChannelData(0);
        var start = Math.floor(Math.min(decoded.duration, 30) * 0); // começa do início
        var len = Math.min(ch.length, Math.floor(sr * 60));          // até 60 s
        // Energia em janelas de ~11,6 ms
        var hop = 512;
        var frames = Math.floor((len - start) / hop);
        var energy = new Float32Array(frames);
        for (var f = 0; f < frames; f++) {
          var s = 0, base = start + f * hop;
          for (var i = 0; i < hop; i++) { var v = ch[base + i]; s += v * v; }
          energy[f] = s;
        }
        // Onset = aumento de energia (half-wave rectified difference)
        var onset = new Float32Array(frames);
        for (var k = 1; k < frames; k++) onset[k] = Math.max(0, energy[k] - energy[k - 1]);
        // Remove média
        var mean = 0; for (var m = 0; m < frames; m++) mean += onset[m]; mean /= frames || 1;
        for (var n = 0; n < frames; n++) onset[n] -= mean;
        // Autocorrelação para lags entre 200 BPM e 60 BPM
        var fps = sr / hop;
        var minLag = Math.floor(fps * 60 / 200), maxLag = Math.ceil(fps * 60 / 60);
        var best = 0, bestLag = 0;
        for (var lag = minLag; lag <= maxLag; lag++) {
          var acc = 0;
          for (var t = 0; t + lag < frames; t++) acc += onset[t] * onset[t + lag];
          // leve preferência por tempos "médios" (90–150) para evitar meio/dobro
          var bpmLag = 60 * fps / lag;
          var w = 1 - Math.abs(bpmLag - 120) / 240;
          acc *= (0.7 + 0.3 * w);
          if (acc > best) { best = acc; bestLag = lag; }
        }
        try { ac.close(); } catch (e) { /* ignore */ }
        if (!bestLag) return 0;
        var bpm = Math.round(60 * fps / bestLag);
        return bpm;
      });
    });
  }

  // ------------------------------------------------------------------
  // Click = o metrônomo da página (um só click, com compasso/subdivisão/volume
  // configuráveis lá). O player só liga/desliga e mantém o BPM efetivo.
  // ------------------------------------------------------------------
  function _metroAvailable() {
    return typeof window.startStopMetronome === 'function' && typeof window.isMetronomePlaying === 'function' && typeof window.setBPM === 'function';
  }
  function _effectiveBpm() { return Math.round(_bpm * _rate); }

  /** Liga o metrônomo no BPM efetivo (reinicia para alinhar no tempo 1 se resync). */
  function _startClick(resync) {
    if (!_metroAvailable() || !_bpm) return;
    _syncingBpm = true;
    try { window.setBPM(_effectiveBpm()); } catch (e) { /* ignore */ }
    _syncingBpm = false;
    if (window.isMetronomePlaying()) {
      if (resync) { window.startStopMetronome(); window.startStopMetronome(); }
    } else {
      window.startStopMetronome();
    }
  }

  function _stopClick() {
    if (_metroAvailable() && window.isMetronomePlaying()) window.startStopMetronome();
  }

  function setClick(on) {
    _clickOn = !!on;
    var b = $('#spClick');
    if (b) { b.setAttribute('aria-pressed', _clickOn ? 'true' : 'false'); b.classList.toggle('is-on', _clickOn); }
    if (_clickOn) {
      if (!_bpm) { _status('Defina o BPM (digite ou use o Tap) para ligar o click.'); _clickOn = false; if (b) { b.setAttribute('aria-pressed', 'false'); b.classList.remove('is-on'); } return; }
      if (isPlaying()) _startClick(true);
    } else {
      _stopClick();
    }
  }

  function syncClick() { if (_clickOn) _startClick(true); else setClick(true); }

  function openMetronome() {
    var item = document.querySelector('[data-popup="metronome"]');
    if (item) item.click();
  }

  function setBpm(v) {
    _bpm = Math.max(0, Math.round(v || 0));
    var inp = $('#spBpm'); if (inp && String(inp.value) !== String(_bpm)) inp.value = _bpm || '';
    _paintRate();
    if (_clickOn && isPlaying()) _startClick(false);
    _rememberBpm();
    if (_mode === 'file') _paintFileMeta();
  }

  function tap() {
    var now = performance.now();
    if (_taps.length && now - _taps[_taps.length - 1] > 2000) _taps = [];
    _taps.push(now);
    if (_taps.length >= 3) {
      var d = 0; for (var i = 1; i < _taps.length; i++) d += _taps[i] - _taps[i - 1];
      d /= (_taps.length - 1);
      setBpm(60000 / d);
    }
    if (_taps.length > 8) _taps.shift();
    if (_clickOn && isPlaying()) _startClick(true);
  }

  // ------------------------------------------------------------------
  // Histórico do YouTube (últimos 20) e arquivos guardados (IndexedDB)
  // ------------------------------------------------------------------
  var HIST_KEY = 'musicpages-player-history';
  function _loadHist() { try { return JSON.parse(window.localStorage.getItem(HIST_KEY) || '[]') || []; } catch (e) { return []; } }
  function _saveHist(h) { try { window.localStorage.setItem(HIST_KEY, JSON.stringify(h.slice(0, 20))); } catch (e) { /* ignore */ } }

  function _touchHistory(id, extra) {
    if (!id) return;
    var h = _loadHist().filter(function (x) { return x.id !== id; });
    var prev = _loadHist().filter(function (x) { return x.id === id; })[0] || {};
    var item = { id: id, url: 'https://www.youtube.com/watch?v=' + id, title: prev.title || '', bpm: prev.bpm || 0, at: Date.now() };
    if (extra) { if (extra.title) item.title = extra.title; if (extra.bpm) item.bpm = extra.bpm; }
    h.unshift(item);
    _saveHist(h);
    _renderHistory();
  }

  function _ago(ts) {
    var d = (Date.now() - ts) / 60000;
    if (d < 60) return 'há ' + Math.max(1, Math.round(d)) + ' min';
    if (d < 1440) return 'há ' + Math.round(d / 60) + ' h';
    return 'há ' + Math.round(d / 1440) + ' d';
  }

  function _renderHistory() {
    var box = $('#spHistory');
    if (!box) return;
    var h = _loadHist();
    box.innerHTML = '';
    if (!h.length) { box.hidden = true; return; }
    box.hidden = false;
    var head = _h('div', 'sp-block__t', 'Recentes <span class="sp-muted">(' + h.length + ')</span>');
    var clear = _h('button', 'btn-xs btn-ghost', 'limpar');
    clear.type = 'button';
    clear.addEventListener('click', function () { _saveHist([]); _renderHistory(); });
    head.appendChild(clear);
    box.appendChild(head);
    var list = _h('div', 'sp-hist');
    h.forEach(function (it) {
      var row = _h('button', 'sp-hist__item', '');
      row.type = 'button';
      row.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>' +
        '<span class="sp-hist__title"></span><span class="sp-hist__meta"></span>';
      row.querySelector('.sp-hist__title').textContent = it.title || it.url.replace('https://www.', '');
      row.querySelector('.sp-hist__meta').textContent = (it.bpm ? it.bpm + ' BPM · ' : '') + _ago(it.at);
      row.title = it.url;
      row.addEventListener('click', function () { $('#spUrl').value = it.url; loadYouTube(it.url); if (it.bpm) setBpm(it.bpm); });
      list.appendChild(row);
    });
    box.appendChild(list);
  }

  // --- Arquivos guardados no navegador (IndexedDB) ---
  var DB_NAME = 'musicpages-player', DB_STORE = 'files';
  function _db() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) return reject(new Error('sem IndexedDB'));
      var req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () { var db = req.result; if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE, { keyPath: 'name' }); };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }
  function _dbAll() {
    return _db().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(DB_STORE, 'readonly'); var st = tx.objectStore(DB_STORE); var out = [];
        var cur = st.openCursor();
        cur.onsuccess = function () { var c = cur.result; if (c) { var v = c.value; out.push({ name: v.name, size: v.size, type: v.type, bpm: v.bpm || 0, at: v.at || 0 }); c.continue(); } else resolve(out); };
        cur.onerror = function () { reject(cur.error); };
      });
    });
  }
  function _dbGet(name) {
    return _db().then(function (db) {
      return new Promise(function (resolve, reject) {
        var req = db.transaction(DB_STORE, 'readonly').objectStore(DB_STORE).get(name);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { reject(req.error); };
      });
    });
  }
  function _dbPut(rec) {
    return _db().then(function (db) {
      return new Promise(function (resolve, reject) {
        var req = db.transaction(DB_STORE, 'readwrite').objectStore(DB_STORE).put(rec);
        req.onsuccess = function () { resolve(true); };
        req.onerror = function () { reject(req.error); };
      });
    });
  }
  function _dbDel(name) {
    return _db().then(function (db) {
      return new Promise(function (resolve, reject) {
        var req = db.transaction(DB_STORE, 'readwrite').objectStore(DB_STORE).delete(name);
        req.onsuccess = function () { resolve(true); };
        req.onerror = function () { reject(req.error); };
      });
    });
  }

  function saveCurrentFile(file) {
    if (!file) return Promise.resolve(false);
    var rec = { name: file.name, size: file.size, type: file.type, blob: file, bpm: _bpm || 0, at: Date.now() };
    return _dbPut(rec).then(function () {
      try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* ignore */ }
      _renderSavedFiles();
      return true;
    }).catch(function () { _status('Não consegui guardar o arquivo neste navegador (sem espaço ou modo privado).'); return false; });
  }

  /** Guarda o arquivo no navegador se a opção estiver marcada. */
  function _maybeKeep(file) {
    var keep = $('#spKeep');
    if (keep && keep.checked && file) saveCurrentFile(file);
  }

  function _fmtSize(b) { return b > 1048576 ? (Math.round(b / 104857.6) / 10) + ' MB' : Math.round(b / 1024) + ' KB'; }

  function _renderSavedFiles() {
    var box = $('#spSaved');
    if (!box) return;
    _dbAll().then(function (items) {
      box.innerHTML = '';
      if (!items.length) { box.hidden = true; return; }
      box.hidden = false;
      items.sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
      var total = items.reduce(function (acc, it) { return acc + (it.size || 0); }, 0);
      var head = _h('div', 'sp-block__t', 'Arquivos guardados <span class="sp-muted">(' + items.length + ' · ' + _fmtSize(total) + ' neste navegador)</span>');
      box.appendChild(head);
      var list = _h('div', 'sp-hist');
      items.forEach(function (it) {
        var wrap = _h('div', 'sp-hist__wrap');
        var row = _h('button', 'sp-hist__item', '');
        row.type = 'button';
        row.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V6l12-2v12"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>' +
          '<span class="sp-hist__title"></span><span class="sp-hist__meta"></span>';
        row.querySelector('.sp-hist__title').textContent = it.name;
        row.querySelector('.sp-hist__meta').textContent = (it.bpm ? it.bpm + ' BPM · ' : '') + _fmtSize(it.size) + (it.at ? ' · ' + _ago(it.at) : '');
        row.addEventListener('click', function () {
          _dbGet(it.name).then(function (rec) {
            if (!rec || !rec.blob) { _status('Arquivo não encontrado no navegador.'); return; }
            var f = rec.blob;
            if (!(f instanceof File)) { try { f = new File([rec.blob], rec.name, { type: rec.type || 'audio/mpeg' }); } catch (e) { f = rec.blob; f.name = rec.name; } }
            loadFile(f, true);
            if (rec.bpm) setBpm(rec.bpm);
          });
        });
        var x = _h('button', 'sp-fav__rm', '\u00D7');
        x.type = 'button';
        x.setAttribute('aria-label', 'Remover ' + it.name + ' do navegador');
        x.addEventListener('click', function (e) { e.stopPropagation(); _dbDel(it.name).then(_renderSavedFiles); });
        wrap.appendChild(row); wrap.appendChild(x);
        list.appendChild(wrap);
      });
      box.appendChild(list);
    }).catch(function () { box.hidden = true; });
  }

  // ------------------------------------------------------------------
  // Bases sugeridas por escala (busca no YouTube + favoritos salvos)
  // ------------------------------------------------------------------
  var EN_SCALE = {
    maior: 'major', jonico: 'major', menor_natural: 'minor', eolio: 'minor', menor_harmonica: 'harmonic minor', menor_melodica: 'melodic minor',
    dorico: 'dorian', frigio: 'phrygian', lidio: 'lydian', mixolidio: 'mixolydian', locrio: 'locrian',
    pentatonica_maior: 'major pentatonic', pentatonica_menor: 'minor pentatonic', blues_maior: 'major blues', blues_menor: 'blues',
    diminuta_tom_e_semitom: 'diminished', diminuta_semitom_e_tom: 'half-whole diminished', tons_inteiros: 'whole tone', cromatica: 'chromatic',
    egipcia: 'suspended pentatonic', hirajoshi: 'hirajoshi', iwato: 'iwato', man_gong: 'minor pentatonic', ritusen: 'major pentatonic',
    dupla_harmonica_maior: 'double harmonic', menor_hungara: 'hungarian minor', frigio_dominante: 'phrygian dominant', maior_harmonica: 'harmonic major'
  };
  // Grafia mais comum nos títulos de backing tracks
  var EN_ROOT = { 'C#': 'C#', 'D#': 'Eb', 'F#': 'F#', 'G#': 'Ab', 'A#': 'Bb' };
  var STYLES = [['', 'Qualquer estilo'], ['rock', 'Rock'], ['blues', 'Blues'], ['jazz', 'Jazz'], ['metal', 'Metal'], ['funk', 'Funk'], ['ballad', 'Balada'], ['slow', 'Lento']];
  var _scale = { tonica: 'C', tipo: 'maior' };

  function _scaleKey() { return _scale.tonica + '|' + _scale.tipo; }
  function _scaleLabelPt() {
    var sel = document.getElementById('tipoEscala');
    var opt = sel && sel.querySelector('option[value="' + _scale.tipo + '"]');
    return _scale.tonica.replace('#', '\u266F') + ' ' + (opt ? opt.textContent : _scale.tipo);
  }
  function _query(style) {
    var root = EN_ROOT[_scale.tonica] || _scale.tonica;
    var sc = EN_SCALE[_scale.tipo] || _scale.tipo.replace(/_/g, ' ');
    return (root + ' ' + sc + ' ' + (style ? style + ' ' : '') + 'backing track').replace(/\s+/g, ' ').trim();
  }
  function _searchUrl(style) {
    return 'https://www.youtube.com/results?search_query=' + encodeURIComponent(_query(style));
  }

  // BPM lembrado por vídeo (id) e por arquivo (nome)
  function _bpmKey() {
    if (_mode === 'youtube') return _ytPending ? 'yt:' + _ytPending : null;
    return _objectUrlName ? 'file:' + _objectUrlName : null;
  }
  function _loadBpms() { try { return JSON.parse(window.localStorage.getItem('musicpages-player-bpm') || '{}') || {}; } catch (e) { return {}; } }
  function _rememberBpm() {
    var k = _bpmKey();
    if (!k || !_bpm) return;
    var all = _loadBpms(); all[k] = _bpm;
    try { window.localStorage.setItem('musicpages-player-bpm', JSON.stringify(all)); } catch (e) { /* ignore */ }
    if (_mode === 'file' && _objectUrlName) {
      _dbGet(_objectUrlName).then(function (rec) { if (rec && rec.bpm !== _bpm) { rec.bpm = _bpm; _dbPut(rec).then(_renderSavedFiles); } }).catch(function () {});
    }
    if (_mode === 'youtube' && _ytPending) {
      var hist = _loadHist(), hc = false;
      hist.forEach(function (it) { if (it.id === _ytPending && it.bpm !== _bpm) { it.bpm = _bpm; hc = true; } });
      if (hc) { _saveHist(hist); _renderHistory(); }
    }
    // Favorito desta escala com o mesmo vídeo: guarda o BPM nele também
    if (_mode === 'youtube' && _ytPending) {
      var favs = _loadFavs(), changed = false;
      Object.keys(favs).forEach(function (sk) {
        favs[sk].forEach(function (f) { if (f.id === _ytPending && f.bpm !== _bpm) { f.bpm = _bpm; changed = true; } });
      });
      if (changed) _saveFavs(favs);
    }
  }
  function _recallBpm() {
    var k = _bpmKey();
    if (!k) return 0;
    return _loadBpms()[k] || 0;
  }

  function _paintFileMeta() {
    var m = $('#spFileMeta');
    if (!m || !_audio) return;
    var parts = [];
    if (isFinite(_audio.duration)) parts.push(fmt(_audio.duration));
    if (_bpm) parts.push(_bpm + ' BPM');
    m.textContent = parts.join(' \u00B7 ');
  }

  function _loadFavs() { try { return JSON.parse(window.localStorage.getItem('musicpages-player-favs') || '{}') || {}; } catch (e) { return {}; } }
  function _saveFavs(f) { try { window.localStorage.setItem('musicpages-player-favs', JSON.stringify(f)); } catch (e) { /* ignore */ } }

  function saveFavorite() {
    var url = $('#spUrl').value;
    var id = parseYouTubeId(url);
    if (!id) { _status('Carregue um vídeo do YouTube primeiro para salvá-lo como base.'); return; }
    var name = window.prompt('Nome para esta base (' + _scaleLabelPt() + '):', '');
    if (name === null) return;
    var favs = _loadFavs();
    var key = _scaleKey();
    favs[key] = (favs[key] || []).filter(function (f) { return f.id !== id; });
    favs[key].unshift({ id: id, name: (name || '').trim() || ('Base ' + (favs[key].length + 1)), url: 'https://www.youtube.com/watch?v=' + id, bpm: _bpm || 0 });
    favs[key] = favs[key].slice(0, 12);
    _saveFavs(favs);
    _renderSuggestions();
    _status('Base salva para ' + _scaleLabelPt() + '. Ela aparece sempre que essa escala estiver selecionada.');
  }

  function _renderSuggestions() {
    var box = $('#spSuggest');
    if (!box) return;
    box.innerHTML = '';
    var head = _h('div', 'sp-block__t', 'Bases para <b>' + _scaleLabelPt() + '</b> <span class="sp-muted">(escala selecionada no topo)</span>');
    box.appendChild(head);

    // Favoritos
    var favs = _loadFavs()[_scaleKey()] || [];
    if (favs.length) {
      var fr = _h('div', 'sp-row sp-favs');
      favs.forEach(function (f) {
        var b = _h('button', 'chip sp-fav', '\u2605 ' + f.name + (f.bpm ? ' <small>' + f.bpm + ' BPM</small>' : ''));
        b.type = 'button';
        b.title = f.url + (f.bpm ? ' \u00B7 ' + f.bpm + ' BPM' : '');
        b.addEventListener('click', function () { $('#spUrl').value = f.url; loadYouTube(f.url); if (f.bpm) setBpm(f.bpm); });
        var x = _h('button', 'sp-fav__rm', '\u00D7');
        x.type = 'button';
        x.setAttribute('aria-label', 'Remover ' + f.name);
        x.addEventListener('click', function (e) {
          e.stopPropagation();
          var all = _loadFavs();
          all[_scaleKey()] = (all[_scaleKey()] || []).filter(function (g) { return g.id !== f.id; });
          _saveFavs(all);
          _renderSuggestions();
        });
        var wrap = _h('span', 'sp-fav-wrap');
        wrap.appendChild(b); wrap.appendChild(x);
        fr.appendChild(wrap);
      });
      box.appendChild(fr);
    }

    // Buscas prontas no YouTube
    var row = _h('div', 'sp-row');
    row.appendChild(_h('span', 'sp-note', 'Buscar no YouTube:'));
    STYLES.forEach(function (st) {
      var a = _h('a', 'chip sp-search', st[1]);
      a.href = _searchUrl(st[0]);
      a.target = '_blank';
      a.rel = 'noopener';
      a.title = _query(st[0]);
      row.appendChild(a);
    });
    box.appendChild(row);
    box.appendChild(_h('p', 'sp-note', 'Abre a busca numa aba nova; copie o link do vídeo que gostar, cole acima e clique em \u2605 Salvar — da próxima vez ele aparece aqui.'));
  }

  // ------------------------------------------------------------------
  // Loop A–B e UI
  // ------------------------------------------------------------------
  function _resetLoop() { _loopA = null; _loopB = null; _loopOn = false; _paintLoop(); }

  function _paintLoop() {
    var a = $('#spA'), b = $('#spB'), l = $('#spLoop');
    if (a) a.textContent = _loopA == null ? 'A' : 'A ' + fmt(_loopA);
    if (b) b.textContent = _loopB == null ? 'B' : 'B ' + fmt(_loopB);
    if (l) { l.setAttribute('aria-pressed', _loopOn ? 'true' : 'false'); l.classList.toggle('is-on', _loopOn); l.disabled = !(_loopA != null && _loopB != null); }
  }

  function _paintRate() {
    var lbl = $('#spRateVal');
    if (lbl) lbl.textContent = Math.round(_rate * 100) + '%' + (_bpm ? ' · ' + Math.round(_bpm * _rate) + ' BPM efetivo' : '');
    var btns = _root ? _root.querySelectorAll('.sp-rate') : [];
    for (var i = 0; i < btns.length; i++) btns[i].classList.toggle('segmented__btn--active', Number(btns[i].getAttribute('data-rate')) === _rate);
  }

  function _status(msg) { var s = $('#spStatus'); if (s) s.textContent = msg; }

  function _onPlay() {
    if (_clickOn) _startClick(true);
    window.clearInterval(_uiTimer);
    _uiTimer = window.setInterval(_tickUI, 100);
    var p = $('#spPlay'); if (p) p.textContent = '❚❚ Pausar';
  }
  function _onPauseLike() {
    if (_clickOn) _stopClick();
    window.clearInterval(_uiTimer);
    _tickUI();
    var p = $('#spPlay'); if (p) p.textContent = '▶ Tocar';
  }

  function _tickUI() {
    var t = current(), d = duration();
    var tl = $('#spTime'); if (tl) tl.textContent = fmt(t) + ' / ' + fmt(d);
    var bar = $('#spSeek'); if (bar && d) { bar.max = Math.floor(d); if (!bar.matches(':active')) bar.value = Math.floor(t); }
    if (_loopOn && _loopA != null && _loopB != null && _loopB > _loopA && t >= _loopB - 0.05) {
      seek(_loopA);
      if (_clickOn) _startClick(true);
    }
  }

  function _setMode(mode) {
    _mode = mode;
    var tabs = _root.querySelectorAll('.sp-tab');
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('segmented__btn--active', tabs[i].getAttribute('data-mode') === mode);
    $('#spYtPane').hidden = mode !== 'youtube';
    $('#spFilePane').hidden = mode !== 'file';
    if (mode === 'youtube' && _audio && !_audio.paused) _audio.pause();
    if (mode === 'file' && _yt && _ytReady) { try { _yt.pauseVideo(); } catch (e) { /* ignore */ }
    }
  }

  function _build() {
    _root = document.getElementById('playerContainer');
    if (!_root) return;
    _root.innerHTML =
      '<div class="sp">' +
      '  <div class="segmented sp-tabs">' +
      '    <button type="button" class="segmented__btn sp-tab segmented__btn--active" data-mode="youtube">YouTube</button>' +
      '    <button type="button" class="segmented__btn sp-tab" data-mode="file">Arquivo (MP3/WAV)</button>' +
      '  </div>' +
      '  <div id="spYtPane" class="sp-pane">' +
      '    <div id="spHistory" class="sp-block sp-suggest" hidden></div>' +
      '    <div id="spSuggest" class="sp-block sp-suggest"></div>' +
      '    <div class="sp-row"><input id="spUrl" class="sp-input" type="url" placeholder="Cole o link do YouTube (youtube.com/watch?v=…)" aria-label="Link do YouTube"><button type="button" id="spLoadYt" class="btn-sm">Carregar</button><button type="button" id="spFav" class="btn-sm btn-ghost" title="Salvar este vídeo como base para a escala selecionada">\u2605 Salvar</button></div>' +
      '    <div class="sp-video"><div id="spYt"></div></div>' +
      '    <p class="sp-note">O YouTube não deixa ler o áudio, então o BPM você digita ou bate no botão <b>Tap</b>. A velocidade muda sem alterar a afinação.</p>' +
      '  </div>' +
      '  <div id="spFilePane" class="sp-pane" hidden>' +
      '    <div id="spDrop" class="sp-drop" role="button" tabindex="0" aria-label="Escolher ou soltar um arquivo de áudio">' +
      '      <svg class="sp-drop__icon" viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg>' +
      '      <div class="sp-drop__text"><b>Arraste a música para cá</b><span>ou</span></div>' +
      '      <span class="btn-sm sp-drop__btn">Escolher arquivo (MP3, WAV, M4A…)</span>' +
      '      <small class="sp-drop__hint">O arquivo fica só no seu navegador — nada é enviado. O BPM é detectado automaticamente.</small>' +
      '      <input id="spFile" type="file" accept="audio/*" hidden>' +
      '    </div>' +
      '    <div id="spSaved" class="sp-block sp-suggest" hidden></div>' +
      '    <div id="spFileCard" class="sp-filecard" hidden>' +
      '      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V6l12-2v12"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>' +
      '      <div class="sp-filecard__body"><b id="spFileName"></b><span id="spFileMeta" class="sp-muted"></span></div>' +
      '      <button type="button" id="spFileChange" class="btn-xs btn-ghost">Trocar</button>' +
      '    </div>' +
      '    <label class="sp-keep"><input id="spKeep" type="checkbox" checked> Guardar neste navegador para abrir de novo depois (fica só no seu computador; remova quando quiser)</label>' +
      '  </div>' +
      '  <div class="sp-transport">' +
      '    <button type="button" id="spPlay" class="btn-sm sp-play">▶ Tocar</button>' +
      '    <input id="spSeek" class="sp-seek" type="range" min="0" max="100" value="0" aria-label="Posição">' +
      '    <span id="spTime" class="sp-time">0:00 / 0:00</span>' +
      '  </div>' +
      '  <div class="sp-grid">' +
      '    <div class="sp-block"><div class="sp-block__t">Velocidade <span id="spRateVal" class="sp-muted">100%</span></div>' +
      '      <div class="segmented">' + YT_RATES.map(function (r) { return '<button type="button" class="segmented__btn sp-rate' + (r === 1 ? ' segmented__btn--active' : '') + '" data-rate="' + r + '">' + (r * 100) + '%</button>'; }).join('') + '</div></div>' +
      '    <div class="sp-block"><div class="sp-block__t">Trecho em loop</div>' +
      '      <div class="sp-row"><button type="button" id="spA" class="btn-sm">A</button><button type="button" id="spB" class="btn-sm">B</button><button type="button" id="spLoop" class="btn-sm" aria-pressed="false" disabled>Repetir A–B</button><button type="button" id="spLoopClear" class="btn-xs btn-ghost">limpar</button></div>' +
      '      <p class="sp-note">Toque <b>A</b> no início do trecho e <b>B</b> no fim; ligue "Repetir".</p></div>' +
      '    <div class="sp-block"><div class="sp-block__t">Click (metrônomo por cima)</div>' +
      '      <div class="sp-row"><label class="sp-lbl">BPM <input id="spBpm" class="sp-input sp-input--sm" type="number" min="30" max="300" placeholder="—"></label><button type="button" id="spTap" class="btn-sm">Tap</button><button type="button" id="spClick" class="btn-sm" aria-pressed="false">Click</button><button type="button" id="spSync" class="btn-xs btn-ghost" title="Reinicia o click no tempo 1 (aperte no tempo forte)">Sincronizar no 1</button></div>' +
      '      <p class="sp-note">O click é o metrônomo da página, no BPM efetivo (a 75% toca a 75% do BPM). Compasso, subdivisão (colcheias, tercinas…) e volume: <button type="button" id="spOpenMetro" class="sp-link">abrir metrônomo</button>.</p></div>' +
      '    <div class="sp-block"><div class="sp-block__t">Volume da música</div>' +
      '      <label class="sp-vol">Música <input id="spMusicVol" type="range" min="0" max="100" value="90"></label></div>' +
      '  </div>' +
      '  <p id="spStatus" class="sp-status" aria-live="polite">Cole um link do YouTube ou escolha um arquivo.</p>' +
      '</div>';

    // Tabs
    var tabs = _root.querySelectorAll('.sp-tab');
    for (var i = 0; i < tabs.length; i++) tabs[i].addEventListener('click', function () { _setMode(this.getAttribute('data-mode')); });

    $('#spLoadYt').addEventListener('click', function () { loadYouTube($('#spUrl').value); });
    $('#spFav').addEventListener('click', saveFavorite);
    $('#spUrl').addEventListener('keydown', function (e) { if (e.key === 'Enter') loadYouTube($('#spUrl').value); });
    $('#spFile').addEventListener('change', function (e) { loadFile(e.target.files && e.target.files[0]); e.target.value = ''; });
    var drop = $('#spDrop');
    drop.addEventListener('click', function () { $('#spFile').click(); });
    drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#spFile').click(); } });
    ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('is-over'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('is-over'); }); });
    drop.addEventListener('drop', function (e) {
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (!f) return;
      if (!/^audio\//.test(f.type) && !/\.(mp3|wav|m4a|ogg|flac|aac)$/i.test(f.name)) { _status('Esse arquivo não parece ser de áudio (MP3, WAV, M4A, OGG, FLAC).'); return; }
      loadFile(f);
    });
    $('#spFileChange').addEventListener('click', function () { $('#spFile').click(); });
    $('#spKeep').addEventListener('change', function (e) {
      if (!_currentFile) return;
      if (e.target.checked) saveCurrentFile(_currentFile);
      else _dbDel(_currentFile.name).then(_renderSavedFiles).catch(function () {});
    });

    $('#spPlay').addEventListener('click', function () { if (isPlaying()) pause(); else play(); });
    $('#spSeek').addEventListener('input', function (e) { seek(Number(e.target.value)); });

    var rates = _root.querySelectorAll('.sp-rate');
    for (var r = 0; r < rates.length; r++) rates[r].addEventListener('click', function () { setRate(Number(this.getAttribute('data-rate'))); if (_clickOn && isPlaying()) _startClick(false); });

    $('#spA').addEventListener('click', function () { _loopA = current(); if (_loopB != null && _loopB <= _loopA) _loopB = null; _paintLoop(); });
    $('#spB').addEventListener('click', function () { _loopB = current(); if (_loopA == null || _loopB <= _loopA) { _loopA = 0; } _paintLoop(); });
    $('#spLoop').addEventListener('click', function () { _loopOn = !_loopOn; _paintLoop(); if (_loopOn && _loopA != null) seek(_loopA); });
    $('#spLoopClear').addEventListener('click', _resetLoop);

    $('#spBpm').addEventListener('input', function (e) { setBpm(Number(e.target.value)); });
    $('#spTap').addEventListener('click', tap);
    $('#spClick').addEventListener('click', function () { setClick(!_clickOn); });
    $('#spSync').addEventListener('click', syncClick);

    $('#spMusicVol').addEventListener('input', function (e) { setMusicVol(Number(e.target.value) / 100); });
    $('#spOpenMetro').addEventListener('click', openMetronome);

    try {
      var last = window.localStorage.getItem('musicpages-player-yt');
      if (last) $('#spUrl').value = last;
    } catch (e) { /* ignore */ }
  }

  function _registerPopup() {
    if (typeof FloatingPopup === 'undefined' || !FloatingPopup.create) return;
    _popup = FloatingPopup.create({
      id: 'player-popup',
      title: 'Player de estudo',
      contentSelector: '#playerContainer',
      menuItemSelector: '[data-popup="player"]',
      size: { width: '560px', height: 'auto' },
      onOpen: function () { if (_mode === 'youtube' && !_yt) _loadYTApi(); },
      onClose: function () { pause(); _stopClick(); }
    });
    var items = document.querySelectorAll('[data-popup="player"]');
    for (var i = 0; i < items.length; i++) {
      items[i].addEventListener('click', function (e) {
        e.preventDefault();
        if (_popup.isOpen()) { if (FloatingPopup.ZIndexManager) FloatingPopup.ZIndexManager.bringToFront(_popup.getElement()); }
        else _popup.open();
      });
    }
  }

  function init() {
    _build();
    _registerPopup();
    var ts = document.getElementById('tonica'), tt = document.getElementById('tipoEscala');
    if (ts && ts.value) _scale.tonica = ts.value;
    if (tt && tt.value) _scale.tipo = tt.value;
    _renderSuggestions();
    _renderHistory();
    _renderSavedFiles();
    document.addEventListener('scale-changed', function (e) {
      var d = e.detail || {};
      if (d.tonica) _scale.tonica = d.tonica;
      if (d.tipoEscala) _scale.tipo = d.tipoEscala;
      _renderSuggestions();
    });
    document.addEventListener('visibilitychange', function () { if (document.hidden) _stopClick(); });
  }

  if (typeof document !== 'undefined') {
    // Depois do script-floating-popup (que cria os outros popups no DOMContentLoaded)
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { window.setTimeout(init, 0); });
    else window.setTimeout(init, 0);
  }

  return { init: init, openMetronome: openMetronome, saveFavorite: saveFavorite, searchQuery: _query, loadYouTube: loadYouTube, loadFile: loadFile, parseYouTubeId: parseYouTubeId, setBpm: setBpm, setRate: setRate, setClick: setClick, tap: tap };
}());

if (typeof module !== 'undefined' && module.exports) {
  module.exports = StudyPlayer;
}
