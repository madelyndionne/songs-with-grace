(function(){
  'use strict';
  const KEY='swgPlaylist';
  const grid=document.getElementById('songGrid');
  const launch=document.getElementById('playlistLaunch');
  const panel=document.getElementById('playlistPanel');
  const close=document.getElementById('playlistClose');
  const list=document.getElementById('playlistList');
  const empty=document.getElementById('playlistEmpty');
  const audio=document.getElementById('playlistAudio');
  const now=document.getElementById('playlistNow');
  const playAll=document.getElementById('playlistPlayAll');
  const prev=document.getElementById('playlistPrev');
  const next=document.getElementById('playlistNext');
  const clear=document.getElementById('playlistClear');
  if(!grid||!launch||!panel||!list||!audio) return;

  // Larger playlist reorder controls, with comfortable mouse/touch targets.
  const reorderStyle=document.createElement('style');
  reorderStyle.textContent=`
    .playlist-item-actions button.swg-reorder-btn {
      display:inline-flex;align-items:center;justify-content:center;
      width:42px;min-width:42px;height:42px;min-height:42px;padding:4px;
      font-size:26px!important;font-weight:700;line-height:1;
      cursor:pointer;
    }
    .playlist-item-actions button.swg-reorder-btn:focus-visible {
      outline:2px solid #65407a;outline-offset:2px;
    }
  `;
  document.head.appendChild(reorderStyle);

  // Song-page popup, matching the book-order journey.
  const songPageButton=document.createElement('button');
  songPageButton.type='button'; songPageButton.className='secondary';
  songPageButton.textContent='View Song Page'; songPageButton.disabled=true;
  const controls=panel.querySelector('.playlist-controls');
  controls.insertBefore(songPageButton,controls.querySelector('#swgDownloadOpen'));
  const songDialog=document.createElement('dialog');
  songDialog.id='swgPlaylistSongDialog'; songDialog.setAttribute('aria-label','Song page');
  songDialog.innerHTML='<div class="swg-playlist-popup-bar"><button type="button">Close ×</button></div><iframe src="about:blank" title="Song page"></iframe>';
  document.body.appendChild(songDialog);
  const songFrame=songDialog.querySelector('iframe');
  const popupStyle=document.createElement('style');
  popupStyle.textContent=`
    #swgPlaylistSongDialog{width:50vw;height:85vh;max-width:none;max-height:90vh;padding:0;border:1px solid #a68bb6;border-radius:12px;background:#fbfaf7;color:#29262b;overflow:hidden}
    #swgPlaylistSongDialog::backdrop{background:rgba(0,0,0,.45)}
    .swg-playlist-popup-bar{display:flex;justify-content:flex-end;padding:8px;background:#65407a}
    .swg-playlist-popup-bar button{background:white;color:#382742;border:0;border-radius:6px;padding:6px 12px;cursor:pointer}
    #swgPlaylistSongDialog iframe{display:block;width:100%;height:calc(100% - 54px);border:0}
    @media(max-width:800px){#swgPlaylistSongDialog{width:94vw}}
  `;
  document.head.appendChild(popupStyle);
  function selectedSong(){const src=audio.getAttribute('src');return src?get().find(s=>s.audio===src):null;}
  songPageButton.addEventListener('click',()=>{
    const song=selectedSong(); if(!song||!song.page)return;
    songFrame.src=song.page; songDialog.showModal();
  });
  songDialog.querySelector('button').addEventListener('click',()=>songDialog.close());
  songDialog.addEventListener('close',()=>{songFrame.src='about:blank';songPageButton.focus();});

  let current=-1;
  function get(){try{const x=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(x)?x:[]}catch(e){return []}}
  function put(items){localStorage.setItem(KEY,JSON.stringify(items));render();}
  function songFromCard(card){
    const page=card.dataset.page||'';
    const slug=page.replace(/\.html(?:#.*)?$/i,'');
    return {page:page,title:card.dataset.title||slug,audio:'assets/'+slug+'.mp3'};
  }
  function fire(name,props){if(typeof window.plausible==='function') window.plausible(name,{props:props||{}});}
  // Every playlist song sends a named play event.
  function trackPlaylistStart(song, position, size, userStarted){
    const props={song:song.title,position:String(position),size:String(size),
      source:'playlist',start:userStarted?'manual':'automatic'};
    fire('Playlist Play',props);
    fire('Song Play',{song:song.title,source:'playlist'});
    fire('Play: '+(song.title==='Be Still And Know'?'Be Still and Know':song.title),{song:song.title,source:'playlist'});
  }
  function addButtons(){
    grid.querySelectorAll('.card').forEach(card=>{
      const actions=card.querySelector('.actions'); if(!actions) return;
      let b=actions.querySelector('.playlist-add');
      if(!b){
        b=document.createElement('button'); b.type='button'; b.className='playlist-add'; b.dataset.page=card.dataset.page;
        b.textContent='+ Playlist'; actions.appendChild(b);
      }
    });
    paintButtons();
  }
  grid.addEventListener('click',e=>{
    const b=e.target.closest('.playlist-add'); if(!b) return;
    const card=b.closest('.card'); if(card) toggle(songFromCard(card));
  });
  function toggle(song){
    let items=get(); const i=items.findIndex(x=>x.page===song.page);
    if(i>=0){items.splice(i,1);fire('Playlist Remove',{song:song.title});}
    else{items.push(song);fire('Playlist Add',{song:song.title});}
    put(items);
  }
  function paintButtons(){
    const pages=new Set(get().map(x=>x.page));
    grid.querySelectorAll('.playlist-add').forEach(b=>{const on=pages.has(b.dataset.page);b.textContent=on?'✓ Added':'+ Playlist';b.classList.toggle('is-added',on);b.setAttribute('aria-pressed',String(on));});
  }
  function render(){
    const items=get(); launch.textContent='♫ Playlist ('+items.length+')'; empty.hidden=items.length>0; list.innerHTML='';
    items.forEach((s,i)=>{
      const li=document.createElement('li'); li.className='playlist-item'+(i===current?' is-current':'');
      const title=document.createElement('button'); title.type='button'; title.textContent=s.title; title.title='Play '+s.title; title.addEventListener('click',()=>playIndex(i,true));
      const acts=document.createElement('span'); acts.className='playlist-item-actions';
      const up=small('↑','Move up',()=>move(i,-1)); const down=small('↓','Move down',()=>move(i,1)); const rm=small('×','Remove',()=>remove(i));
      up.classList.add('swg-reorder-btn'); down.classList.add('swg-reorder-btn');
      acts.append(up,down,rm); li.append(title,acts); list.appendChild(li);
    });
    if(current>=items.length) current=-1;
    songPageButton.disabled=!selectedSong();
    paintButtons();
  }
  function small(text,label,fn){const b=document.createElement('button');b.type='button';b.textContent=text;b.setAttribute('aria-label',label);b.addEventListener('click',fn);return b;}
  function move(i,d){let items=get(),j=i+d;if(j<0||j>=items.length)return;[items[i],items[j]]=[items[j],items[i]];if(current===i)current=j;else if(current===j)current=i;put(items);}
  function remove(i){let items=get();const removed=items[i];items.splice(i,1);if(i<current)current--;else if(i===current){audio.pause();audio.removeAttribute('src');audio.load();current=-1;now.textContent='Choose a song or press Play All.';}put(items);if(removed)fire('Playlist Remove',{song:removed.title});}
  function playIndex(i,userStarted){
    const items=get(); if(!items.length)return; if(i<0)i=items.length-1;if(i>=items.length)i=0;current=i;const s=items[i];
    if(audio.getAttribute('src')!==s.audio){audio.src=s.audio;audio.load();}
    now.textContent=(i+1)+' of '+items.length+' — '+s.title;render();
    // Count only successful starts, including songs advanced automatically.
    const p=audio.play();
    if(p && typeof p.then==='function'){
      p.then(()=>trackPlaylistStart(s,i+1,items.length,userStarted)).catch(()=>{});
    }else if(!audio.paused){
      trackPlaylistStart(s,i+1,items.length,userStarted);
    }
  }
  function openPanel(){panel.classList.add('is-open');panel.setAttribute('aria-hidden','false');launch.setAttribute('aria-expanded','true');render();}
  function closePanel(){panel.classList.remove('is-open');panel.setAttribute('aria-hidden','true');launch.setAttribute('aria-expanded','false');}
  launch.addEventListener('click',()=>panel.classList.contains('is-open')?closePanel():openPanel()); close.addEventListener('click',closePanel);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!songDialog.open)closePanel();});
  playAll.addEventListener('click',()=>playIndex(current>=0?current:0,true)); prev.addEventListener('click',()=>playIndex(current-1,true)); next.addEventListener('click',()=>playIndex(current+1,true));
  clear.addEventListener('click',()=>{audio.pause();audio.removeAttribute('src');audio.load();current=-1;now.textContent='Choose songs, then press Play All.';put([]);fire('Playlist Clear',{});});
  audio.addEventListener('ended',()=>{const items=get();if(current>=0&&current<items.length-1){playIndex(current+1,false);}else{fire('Playlist Complete',{size:String(items.length)});current=-1;render();now.textContent='Playlist finished.';}});
  addButtons(); render();
})();
