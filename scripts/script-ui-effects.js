/* script-ui-effects.js — MusicPages v3 */
var UIEffects = (function(){
  'use strict';

  /* Ripple em botoes e cards */
  function addRipple(e){
    var el = e.currentTarget;
    var r  = el.querySelector('.ripple');
    if(r) r.remove();
    var rect = el.getBoundingClientRect();
    var sz   = Math.max(rect.width, rect.height)*2;
    var x    = (e.clientX||rect.left+rect.width/2)  - rect.left - sz/2;
    var y    = (e.clientY||rect.top +rect.height/2) - rect.top  - sz/2;
    var rEl  = document.createElement('span');
    rEl.className = 'ripple';
    rEl.style.cssText = 'width:'+sz+'px;height:'+sz+'px;left:'+x+'px;top:'+y+'px;';
    el.appendChild(rEl);
    rEl.addEventListener('animationend', function(){ rEl.remove(); });
  }

  function initRipple(){
    var els = document.querySelectorAll('button.rh, .chord-card.rh, .preset-btn.rh');
    for(var i=0;i<els.length;i++) els[i].addEventListener('mousedown', addRipple);
  }

  /* Scroll reveal */
  function initReveal(){
    if(!window.IntersectionObserver) return;
    var ids = ['chordVisualizerContainer','scaleCircleContainer',
               'circleOfFifthsContainer','fretboardContainer',
               'songsterrContainer','intervalosCard'];
    var obs = new IntersectionObserver(function(entries){
      entries.forEach(function(e){
        if(e.isIntersecting){
          e.target.style.animation='fadeUp 0.4s ease both';
          obs.unobserve(e.target);
        }
      });
    },{threshold:0.08});
    ids.forEach(function(id){
      var el=document.getElementById(id);
      if(el){ el.style.opacity='0'; obs.observe(el); }
    });
  }

  /* Cor do glow na torica do hero */
  var TONIC_GLOW = {
    'C':'rgba(255,80,80,.5)','C#':'rgba(140,0,0,.5)',
    'D':'rgba(60,130,255,.5)','D#':'rgba(30,60,160,.5)',
    'E':'rgba(50,200,80,.5)','F':'rgba(220,220,0,.5)',
    'F#':'rgba(160,130,0,.5)','G':'rgba(255,120,30,.5)',
    'G#':'rgba(180,70,0,.5)','A':'rgba(160,80,240,.5)',
    'A#':'rgba(100,30,160,.5)','B':'rgba(50,190,255,.5)'
  };
  function updateGlow(tonic){
    var el = document.querySelector('.scale-hero__tonica');
    if(!el) return;
    var g = TONIC_GLOW[tonic]||'rgba(184,240,0,.45)';
    el.style.textShadow = '0 0 60px '+g;
  }

  /* Beat pulse no display */
  function initBeat(){
    var ind = document.getElementById('clickIndicator');
    var disp= document.querySelector('.metronome-display');
    if(!ind||!disp||!window.MutationObserver) return;
    new MutationObserver(function(ms){
      ms.forEach(function(m){
        if(m.attributeName==='class'&&m.target.classList.contains('flash')){
          disp.style.transform='scale(1.08)';
          setTimeout(function(){ disp.style.transform=''; },90);
        }
      });
    }).observe(ind,{attributes:true});
  }

  /* Hero animacao ao mudar escala */
  function initScaleAnim(){
    document.addEventListener('scale-changed',function(e){
      var d=e&&e.detail;
      if(d&&d.tonica) updateGlow(d.tonica);
      var t=document.querySelector('.scale-hero__text');
      if(t){ t.style.animation='none'; void t.offsetWidth; t.style.animation='fadeUp 0.35s ease both'; }
    });
  }

  /* Brand click -> topo */
  function initBrand(){
    var b=document.querySelector('.topbar-brand');
    if(b) b.addEventListener('click',function(e){e.preventDefault();window.scrollTo({top:0,behavior:'smooth'});});
  }

  function init(){
    initRipple(); initReveal(); initBeat(); initScaleAnim(); initBrand();
    var t=document.getElementById('tonica');
    if(t) updateGlow(t.value);
  }

  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init);
  else init();

  if(typeof window!=='undefined') window.UIEffects={init:init};
  if(typeof module!=='undefined'&&module.exports) module.exports={init:init};
}());
