/* Odak music player: local-only preferences, approved asset manifest, dual-player fades. */
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const MODES={
    focus:{name:'Derin Odak',symbol:'◉',tone:'focus'},
    creative:{name:'Yaratıcı Akış',symbol:'✦',tone:'creative'},
    calm:{name:'Sakinleş',symbol:'≈',tone:'calm-tone'},
    energy:{name:'Enerji',symbol:'↗',tone:'energy'},
    break:{name:'Mola',symbol:'☼',tone:'break-tone'}
  };
  const defaults={mood:'focus',volume:55,mute:false,shuffle:true,follow:true};
  const KEY='odak-music-v2';
  let prefs={...defaults};
  try{prefs={...defaults,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch{}
  if(!MODES[prefs.mood])prefs.mood='focus';
  prefs.volume=Number.isFinite(+prefs.volume)?Math.max(0,Math.min(100,+prefs.volume)):55;
  for(const key of ['mute','shuffle','follow'])prefs[key]=typeof prefs[key]==='boolean'?prefs[key]:defaults[key];
  const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify(prefs))}catch{}};
  const imported=[];
  const supplied=Array.isArray(window.ODAK_MUSIC_TRACKS)?window.ODAK_MUSIC_TRACKS:[];
  const catalog=[]; const ids=new Set();
  for(const row of supplied){
    if(!row||typeof row.id!=='string'||!row.id||ids.has(row.id)||!MODES[row.mood]||typeof row.title!=='string'||!row.title.trim()||typeof row.src!=='string')continue;
    // Only local project audio, no network streams or path traversal.
    if(!/^audio\/[A-Za-z0-9_% .\/-]+\.(mp3|m4a|wav|ogg|opus|flac|aac)$/i.test(row.src)||row.src.includes('..'))continue;
    ids.add(row.id);
    catalog.push({id:row.id,title:row.title.trim(),mood:row.mood,src:row.src,artist:typeof row.artist==='string'?row.artist:'Özgün müzik',gainDb:Number.isFinite(+row.gainDb)?Math.max(-20,Math.min(0,+row.gainDb)):0});
  }
  const pool=()=>catalog.concat(imported).filter(t=>t.mood===prefs.mood);
  let current=null,bag=[],history=[],historyForward=[],seq=0;
  let active=0,transition=null,pending=null,raf=0,playing=false,switching=false,intent=0,followingPaused=false,manuallyPaused=false,manualIndependent=false;
  const players=[new Audio(),new Audio()],trackGain=[1,1];
  players.forEach(a=>{a.preload='metadata';a.loop=false});
  const clock=t=>Number.isFinite(t)&&t>=0?Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'):'0:00';
  const level=()=>prefs.mute?0:prefs.volume/100;
  const gain=t=>Math.pow(10,Math.max(-20,Math.min(0,t?.gainDb||0))/20);
  const trackLevel=i=>level()*trackGain[i];
  const status=t=>{$('music-status').textContent=t};
  const selected=()=>players[active];
  const setTransport=()=>{
    const has=pool().length>0;
    $('music-play').disabled=!has;
    $('music-prev').disabled=!has;
    $('music-next').disabled=!has;
    $('music-play').textContent=playing?'Ⅱ':'▶';
    $('music-play').setAttribute('aria-label',playing?'Müziği duraklat':'Müziği oynat');
    $('music-play').title=playing?'Müziği duraklat':'Müziği oynat';
    $('equalizer').classList.toggle('active',playing);
  };
  function updateProgress(){
    const a=selected(),dur=a.duration||0,now=a.currentTime||0,valid=Number.isFinite(dur)&&dur>0&&!!current;
    $('track-time').textContent=clock(now);$('track-duration').textContent=clock(dur);
    $('music-seek').disabled=!valid;
    if(document.activeElement!==$('music-seek')||!seeking)$('music-seek').value=valid?Math.round(1000*now/dur):0;
  }
  function refreshUI(){
    const mode=MODES[prefs.mood];
    document.querySelectorAll('.mood[data-mood]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mood===prefs.mood)));
    document.querySelectorAll('[data-count]').forEach(el=>{el.textContent=catalog.concat(imported).filter(t=>t.mood===el.dataset.count).length});
    $('track-tag').textContent=mode.name.toLocaleUpperCase('tr-TR');
    $('track-art').className='track-art '+mode.tone;$('track-art').querySelector('span').textContent=mode.symbol;
    $('track-name').textContent=current?current.title:'Müzik henüz eklenmedi';
    $('track-artist').textContent=current?current.artist:pool().length?'Parça seçiliyor':'Kitaplık hazırlanıyor';
    $('music-volume').value=prefs.volume;$('volume-value').textContent='%'+prefs.volume;
    $('music-shuffle').setAttribute('aria-pressed',String(prefs.shuffle));
    $('music-mute').setAttribute('aria-pressed',String(prefs.mute));$('music-mute').textContent=prefs.mute?'◖×':'◖))';
    $('music-mute').setAttribute('aria-label',prefs.mute?'Sesi aç':'Sesi kapat');$('music-follow').checked=prefs.follow;
    setTransport();updateProgress();
  }
  function cancelPending(){
    if(pending!==null){const a=players[pending];a.pause();a.removeAttribute('src');a.load();pending=null}
  }
  function stopFade(){
    if(raf)cancelAnimationFrame(raf);raf=0;
    if(transition){const old=players[transition.from];old.pause();old.removeAttribute('src');old.load();transition=null}
    players.forEach((a,i)=>a.volume=i===active?trackLevel(i):0);
  }
  function applyVolume(){
    if(transition){
      const p=Math.max(0,Math.min(1,(performance.now()-transition.start)/transition.duration));
      players[transition.from].volume=trackLevel(transition.from)*Math.cos(p*Math.PI/2);
      players[active].volume=trackLevel(active)*Math.sin(p*Math.PI/2);
    }else players.forEach((a,i)=>a.volume=i===active?trackLevel(i):0);
  }
  function crossfade(from){
    transition={from,start:performance.now(),duration:1000};
    const frame=()=>{
      if(!transition)return;
      applyVolume();
      if(performance.now()-transition.start>=transition.duration)stopFade();else raf=requestAnimationFrame(frame);
    };frame();
  }
  function shuffle(list){
    const result=list.slice();
    for(let i=result.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[result[i],result[j]]=[result[j],result[i]]}
    return result;
  }
  function nextChoice(){
    const list=pool();if(!list.length)return null;
    if(list.length===1)return list[0];
    if(!prefs.shuffle){const i=list.findIndex(t=>t.id===current?.id);return list[(i+1)%list.length]}
    bag=bag.filter(t=>list.some(a=>a.id===t.id)&&t.id!==current?.id);
    if(!bag.length)bag=shuffle(list.filter(t=>t.id!==current?.id));
    return bag.shift()||null;
  }
  function addHistory(track){if(track&&history.at(-1)?.id!==track.id){history.push(track);if(history.length>70)history.shift()}}
  async function loadTrack(track,{shouldPlay=false,record=true,cross=false}={}){
    if(!track)return false;
    const request=++intent;switching=true;
    cancelPending();stopFade();
    const old=current,from=active,aOld=selected(),canFade=!!(cross&&playing&&old&&!aOld.paused&&old.id!==track.id&&prefs.volume>0&&!prefs.mute);
    if(canFade){
      const to=1-active,next=players[to];pending=to;next.pause();next.src=track.src;trackGain[to]=gain(track);next.volume=0;
      try{await next.play()}catch(error){
        if(request!==intent)return false;
        cancelPending();active=from;switching=false;applyVolume();if(old&&old.mood!==prefs.mood){prefs.mood=old.mood;persist();bag=[];history=[];historyForward=[]}refreshUI();status('Parça açılamadı. Önceki parça çalmaya devam ediyor.');return false;
      }
      if(request!==intent){return false}
      active=to;pending=null;current=track;playing=true;crossfade(from);
    }else{
      aOld.pause();aOld.src=track.src;trackGain[active]=gain(track);aOld.volume=trackLevel(active);
      current=track;playing=false;
      if(shouldPlay){
        try{await aOld.play();if(request!==intent)return false;playing=true}
        catch(error){if(request!==intent)return false;playing=false;status('Oynatmak için ▶ düğmesine dokun veya dosyayı kontrol et.')}
      }
    }
    if(request!==intent)return false;
    if(record&&old&&old.id!==track.id){addHistory(old);historyForward=[]}
    switching=false;refreshUI();
    if(playing)status('Çalıyor · '+(prefs.shuffle?'Karışık sıra':'Sıralı çalma'));
    else if(!shouldPlay)status('Hazır · Oynatmak için ▶ düğmesine dokun.');
    return true;
  }
  function selectFirst(){
    const track=nextChoice();
    if(track)return loadTrack(track);
    ++intent;switching=false;cancelPending();stopFade();players.forEach(a=>{a.pause();a.removeAttribute('src');a.load()});
    current=null;playing=false;refreshUI();status('Bu moda özgün parçalar eklenince oynatabilirsin.');
    return Promise.resolve(false);
  }
  async function startMusic(){
    if(!pool().length){status('Önce bu moda bir müzik ekle.');return}
    if(switching)return;
    if(!current||current.mood!==prefs.mood){await loadTrack(nextChoice(),{shouldPlay:true});return}
    const request=++intent;applyVolume();
    try{
      await selected().play();
      if(request!==intent)return;
      playing=true;status('Çalıyor · '+(prefs.shuffle?'Karışık sıra':'Sıralı çalma'));
    }catch{if(request!==intent)return;playing=false;status('Tarayıcı oynatmayı bekliyor. ▶ düğmesine dokun.')}
    refreshUI();
  }
  function pauseMusic(message='Müzik duraklatıldı.'){
    ++intent;switching=false;cancelPending();stopFade();players.forEach(a=>a.pause());playing=false;refreshUI();status(message);
  }
  async function moveNext(natural=false){
    const list=pool();if(!list.length||switching)return;
    if(!natural&&historyForward.length){
      const t=historyForward.pop();if(t.mood===prefs.mood){addHistory(current);await loadTrack(t,{shouldPlay:playing,cross:true,record:false});return}
    }
    const t=nextChoice();if(!t)return;
    if(t.id===current?.id){
      const a=selected();try{a.currentTime=0}catch{}
      if(natural||playing)await startMusic();else updateProgress();return;
    }
    return loadTrack(t,{shouldPlay:playing||natural,cross:true});
  }
  async function movePrev(){
    if(switching)return;
    const a=selected();if(a.currentTime>3){a.currentTime=0;updateProgress();return}
    const previous=history.pop();
    if(previous&&pool().some(t=>t.id===previous.id)){
      if(current)historyForward.push(current);
      await loadTrack(previous,{record:false,shouldPlay:playing,cross:true});return;
    }
    const list=pool(),i=list.findIndex(t=>t.id===current?.id);
    if(list.length>1){await loadTrack(list[(Math.max(i,0)-1+list.length)%list.length],{shouldPlay:playing,cross:true,record:false});return}
    if(current){try{a.currentTime=0}catch{}}
  }
  let seeking=false;
  $('music-seek').addEventListener('pointerdown',()=>{seeking=true});
  $('music-seek').addEventListener('pointerup',()=>{seeking=false});
  $('music-seek').addEventListener('pointercancel',()=>{seeking=false});
  $('music-seek').addEventListener('input',()=>{
    const a=selected();if(Number.isFinite(a.duration)&&a.duration>0)$('track-time').textContent=clock(a.duration*+$('music-seek').value/1000);
  });
  $('music-seek').addEventListener('change',()=>{const a=selected();if(Number.isFinite(a.duration)&&a.duration>0)a.currentTime=a.duration*+$('music-seek').value/1000;seeking=false;updateProgress()});
  players.forEach((a,i)=>{
    for(const evt of ['loadedmetadata','durationchange','timeupdate','seeked'])a.addEventListener(evt,()=>{
      if(i!==active)return;updateProgress();
      if(evt==='timeupdate'&&playing&&!switching&&!transition&&pool().length>1&&Number.isFinite(a.duration)&&a.duration>5&&a.duration-a.currentTime>0&&a.duration-a.currentTime<1.35)moveNext(true);
    });
    a.addEventListener('ended',()=>{if(i===active&&!switching&&current){playing=false;moveNext(true)}});
    a.addEventListener('error',()=>{if(i===active&&current&&a.getAttribute('src')){if(!switching){playing=false;setTransport();status('Bu ses dosyası açılamadı. Sonraki parçayı seçebilirsin.')}}});
  });
  document.querySelector('.mood-grid').addEventListener('click',e=>{
    const b=e.target.closest('[data-mood]');if(!b||b.dataset.mood===prefs.mood)return;
    const resume=playing;prefs.mood=b.dataset.mood;persist();bag=[];history=[];historyForward=[];
    const t=nextChoice();if(t)loadTrack(t,{shouldPlay:resume,cross:true,record:false});else selectFirst();
    refreshUI();
  });
  $('music-play').onclick=()=>{if(playing){manuallyPaused=true;followingPaused=false;pauseMusic()}else{manuallyPaused=false;manualIndependent=!window.ODAK_TIMER_STATE?.running;startMusic()}};
  $('music-next').onclick=()=>moveNext();
  $('music-prev').onclick=()=>movePrev();
  $('music-shuffle').onclick=()=>{prefs.shuffle=!prefs.shuffle;bag=[];persist();refreshUI();status(prefs.shuffle?'Karışık sıra açık.':'Sıralı çalma açık.')};
  $('music-volume').oninput=e=>{prefs.volume=+e.target.value;if(prefs.volume>0)prefs.mute=false;persist();applyVolume();refreshUI()};
  $('music-mute').onclick=()=>{prefs.mute=!prefs.mute;persist();applyVolume();refreshUI()};
  $('music-follow').onchange=e=>{
    prefs.follow=e.target.checked;manuallyPaused=false;manualIndependent=false;followingPaused=false;persist();
    if(prefs.follow&&window.ODAK_TIMER_STATE?.running)startMusic();
    status(prefs.follow?'Müzik oturuma bağlı.':'Müzik kronometreden bağımsız.');
  };
  $('music-import').onclick=()=>$('music-file-input').click();
  $('music-file-input').onchange=e=>{
    let count=0;
    for(const file of e.target.files){
      if(!file.type.startsWith('audio/')&&!/\.(mp3|m4a|wav|ogg|opus|flac|aac)$/i.test(file.name))continue;
      imported.push({id:'local-'+(++seq),title:file.name.replace(/\.[^.]+$/,''),mood:prefs.mood,src:URL.createObjectURL(file),artist:'Yerel ses dosyan'});count++;
    }
    e.target.value='';bag=[];
    if(!current)selectFirst();
    refreshUI();status(count?count+' dosya '+MODES[prefs.mood].name+' moduna eklendi.':'Uygun bir ses dosyası seç.');
  };
  $('music-expand').onclick=()=>{
    const panel=document.querySelector('.music-panel'),solo=document.body.classList.contains('solo');
    const expanded=solo?panel.classList.toggle('solo-expanded'):!panel.classList.toggle('collapsed');
    $('music-expand').setAttribute('aria-expanded',String(expanded));$('music-expand').setAttribute('aria-label',expanded?'Müzik panelini daralt':'Müzik panelini genişlet');
  };
  let timerRunning=window.ODAK_TIMER_STATE?.running||false;
  window.addEventListener('odak:timer',e=>{
    const run=!!e.detail.running;if(run===timerRunning)return;timerRunning=run;
    if(!prefs.follow)return;
    if(run){if(!manuallyPaused||followingPaused){followingPaused=false;manualIndependent=false;startMusic()}}
    else if((playing||switching)&&!manualIndependent){followingPaused=true;pauseMusic('Oturum durdu · müzik beklemede.')}
  });
  // User's gesture is required by browsers. A timer restored from localStorage must not auto-play.
  window.addEventListener('pagehide',()=>{players.forEach(a=>a.pause());imported.forEach(t=>URL.revokeObjectURL(t.src))});
  refreshUI();selectFirst();
})();
