'use strict';
/* TwentyX • Gallery interface. No AI touches the published archive at runtime. */
const $=selector=>document.querySelector(selector);
const byId=id=>document.getElementById(id);
const create=(tag,className,text)=>{
  const node=document.createElement(tag);
  if(className)node.className=className;
  if(text!==undefined)node.textContent=text;
  return node;
};
const POSTS='https://x.com/i/communities/1835009931231322257';
const CANONICAL='https://twentyx.artvision.today/';
const FEATURE_OPENING=['turonworld','giselxphoto','ctwlk','pepavaggio','stunnifer','jjjjere'];
const pacificDate=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'});
const galleryDay=(now=new Date())=>Math.floor(Date.parse(pacificDate.format(now)+'T00:00:00Z')/86400000);
const PINNED=['ciphervoss','skelevaggio','stunnifer','pepavaggio','giselxphoto','hplovebux','artxygenishim','exolorian','jjjjere','ctwlk','turonworld','allthebots','nikdraperivey','dorthejoc','maxximillian'];
// Curatorial affinities describe the visual presentation, never an artist's tools
// or materials. An artist can appear in multiple rooms without duplicating work.
const CURATION_TABS=[
 {id:'postphotography',name:'Post Photography',description:'Photography beyond the photograph: staged, recomposed, imagined and transformed image-worlds.',handles:ROOM_HANDLES['postphotography']},
 {id:'photography',name:'Photography',description:'Exhibitions in photography.',handles:ROOM_HANDLES.photography},
 {id:'sculpture',name:'Sculpture & Immersive Media',description:'Sculpture, spatial practice, and immersive environments.',handles:ROOM_HANDLES.sculpture},
 {id:'sketchbook',name:'Sketchbook Aesthetic',description:'The intimacy of the page, a line, a gesture, a thought in the making. No assumption about physical or digital process.',handles:ROOM_HANDLES['sketchbook']},
 {id:'illustration',name:'Illustration',description:'Distinctive narrative and image-making through form, graphic imagination and character.',handles:ROOM_HANDLES['illustration']},
 {id:'abstract',name:'Abstracts',description:'Abstract art across visual practices.',handles:ROOM_HANDLES['abstract']},
 {id:'fine-art',name:'Fine Art',description:'Fine art across distinct visual practices.',handles:ROOM_HANDLES['fine-art']},
 {id:'digital-paintings',name:'Digital Paintings',description:'Works created through digital painting.',handles:ROOM_HANDLES['digital-paintings']},
 {id:'glitch-art',name:'Glitch Art',description:'Art made through digital disruption and distortion.',handles:ROOM_HANDLES['glitch-art']},
 {id:'anime',name:'Anime',description:'Anime- and manga-influenced visual worlds, including expressive character designs and fantasy details.',handles:ROOM_HANDLES['anime']},
 {id:'other',name:'Other Visions',description:'Artistic approaches that deserve room without a forced style label.',handles:ROOM_HANDLES['other']},
 {id:'all',name:'All Exhibitions',description:'The complete evolving archive. All visual languages together, newest first.',handles:ROOM_HANDLES['all']}
];
// Select square originals for the wide Abstract feature without altering exhibition order.
const ABSTRACT_PREVIEWS=new Map([['2124689739081023575',2],['2125304690447700450',14]]);
const featureVisit=(()=>{
 const key='twentyx:feature-visit';
 const initial=Math.floor(Math.random()*120);
 try{
  const saved=localStorage.getItem(key);
  const prior=Number(saved);
  const visit=saved!==null&&Number.isSafeInteger(prior)&&prior>=0?prior+1:initial;
  localStorage.setItem(key,String(visit));
  return visit;
 }catch{return initial}
})();
const dailyPreviewIndex=(artist,day)=>(
 (ABSTRACT_PREVIEWS.get(artistID(artist))??Number(artistID(artist).slice(-2)))+day
)%artist.media.length;
const previewIndex=(artist,offset=0)=>dailyPreviewIndex(artist,featureVisit+offset);
const CURATED_HANDLES=new Set(CURATION_TABS.filter(t=>!['other','all'].includes(t.id)).flatMap(t=>t.handles));
let activeCuration='postphotography';
function inCuration(a,id){
 const handle=artistHandle(a).toLowerCase();
 if(id==='all')return true;
 const tagged=roomsFromPost(a.submission?.caption);
 if(id==='other')return !tagged.length&&!CURATED_HANDLES.has(handle)&&!ANIME_POSTS.has(artistID(a));
 if(tagged.includes(id))return true;
 if(id==='anime'&&ANIME_POSTS.has(artistID(a)))return true;
 const tab=CURATION_TABS.find(t=>t.id===id);
 return Boolean(tab&&tab.handles.includes(handle));
}
function artistRoom(a){
 return ['postphotography','sketchbook','fine-art','illustration'].find(room=>inCuration(a,room))||'';
}
function curationArtists(id=activeCuration,list=artists){return sortArtists(list.filter(a=>inCuration(a,id)))}
function renderCurationTabs(){
 const root=byId('curation-tabs');if(!root)return;
 if(!root.childElementCount){
  CURATION_TABS.forEach(tab=>{
   const item=button('', 'curation-tab',()=>{
    activeCuration=tab.id;
    byId('search').value='';
    if(tab.id==='photography'||new URLSearchParams(location.search).has('room')){
     history.pushState(null,'',tab.id==='photography'?'/?room=photography':'/');
     renderRoute();
    }else renderHome();
   });
   item.type='button';
   item.dataset.curation=tab.id;
   item.setAttribute('role','tab');
   const label=create('span','curation-tab-name',tab.name);
   const count=create('span','curation-tab-count','0');
   item.append(label,count);
   root.append(item);
  });
 }
 root.querySelectorAll('[data-curation]').forEach(item=>{
  const id=item.dataset.curation;
  const active=id===activeCuration;
  item.classList.toggle('active',active);
  item.setAttribute('aria-selected',String(active));
  item.tabIndex=0; // Every curation remains reachable via keyboard Tab.
  const count=curationArtists(id).length;
  item.querySelector('.curation-tab-count').textContent=String(count);
  // The fallback room returns automatically if new unclassified art is admitted.
  item.hidden=!['all','sculpture'].includes(id)&&count===0;
 });
 const selected=CURATION_TABS.find(tab=>tab.id===activeCuration);
 byId('curation-description').textContent=selected.description;
 byId('category-title').textContent=selected.name;
 scheduleCategoryFit();
}

const THEME_IDS=['violet','analog','heritage','nostalgia','glitch','alien'];
const FEATURE_HOUR_MS=3600000;
let lastFeatureHour=null,currentTheme='violet',pendingXUrl='';
let artists=[];
let currentArtist=null;
let spatialIndex=0;
let viewerArtists=[];
let viewerArtistIndex=0;
let viewerWorkIndex=0;
let timer=null;
let lastFocus=null;
let wallMode='wall';
let selection=new Set();
let featuredArtist=null,featuredIndex=0;
let arrivalArtist=null,arrivalWorkIndex=0,arrivalSignature='';
let seedRecoverySource='embedded JSON';
let cinemaNativeFullscreen=false;
let cinemaFadeTimer=null;
let cardRevealObserver=null;
const prefersReduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const help={
  about:['What is TwentyX?','TwentyX Presented By ArtVision is a multidimensional self-evolving art exhibition. Every artist curates twenty works of art on X. Enter their solo exhibitions, experience the work in multiple dimensions, and follow the artists who made it.'],
  updates:['When does the gallery update?','TwentyX introduces newly curated exhibitions at 6:00 AM and 6:00 PM Pacific Time. Return to discover new artists and explore their twenty works.'],
  join:['How to participate','Your post must contain exactly 20 artworks to appear in TwentyX. Posts containing 1–19 are not eligible. Twenty is the maximum number allowed in a single X post. Join the ArtVision community on X, then publish your post inside the community with #TwentyX.'],
  browse:['Exploring the exhibition','Select an artist to view all twenty works on a full-width exhibition wall, or switch to the spatial carousel. Use Surprise me for a chance encounter. The slideshow studio lets you select any combination of artists, or play the entire gallery.'],
  qr:['What does the exhibition brochure do?','Download an artist-curated TwentyX exhibition brochure with twenty works, a curatorial credit and a scannable QR code. The full-size PNG is preferred, with an instantly downloadable vector edition as a fallback.'],
  spatial:['About the spatial carousel','A cinematic, three-panel perspective viewer. The original two-dimensional artworks remain unchanged. Use Previous or Next to cycle through all twenty; click the center image to enter the immersive viewer.'],
  cinema:['Cinematic slideshow controls','The fullscreen cinema shows one artwork at a time, without a thumbnail strip covering it. Use left/right arrows or swipe to change works, and up/down to switch artists. Space pauses or plays, and Escape exits. The spatial carousel remains the interactive three-dimensional viewing mode.']
};
function parsePost(url){
 try{
  const u=new URL(url);const m=u.pathname.match(/^\/([A-Za-z0-9_]{1,15})\/status\/(\d+)\/?$/);
  return ['x.com','twitter.com'].includes(u.hostname.toLowerCase())&&m?{handle:m[1],id:m[2]}:null;
 }catch{return null;}
}
function valid(a){
 const p=parsePost(a&&a.postUrl);
 if(!p||typeof a.name!=='string'||!a.name.trim()||!Array.isArray(a.media)||a.media.length!==20||new Set(a.media).size!==20)return false;
 return a.media.every(url=>{try{const u=new URL(url);return u.protocol==='https:'&&u.hostname==='pbs.twimg.com'&&u.pathname.startsWith('/media/')}catch{return false}});
}
function sortArtists(list){
 // Newly posted exhibitions lead; feature curation remains independent.
 return [...list].sort((a,b)=>artistID(b).localeCompare(artistID(a)));
}
function artistID(a){return parsePost(a.postUrl).id}
function artistHandle(a){return parsePost(a.postUrl).handle}
function artistX(a){return 'https://x.com/'+artistHandle(a)}
function followIntent(a){return 'https://twitter.com/intent/follow?screen_name='+encodeURIComponent(artistHandle(a))}
function openXAction(mode,artist){
 pendingXUrl=mode==='follow'?followIntent(artist):POSTS;
 const follow=mode==='follow';
 byId('x-action-title').textContent=follow?'Follow @'+artistHandle(artist)+' on X':'Enter the ArtVision community.';
 byId('x-action-copy').textContent=follow
  ?'Follow @'+artistHandle(artist)+' on X, then come right back to this exhibition. Following is authorized on X.'
  :'Share one original X post with exactly 20 images and #TwentyX in the ArtVision community. If you can’t post to both ArtVision and your followers, include #TwentyX and #ArtVision in your public X post.';
 byId('x-action-continue').textContent=follow?'Follow on X ↗':'Join ArtVision on X ↗';
 byId('x-action-guide').hidden=follow;
 if(!byId('x-action-modal').open)byId('x-action-modal').showModal();
}
function openPendingX(){
 if(!pendingXUrl)return;
 const width=640,height=790;
 const left=Math.max(0,Math.round((window.screen.width-width)/2));
 const top=Math.max(0,Math.round((window.screen.height-height)/2));
 const popup=window.open(pendingXUrl,'twentyx_x_action','popup=yes,width='+width+',height='+height+',left='+left+',top='+top);
 if(!popup)window.open(pendingXUrl,'_blank','noopener,noreferrer');
}
function popFollow(event){
 const a=event.target.closest('a[data-follow]');if(!a)return;
 event.preventDefault();
 const handle=new URL(a.href).searchParams.get('screen_name');
 const artist=artists.find(a=>artistHandle(a).toLowerCase()===String(handle||'').toLowerCase());
 if(artist)openXAction('follow',artist);
}
function artistPath(a){return '/@'+artistHandle(a).toLowerCase()+'/'}
function artistCurations(a){return artists.filter(item=>artistPath(item)===artistPath(a))}
function curationPath(a){return artistPath(a)+'?artist='+artistID(a)}
function artistURL(a){return CANONICAL+'@'+artistHandle(a).toLowerCase()+'/'}
function link(label,url,className){
 const a=create('a',className,label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;
}
function button(label,className,callback){
 const b=create('button',className,label);b.type='button';b.addEventListener('click',callback);return b;
}
function setDayPhase(){
 const now=new Date(),hour=now.getHours(),minute=now.getMinutes();
 const clock=hour*60+minute;
 // Local wall-clock time; 4:20 PM through the end of 4:43 PM.
 const phase=clock>=16*60+20&&clock<16*60+44?'green':hour>=5&&hour<10?'daybreak':hour>=10&&hour<17?'day':hour>=17&&hour<21?'sunset':'night';
 document.body.dataset.phase=phase;
}

/* Use the displayed artwork for both the sampled palette and its fallback. */
let paletteRequest=0;
const artworkPaletteCache=new Map();
function extractArtworkColors(rgba,width,height){
 const bins=new Map();
 const neutral=[0,0,0];
 let pixels=0;
 for(let y=0;y<height;y+=1)for(let x=0;x<width;x+=1){
  const p=(y*width+x)*4;
  if(rgba[p+3]<224)continue;
  const rgb=[rgba[p],rgba[p+1],rgba[p+2]];
  pixels++;
  rgb.forEach((channel,index)=>{neutral[index]+=channel});
  const max=Math.max(...rgb),min=Math.min(...rgb),delta=max-min;
  const saturation=max?delta/max:0;
  const luminance=(rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722)/255;
  if(luminance<.10||luminance>.96||saturation<.11)continue;
  // Edges matter: a yellow painted canvas rim should warm the page.
  const edge=x<width*.17||x>width*.83||y<height*.17||y>height*.83;
  const weight=(edge?4:1)*(0.35+saturation*2.4);
  const key=rgb.map(v=>Math.floor(v/40)).join(':');
  let item=bins.get(key);if(!item){item={r:0,g:0,b:0,weight:0};bins.set(key,item)}
  item.r+=rgb[0]*weight;item.g+=rgb[1]*weight;item.b+=rgb[2]*weight;item.weight+=weight;
 }
 const sorted=[...bins.values()].sort((a,b)=>b.weight-a.weight);
 if(!sorted.length){
  if(!pixels)return null;
  const average='rgb('+neutral.map(channel=>Math.round(channel/pixels)).join(' ')+')';
  return {edge:average,accent:average};
 }
 const colors=sorted.map(z=>[z.r,z.g,z.b].map(v=>Math.round(v/z.weight)));
 const edge=colors[0];
 const accent=colors.find((v,i)=>i>0&&Math.abs(v[0]-edge[0])+Math.abs(v[1]-edge[1])+Math.abs(v[2]-edge[2])>92)||edge;
 const asCSS=a=>'rgb('+a.join(' ')+')';
 return {edge:asCSS(edge),accent:asCSS(accent)};
}
function applyPaletteColors(colors){
 if(!colors)return;
 document.body.style.setProperty('--art-edge',colors.edge);
 document.body.style.setProperty('--art-accent',colors.accent);
 document.body.dataset.artColor='ready';
}
let paletteSource='';
let paletteFrame=0;
function colorFromArtwork(source){
 if(!source||source===paletteSource)return;
 paletteSource=source;
 const token=++paletteRequest;
 if(artworkPaletteCache.has(source)){
  applyPaletteColors(artworkPaletteCache.get(source));
  return;
 }
 const fallback=()=>{
  if(token!==paletteRequest)return;
  document.body.dataset.artColor='fallback';
  setArtBackdrop(document.body,source);
 };
 const image=new Image();
 image.crossOrigin='anonymous';
 image.onload=()=>{
  if(token!==paletteRequest)return;
  try{
   const canvas=document.createElement('canvas');
   canvas.width=48;canvas.height=48;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});
   ctx.drawImage(image,0,0,48,48);
   const colors=extractArtworkColors(ctx.getImageData(0,0,48,48).data,48,48);
   if(!colors){fallback();return}
   artworkPaletteCache.set(source,colors);
   applyPaletteColors(colors);
  }catch{fallback()}
 };
 image.onerror=fallback;
 const url=new URL(source,location.origin);
 if(url.hostname==='pbs.twimg.com')url.searchParams.set('name','small');
 image.src=url.href;
}
const foregroundArtwork=[
 '#arrival-image-img','#feature-image','.featured-six-art>img',
 '.artwork-carousel-slide img','.artwork-thumb>img','#stage-main',
 '.archive-preview>img','.joined-preview>img:nth-child(10)',
 '.joined-work-scroll .joined-work>img:nth-child(10)',
].join(',');
function scheduleForegroundPalette(){
 if(paletteFrame)return;
 paletteFrame=requestAnimationFrame(()=>{
  paletteFrame=0;
  if(byId('cinema').classList.contains('active'))return;
  let source='';
  let highest=0;
  const width=document.documentElement.clientWidth;
  const height=window.innerHeight;
  for(const image of document.querySelectorAll(foregroundArtwork)){
   if(!image.naturalWidth||image.hidden)continue;
   const rect=image.getBoundingClientRect();
   const clip=image.closest('.artwork-carousel-track,.joined-work-scroll')?.getBoundingClientRect();
   const left=Math.max(0,rect.left,clip?.left??0);
   const right=Math.min(width,rect.right,clip?.right??width);
   const top=Math.max(0,rect.top);
   const bottom=Math.min(height,rect.bottom);
   if(right<=left||bottom<=top)continue;
   const distance=Math.abs((top+bottom)/2-height*.48)/height;
   const score=(right-left)*(bottom-top)/(1+distance*3);
   if(score>highest){
    highest=score;
    source=image.currentSrc||image.src;
   }
  }
  colorFromArtwork(source);
 });
}
function setThemeDock(open){
 const dock=byId('theme-dock');
 dock.dataset.open=String(Boolean(open));
 byId('theme-dock-tab').setAttribute('aria-expanded',String(Boolean(open)));
 byId('theme-dock-tab').setAttribute('aria-label',open?'Collapse exhibition themes':'Open exhibition themes');
 byId('theme-dock-panel').setAttribute('aria-hidden',String(!open));
 if('inert' in byId('theme-dock-panel'))byId('theme-dock-panel').inert=!open;
 if(open)byId('theme-select').focus();else byId('theme-dock-tab').focus();
}
function applyViewingTheme(){
 const room=document.body.dataset.view==='artist'?document.body.dataset.artistRoom:activeCuration;
 const theme=currentTheme||(room==='fine-art'?'heritage':'violet');
 document.body.dataset.theme=theme;
 byId('theme-select').value=currentTheme||'auto';
 scheduleCategoryFit();
}
function setTheme(theme){
 currentTheme=THEME_IDS.includes(theme)?theme:null;
 applyViewingTheme();
 try{window.localStorage.setItem('twentyx-theme-v2',currentTheme||'auto')}catch{}
 // Artwork palette is independent of theme selection, so a chosen theme is
 // never silently overwritten by palette extraction.
 if(byId('theme-dock').dataset.open==='true')setThemeDock(false);
}
function showGuide(section='ideas'){
 const guide=byId('guide-drawer');
 const selected=['ideas','faq','terms'].includes(section)?section:'ideas';
 guide.querySelectorAll('[data-guide-tab]').forEach(tab=>{
  const active=tab.dataset.guideTab===selected;
  tab.classList.toggle('active',active);
  tab.setAttribute('aria-selected',String(active));
 });
 guide.querySelectorAll('[data-guide-panel]').forEach(panel=>{
  panel.hidden=panel.dataset.guidePanel!==selected;
 });
 if(!guide.open)guide.showModal();
}
function initializeTheme(){
 let choice;
 try{
  choice=window.localStorage.getItem('twentyx-theme-v2');
  const previous=window.localStorage.getItem('twentyx-theme-v1');
  if(!choice&&previous!=='violet')choice=previous;
 }catch{}
 if(choice==='auto'||THEME_IDS.includes(choice))currentTheme=choice==='auto'?null:choice;
 applyViewingTheme();
}
function routeArtist(){
 const legacy=new URLSearchParams(location.search).get('artist');
 if(legacy)return legacy;
 const match=location.pathname.match(/^\/@([a-zA-Z0-9_]{1,15})(?:\/(?:index\.html)?)?$/i);
 if(!match)return null;
 const selected=artists.find(a=>artistHandle(a).toLowerCase()===match[1].toLowerCase());
 return selected?artistID(selected):null;
}
function goHome(){
 history.pushState(null,'','/');
 renderRoute();window.scrollTo({top:0,behavior:prefersReduced?'auto':'smooth'});
}
function goArtist(a){
 history.pushState(null,'',curationPath(a));
 renderRoute();window.scrollTo({top:0,behavior:prefersReduced?'auto':'smooth'});
}
function makeTile(a,i,className){
 const tile=button('',className||'artwork-thumb',()=>startCinema(artists,Math.max(0,artists.findIndex(x=>artistID(x)===artistID(a))),i,false));
 tile.dataset.n=String(i+1).padStart(2,'0');
 tile.setAttribute('aria-label','Open artwork '+(i+1)+' of 20 by '+a.name);
 const img=create('img');img.src=a.media[i];img.loading='lazy';img.decoding='async';
 img.alt='Artwork '+(i+1)+' of 20 by '+a.name;img.referrerPolicy='no-referrer';
 img.addEventListener('error',()=>{
  if(!img.dataset.retry){
   img.dataset.retry='1';
   try{const retry=new URL(a.media[i]);retry.searchParams.set('name','medium');img.src=retry.href;return}catch{}
  }
  const fallback=link('View work on X ↗',a.postUrl,'artwork-thumb artwork-unavailable');
  fallback.setAttribute('aria-label','Artwork '+(i+1)+' unavailable: open original X post');
  tile.replaceWith(fallback);
 });
 setArtBackdrop(tile,a.media[i]);
 tile.append(img);return tile;
}

function newestArtist(){
 return [...artists].sort((a,b)=>artistID(b).localeCompare(artistID(a)))[0]||null;
}
function featureArtists(list=artists){
 return sortArtists(PINNED.map(handle=>list.find(a=>artistHandle(a).toLowerCase()===handle)).filter(Boolean));
}
function featureHour(now=Date.now()){return Math.floor(now/FEATURE_HOUR_MS)}
function currentFeature(now=Date.now()){
 const lineup=featureArtists();
 if(!lineup.length)return null;
 const hour=featureHour(now);
 return {artist:lineup[hour%lineup.length],hour,lineup};
}
function renderFeatureTicker(){
 const state=currentFeature(),track=byId('feature-ticker-track');
 if(!track||!state)return;
 track.replaceChildren();
 const nextTime=new Date((state.hour+1)*FEATURE_HOUR_MS);
 const minutes=Math.max(1,Math.ceil(((state.hour+1)*FEATURE_HOUR_MS-Date.now())/60000));
 byId('feature-next-change').textContent='NEXT FEATURE IN '+minutes+' MIN · '+nextTime.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
 for(let copy=0;copy<2;copy++){
  for(let offset=0;offset<Math.max(8,state.lineup.length);offset++){
   const artist=state.lineup[(state.hour+offset)%state.lineup.length];
   const label=create('span','ticker-entry');
   if(offset===0)label.classList.add('on-now');
   const time=offset===0?'NOW':new Date((state.hour+offset)*FEATURE_HOUR_MS).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
   const timeSpan=create('b','ticker-time',time);
   const handleSpan=create('span','ticker-artist','@'+artistHandle(artist));
   label.append(timeSpan,handleSpan);
   if(copy)label.setAttribute('aria-hidden','true');
   track.append(label);
  }
 }
}
let featuredArtistsSignature='';

function shuffled(items){
 const result=[...items];
 for(let i=result.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));
  [result[i],result[j]]=[result[j],result[i]];
 }
 return result;
}

async function renderArrivalImage(){
 const spotlight=artists.find(artist=>artistID(artist)===ARRIVAL_SPOTLIGHT_POST);
 if(spotlight){
  if(arrivalSignature===ARRIVAL_SPOTLIGHT_POST)return;
  arrivalSignature=ARRIVAL_SPOTLIGHT_POST;
  arrivalArtist=spotlight;
  arrivalWorkIndex=previewIndex(spotlight);
  const image=byId('arrival-image-img');
  image.referrerPolicy='no-referrer';
  image.removeAttribute('width');
  image.removeAttribute('height');
  renderArtworkPreview(image,spotlight,spotlight.media[arrivalWorkIndex]);
  image.alt='Work '+(arrivalWorkIndex+1)+' of '+spotlight.media.length+' curated by '+spotlight.name;
  byId('arrival-name').textContent=spotlight.name;
  byId('arrival-image').hidden=document.body.dataset.view==='artist'||document.body.classList.contains('photography-page');
  scheduleForegroundPalette();
  return;
 }
 const featured=featureArtists();
 const signature=featured.map(artistID).join(',');
 if(!featured.length||arrivalSignature===signature)return;
 arrivalSignature=signature;
 const storageKey='twentyx:arrival-rotation-v2';
 let previous={};
 try{previous=JSON.parse(localStorage.getItem(storageKey))||{}}catch{}
 const byArtist=new Map(featured.map(artist=>[artistID(artist),artist]));
 let lineup=previous.signature===signature&&Array.isArray(previous.remaining)
  ?[...new Set(previous.remaining)].filter(id=>byArtist.has(id)):[];
 if(!lineup.length)lineup=shuffled(byArtist.keys());
 // Prevent an immediate repeat even when starting the next cycle.
 const ordered=[...lineup.filter(id=>id!==previous.artist),...lineup.filter(id=>id===previous.artist)];
 const fallback=shuffled(byArtist.keys()).filter(id=>!lineup.includes(id)&&id!==previous.artist);
 const previousPath=previous.path;
 const probe=work=>new Promise(resolve=>{
  const image=new Image();
  const timeout=window.setTimeout(()=>finish(null),2200);
  const finish=value=>{clearTimeout(timeout);image.onload=null;image.onerror=null;resolve(value)};
  image.referrerPolicy='no-referrer';
  image.onload=()=>finish(image.naturalWidth&&image.naturalHeight
   ?{...work,width:image.naturalWidth,height:image.naturalHeight}:null);
  image.onerror=()=>finish(null);
  image.src=work.url;
 });
 for(const id of [...ordered,...fallback]){
  const artist=byArtist.get(id);
  const previewMedia=isJoinedWork(artist)?artist.media.slice(0,1):artist.media;
  const works=shuffled(previewMedia.map((url,index)=>({url,index,path:new URL(url).pathname})))
   .filter(work=>work.path!==previousPath);
  for(let offset=0;offset<works.length;offset+=4){
   // Each batch belongs to one artist. Prefer a landscape when available,
   // and keep portrait originals eligible at their natural aspect ratio.
   const results=(await Promise.all(works.slice(offset,offset+4).map(probe))).filter(Boolean);
   if(arrivalSignature!==signature)return;
   const selected=results.find(work=>work.width>work.height*1.1)||results[0];
   if(!selected)continue;
   arrivalArtist=artist;arrivalWorkIndex=selected.index;
   const image=byId('arrival-image-img');
   image.referrerPolicy='no-referrer';
   image.width=selected.width;image.height=selected.height;
   renderArtworkPreview(image,artist,selected.url);
   try{localStorage.setItem(storageKey,JSON.stringify({
    signature,remaining:lineup.filter(item=>item!==id),artist:id,path:selected.path
   }))}catch{}
   image.alt='Artwork '+(selected.index+1)+' of 20 curated by '+artist.name;
   byId('arrival-name').textContent=artist.name+(isJoinedWork(artist)?' · One work, 20 slices':' · Work '+String(selected.index+1).padStart(2,'0')+' / 20');
   byId('arrival-image').hidden=document.body.dataset.view==='artist'||document.body.classList.contains('photography-page');
   scheduleForegroundPalette();
   return;
  }
 }
}

function artworkCarousel(label,works,{columns=2,onSelect,museumLabel,onNext}={}){
 const section=create('section','artwork-carousel');
 section.dataset.columns=String(columns);
 if(museumLabel)section.classList.add('museum-carousel');
 section.setAttribute('aria-label',label+' carousel');
 const track=create('div','artwork-carousel-track');
 track.tabIndex=0;
 track.setAttribute('aria-label',label+' artworks');
 for(const {artist,index} of works){
  const slide=button('','artwork-carousel-slide',()=>onSelect(artist,index));
  const image=create('img');
  image.src=artist.media[index];
  image.alt='Work '+(index+1)+' by '+artist.name;
  image.loading=museumLabel&&!track.childElementCount?'eager':'lazy';image.decoding='async';image.referrerPolicy='no-referrer';
  if(museumLabel){
   const frame=create('span','museum-frame');
   const credit=create('span','museum-label');
   credit.append(create('strong','museum-label-name',museumLabel),create('span','museum-label-details',
    artist.name+(artistID(artist)==='2125304690447700450'?' · Digital Painting':'')+' · '+String(index+1).padStart(2,'0')+' / '+artist.media.length));
   frame.append(image,credit);slide.append(frame);
   if(isJoinedWork(artist))renderArtworkPreview(image,artist,image.src);
   else setArtBackdrop(frame,image.src);
  }else{
   setArtBackdrop(slide,image.src);
   slide.append(image,create('span','artwork-carousel-credit',artist.name));
  }
  if(museumLabel&&!track.childElementCount)slide.dataset.current='true';
  track.append(slide);
 }
 section.append(track);
 if(works.length>columns){
  const controls=create('div','artwork-carousel-controls');
  const move=direction=>track.scrollBy({left:direction*track.clientWidth/columns,behavior:prefersReduced?'instant':'smooth'});
  const previous=button('Previous','ghost',()=>move(-1));
  const next=button('Next','ghost',onNext||(()=>move(1)));
  previous.setAttribute('aria-label','Previous artwork in '+label);
  next.setAttribute('aria-label',onNext?'Next: open '+label+' exhibition':'Next artwork in '+label);
  const update=()=>{
   if(museumLabel&&track.clientWidth){
    const index=Math.round(track.scrollLeft/track.clientWidth);
    const active=track.children[index];
    if(active&&!active.hasAttribute('data-current')){
     track.querySelector('[data-current]')?.removeAttribute('data-current');
     active.dataset.current='true';
    }
   }
   previous.disabled=track.scrollLeft<=1;
   if(!onNext)next.disabled=track.scrollLeft+track.clientWidth>=track.scrollWidth-1;
  };
  track.addEventListener('scroll',update,{passive:true});
  previous.disabled=true;
  controls.append(previous,next);
  section.append(controls);
 }
 return section;
}

function abstractCarousels(collections){
 const pair=create('div','abstract-carousels');
 pair.style.setProperty('--abstract-columns',collections.length>1?'2':'1');
 for(const artist of collections){
  const label=artistID(artist)==='2125304690447700450'?'MOTOPopz':artist.name;
  const start=dailyPreviewIndex(artist,galleryDay());
  const works=artist.media.map((_,offset)=>({artist,index:(start+offset)%artist.media.length}));
  pair.append(artworkCarousel(label,works,{columns:1,museumLabel:label,onSelect:goArtist,onNext:()=>goArtist(artist)}));
 }
 return pair;
}

function abstractFeature(abstracts){
 const section=create('section','featured-abstract');
 const heading=create('h2','abstract-feature-heading');
 heading.append(button('Abstracts','featured-abstract-title',()=>{
  activeCuration='abstract';
  byId('search').value='';
  renderHome();
  byId('category-title').scrollIntoView();
 }));
 section.append(heading,abstractCarousels(abstracts));
 return section;
}

function renderFeaturedArtists(){
 const gallery=byId('featured-six-gallery');if(!gallery)return;
 const abstracts=curationArtists('abstract');
 const featured=featureArtists().filter(artist=>!inCuration(artist,'abstract'));
 const opening=FEATURE_OPENING.map(handle=>featured.find(artist=>artistHandle(artist).toLowerCase()===handle)).filter(Boolean);
 const highlighted=[...opening,...featured.filter(artist=>!opening.includes(artist))];
 const day=galleryDay();
 const signature=day+'|'+highlighted.map(artistID).join(',')+'|'+abstracts.map(artistID).join(',');
 if(signature===featuredArtistsSignature)return;
 featuredArtistsSignature=signature;
 const tail=byId('featured-continuation');
 gallery.replaceChildren();
 tail.replaceChildren();
 highlighted.forEach((a,index)=>{
  const tile=button('','featured-six-card',()=>goArtist(a));
  tile.dataset.artistHandle=artistHandle(a).toLowerCase();
  if(index<opening.length)tile.dataset.featureRow=FEATURE_OPENING.indexOf(tile.dataset.artistHandle)<3?'1':'2';
  const handle=artistHandle(a).toLowerCase();
  tile.setAttribute('aria-label','Enter '+a.name+(isJoinedWork(a)?'—one artwork in twenty slices by @':'—twenty original artworks by @')+handle);
  const artwork=create('span','featured-six-art');
  const src=a.media[dailyPreviewIndex(a,day)];
  const img=create('img');
  img.alt='Original artwork from @'+handle+' exhibition, presented without cropping';
  img.loading=index<3?'eager':'lazy';img.decoding='async';img.referrerPolicy='no-referrer';
  artwork.append(img);
  renderArtworkPreview(img,a,src);
  const label=create('span','featured-six-label');
  const displayName=handle==='ctwlk'?'CTWLK XR · @ctwlk':a.name;
  const order=create('span','featured-six-number',String(index+1).padStart(2,'0')+' / '+String(highlighted.length).padStart(2,'0'));
  label.append(order,create('strong','featured-six-name',displayName),create('span','featured-six-arrow','↗'));
  const explore=create('span','featured-six-cta','Explore the 20 ↗');
  explore.setAttribute('aria-hidden','true');
  tile.append(artwork,explore,label);
  (index<opening.length?gallery:tail).append(tile);
 });
 byId('home-abstract-feature').replaceChildren(...(abstracts.length?[abstractFeature(abstracts)]:[]));
}

/** A living arrival list, never stale hard-coded names or invented additions. */
let arrivalsSignature='';
function renderNewArrivals(){
 const root=byId('arrival-links');
 if(!root)return;
 const newest=sortArtists(artists).slice(0,6);
 const signature=newest.map(artistID).join(',');
 if(signature===arrivalsSignature&&root.childElementCount===newest.length)return;
 arrivalsSignature=signature;root.replaceChildren();
 const label=byId('arrival-curations-count');
 if(label)label.textContent='JUST ADDED · '+(newest.length*20)+' ARTWORKS';
 newest.forEach(a=>{
  const aLink=link(a.name+' ↗',curationPath(a),'');
  aLink.className='arrival-curation-link';
  aLink.addEventListener('click',event=>{event.preventDefault();goArtist(a)});
  root.append(aLink);
 });
}

/** The backdrop is always sampled from the identical original art, never a stock fill. */
function setArtBackdrop(surface,imageUrl){
 if(!surface||!imageUrl)return;
 surface.style.setProperty('--artwork-source','url("'+String(imageUrl).replace(/["\\]/g,'')+'")');
}
function featureWork(next=false){
 const state=currentFeature();
 if(!state)return;
 renderFeaturedArtists();
 renderNewArrivals();
 renderFeatureTicker();
 const selected=state.artist;
 const artistChanged=!featuredArtist||artistID(featuredArtist)!==artistID(selected)||lastFeatureHour!==state.hour;
 if(!next&&!artistChanged)return;
 featuredArtist=selected;lastFeatureHour=state.hour;
 if(artistChanged)featuredIndex=previewIndex(selected,state.hour*7);
 else if(next)featuredIndex=(featuredIndex+1+Math.floor(Math.random()*19))%20;
 const img=byId('feature-image');
 if(!img)return;
 img.classList.add('change');
 const src=featuredArtist.media[featuredIndex];
 const reveal=()=>{
  const assembled=isJoinedWork(selected);
  renderArtworkPreview(img,selected,src,{backdrop:false});
  const chamber=byId('feature-chamber');
  renderArtworkBackdrop(chamber,selected,src);
  byId('feature-rotate').hidden=assembled;
  img.alt='Featured work '+(featuredIndex+1)+' of 20 curated by '+featuredArtist.name;
  byId('feature-number').textContent=assembled?'01 / 01':String(featuredIndex+1).padStart(2,'0')+' / 20';
  byId('feature-title').textContent=featuredArtist.name;
  fitArtistHeadlines();
  byId('feature-subline').textContent=assembled?'One work · 20 slices':'20 original artworks';
  scheduleForegroundPalette();
  img.classList.remove('change');
 };
 if(prefersReduced||!next)reveal();else window.setTimeout(reveal,220);
}

function fitCategoryTitle(){
 const title=byId('category-title');
 title.style.removeProperty('font-size');
 if(activeCuration!=='postphotography'||!title.clientWidth)return;
 const fontSize=parseFloat(getComputedStyle(title).fontSize);
 if(title.scrollWidth>title.clientWidth){
  title.style.fontSize=Math.floor(fontSize*title.clientWidth/title.scrollWidth*.985)+'px';
 }
}
function scheduleCategoryFit(){
 fitCategoryTitle();
 document.fonts?.ready.then(fitCategoryTitle).catch(()=>{});
}

/** Preserve a single-word artist moniker on one line at any viewport size. */
function fitArtistHeadlines(){
 const definitions=[['feature-title',114,26],['artist-title',92,16],['archive-name',92,16]];
 for(const [id,maximum,minimum] of definitions){
  const heading=byId(id);
  if(!heading)continue;
  const name=heading.textContent.trim();
  const oneWord=Boolean(name)&&!/\s/.test(name);
  heading.classList.toggle('single-moniker',oneWord);
  heading.style.removeProperty('--fitted-headline');
  // Hidden pages and the jsdom test environment have no measurable width;
  // CSS nowrap is the reliable fallback in those situations.
  const available=heading.clientWidth;
  if(available<30)continue;
  let size=Math.min(maximum,Math.max(minimum,parseFloat(getComputedStyle(heading).fontSize)||minimum));
  heading.style.setProperty('--fitted-headline',size+'px');
  while(size>minimum && heading.scrollWidth>heading.clientWidth+1){
   size=Math.max(minimum,size-2);
   heading.style.setProperty('--fitted-headline',size+'px');
  }
 }
}
function scheduleHeadlineFit(){
 fitArtistHeadlines();
 if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fitArtistHeadlines).catch(()=>{});
}
function revealCards(root=document){
 if(prefersReduced||typeof IntersectionObserver!=='function')return;
 if(!cardRevealObserver){
  cardRevealObserver=new IntersectionObserver(entries=>{
   for(const entry of entries){
    if(!entry.isIntersecting)continue;
    entry.target.classList.add('art-entered');
    cardRevealObserver.unobserve(entry.target);
   }
  },{threshold:.13,rootMargin:'0px 0px 35px 0px'});
 }
 root.querySelectorAll('.collection-card,.artist-wall .artwork-thumb').forEach((el,index)=>{
  el.style.animationDelay=(index%9*65)+'ms';
  cardRevealObserver.observe(el);
 });
}

function sourceArtistsFromArtworkDOM(){
 // Independent fallback: the initial HTML itself contains twenty images per artist.
 const result=[];
 document.querySelectorAll('#home-gallery .collection-card').forEach(card=>{
  const name=card.querySelector('.card-name')?.textContent?.trim();
  const postUrl=card.querySelector('.card-footer a[href*="/status/"]')?.href;
  const date=card.querySelector('.card-date')?.textContent?.trim();
  const media=[...card.querySelectorAll('.card-mosaic img')].map(img=>img.getAttribute('src')).filter(Boolean);
  const record={name,postUrl,date,media};
  if(valid(record))result.push(record);
 });
 return sortArtists(result);
}
function isJoinedWork(artist){return artistID(artist)===JOINED_WORK_POST}
function joinedWork(artist){
 const figure=create('div','joined-work');
 figure.setAttribute('role','img');
 figure.setAttribute('aria-label','Artwork by '+artist.name+' shown in 20 separate slices');
 artist.media.forEach(url=>{
  const slice=create('img');slice.src=url;slice.alt='';slice.loading='lazy';slice.decoding='async';slice.referrerPolicy='no-referrer';
  figure.append(slice);
 });
 return figure;
}
function renderArtworkBackdrop(surface,artist,src){
 surface.querySelector(':scope > .joined-artwork-backdrop')?.remove();
 if(!isJoinedWork(artist)){
  setArtBackdrop(surface,src);
  return;
 }
 surface.style.removeProperty('--artwork-source');
 const backdrop=create('span','joined-artwork-backdrop');
 backdrop.setAttribute('aria-hidden','true');
 for(const url of artist.media){
  const slice=create('span');
  setArtBackdrop(slice,url);
  backdrop.append(slice);
 }
 surface.prepend(backdrop);
}
function renderArtworkPreview(image,artist,src,{backdrop=true}={}){
 const parent=image.parentElement;
 const assembled=isJoinedWork(artist);
 if(backdrop)renderArtworkBackdrop(parent,artist,src);
 parent.querySelector('.joined-preview')?.remove();
 image.hidden=assembled;
 if(assembled){
  image.removeAttribute('src');
  const work=joinedWork(artist);
  work.classList.add('joined-preview');
  image.after(work);
 }else image.src=src;
}
function curationDate(a,now=new Date()){
 const [year,month,day]=String(a.date||'').split('-').map(Number);
 const end=brochureDate.format(now);
 const start=year&&month&&day?brochureDate.format(new Date(year,month-1,day)):'';
 return 'Curation '+(start?start+' – ':'')+end;
}
function attachCardTilt(root){
 if(root.dataset.tiltBound)return;
 root.dataset.tiltBound='true';
 const reset=card=>{
  if(!card)return;
  card.style.setProperty('--tilt-x','0deg');
  card.style.setProperty('--tilt-y','0deg');
  card.style.setProperty('--shine-x','50%');
  card.style.setProperty('--shine-y','50%');
 };
 root.addEventListener('pointermove',e=>{
  if(prefersReduced||e.pointerType==='touch'||!window.matchMedia('(hover:hover)').matches)return;
  const card=e.target.closest?.('.collection-card');
  if(!card)return;
  const box=card.getBoundingClientRect();
  if(!box.width||!box.height)return;
  const x=(e.clientX-box.left)/box.width-.5;
  const y=(e.clientY-box.top)/box.height-.5;
  card.style.setProperty('--tilt-x',(-y*4).toFixed(2)+'deg');
  card.style.setProperty('--tilt-y',(x*5).toFixed(2)+'deg');
  card.style.setProperty('--shine-x',((x+.5)*100).toFixed(1)+'%');
  card.style.setProperty('--shine-y',((y+.5)*100).toFixed(1)+'%');
 });
 root.addEventListener('pointerout',e=>{
  const card=e.target.closest?.('.collection-card');
  if(card&&!card.contains(e.relatedTarget))reset(card);
 });
 root.addEventListener('focusout',e=>{
  const card=e.target.closest?.('.collection-card');
  if(card&&!card.contains(e.relatedTarget))reset(card);
 });
}
function renderHome(){
 document.body.dataset.galleryRoom=activeCuration;
 applyViewingTheme();
 renderCurationTabs();
 const q=byId('search').value.trim().toLowerCase();
 // A typed artist search intentionally searches the full archive, regardless of tab.
 const shown=q
  ?sortArtists(artists.filter(a=>(a.name+' '+artistHandle(a)).toLowerCase().includes(q)))
  :curationArtists();
 const spotlight=byId('category-spotlight');
 spotlight.replaceChildren();
 const solo=!q&&activeCuration!=='all'&&shown.length>0&&
  new Set(shown.map(artist=>artistHandle(artist).toLowerCase())).size===1;
 if(!q&&activeCuration==='abstract'&&shown.length&&!solo){
  spotlight.append(abstractCarousels(shown));
 }
 if(solo||(!q&&activeCuration==='photography'&&shown.length)){
  const artist=activeCuration==='photography'?
   shown.find(a=>artistHandle(a).toLowerCase()==='giselxphoto')||shown[0]:shown[0];
  const feature=create('section',solo?'solo-exhibition':'photography-solo');
  const works=(isJoinedWork(artist)?artist.media.slice(0,1):artist.media)
   .map((_,index)=>({artist,index}));
  feature.append(create('h3','solo-exhibition-name',artist.name),artworkCarousel(artist.name,
   works,{columns:1,museumLabel:artist.name,onSelect:(a,i)=>startCinema([a],0,i,false)}),
   button('Enter the exhibition ↗','pill primary next-action',()=>goArtist(artist)));
  spotlight.append(feature);
 }
 if(!q&&activeCuration==='illustration'){
  const lineup=shown.filter(artist=>['nikdraperivey','artxygenishim'].includes(artistHandle(artist).toLowerCase()));
  if(lineup.length){
   const works=Array.from({length:20},(_,index)=>lineup.map(artist=>({artist,index}))).flat();
   spotlight.append(create('h3','category-spotlight-title',lineup.map(artist=>artist.name).join(' & ')));
   spotlight.append(artworkCarousel('Featured Illustration',works,{
    onSelect:(artist,index)=>startCinema(lineup,lineup.indexOf(artist),index,false)
   }));
  }
 }
 const root=byId('home-gallery');root.replaceChildren();
 shown.forEach((a,index)=>{
  const card=create('article','collection-card');card.id='artist-'+artistID(a);card.dataset.artistHandle=artistHandle(a).toLowerCase();
  const grid=create('div','card-mosaic');
  if(isJoinedWork(a)){
   const entry=button('','joined-work-link',()=>goArtist(a));
   entry.setAttribute('aria-label','Explore the complete artwork by '+a.name);
   renderArtworkBackdrop(entry,a);
   entry.append(joinedWork(a));grid.append(entry);
  }else a.media.forEach((_,i)=>grid.append(makeTile(a,i)));
  const leadWithName=solo||(activeCuration==='illustration'&&artistHandle(a).toLowerCase()==='turonworld');
  if(!leadWithName)card.append(grid);
  // The gallery image begins at the very top; the main action stays in
  // its upper-right corner rather than following the entire image wall.
  /* Featured artist works carry the Explore the 20 artwork overlay. */
  const head=create('div','card-meta');
  head.append(create('span','collection-sequence',String(index+1).padStart(2,'0')+' / '+String(shown.length).padStart(2,'0')));
  const titleWrap=create('div','card-heading');
  const title=create('h3','card-name');title.append(button(a.name,'artist-name-link',()=>goArtist(a)));titleWrap.append(title);
  const labels=create('div','card-labels');
  labels.append(create('div','card-handle','@'+artistHandle(a)+' on X'));
  labels.append(create('span','card-count',isJoinedWork(a)?'One work · 20 slices':'20 works'));
  titleWrap.append(labels);
  head.append(titleWrap);
  card.append(head);
  if(leadWithName)card.append(grid);
  const actions=create('div','card-footer');
  const date=create('span','card-date',curationDate(a));
  actions.append(date);
  const links=create('div','card-link-actions');
  const follow=link('Follow on X ↗',followIntent(a),'pill primary');follow.dataset.follow='true';links.append(follow);
  links.append(link('Original post ↗',a.postUrl,'ghost'));
  actions.append(links);
  card.append(actions);root.append(card);
 });
 if(!shown.length)root.append(create('div','empty',q?'No artists match this search. Try another name or handle.':'No curations are currently on view in this category.'));
 const label=q?'Search results':CURATION_TABS.find(tab=>tab.id===activeCuration).name;
 byId('home-status').textContent=shown.length+' exhibitions · '+label+' · Newest first';
 attachCardTilt(root);
 scheduleForegroundPalette();
 revealCards(root);
}
function changeMode(mode){
 if(mode!=='wall'&&mode!=='spatial')return;
 wallMode=mode;
 const isWall=mode==='wall';
 const wall=byId('artist-wall'),stage=byId('spatial-stage');
 // Explicit hidden state works with the high-priority masonry CSS.
 wall.hidden=!isWall;stage.hidden=isWall;
 wall.setAttribute('aria-hidden',String(!isWall));
 stage.setAttribute('aria-hidden',String(isWall));
 byId('wall-mode').classList.toggle('active',isWall);
 byId('spatial-mode').classList.toggle('active',!isWall);
 byId('wall-mode').setAttribute('aria-pressed',String(isWall));
 byId('spatial-mode').setAttribute('aria-pressed',String(!isWall));
 if(!isWall)renderSpatial();
}
function renderSpatial(){
 if(!currentArtist)return;
 const n=currentArtist.media.length;
 for(const imageId of ['stage-main','stage-left','stage-right']){
  byId(imageId).referrerPolicy='no-referrer';
 }
 byId('stage-main').src=currentArtist.media[spatialIndex];
 scheduleForegroundPalette();
 setArtBackdrop(byId('spatial-current'),currentArtist.media[spatialIndex]);
 byId('stage-main').alt='Artwork '+(spatialIndex+1)+' of 20 by '+currentArtist.name;
 byId('stage-left').src=currentArtist.media[(spatialIndex+n-1)%n];
 byId('stage-right').src=currentArtist.media[(spatialIndex+1)%n];
 setArtBackdrop(byId('spatial-prev'),currentArtist.media[(spatialIndex+n-1)%n]);
 setArtBackdrop(byId('spatial-next'),currentArtist.media[(spatialIndex+1)%n]);
 byId('stage-counter').textContent=String(spatialIndex+1).padStart(2,'0')+' / 20';
 const dots=byId('stage-dots');dots.replaceChildren();
 for(let i=0;i<n;i++){
  const dot=button('','',()=>{spatialIndex=i;renderSpatial()});
  dot.setAttribute('aria-label','View work '+(i+1));
  if(i===spatialIndex)dot.classList.add('active');
  dots.append(dot);
 }
}
function moveSpatial(delta){spatialIndex=(spatialIndex+delta+20)%20;renderSpatial()}
function renderArtist(a){
 currentArtist=a;
 document.title=a.name+' • TwentyX Gallery';
 scheduleForegroundPalette();
 byId('artist-title').textContent=a.name;
 fitArtistHeadlines();
 const joined=isJoinedWork(a);
 byId('artist-handle').textContent='@'+artistHandle(a)+' on X · '+(joined?'One work in 20 slices':'20 works');
 byId('wall-mode').hidden=joined;
 byId('spatial-mode').hidden=joined;
 const cue=byId('artist-view').querySelector('.artist-interaction-cue span:last-child');
 cue.textContent=joined?'View the original slices side by side · Zoom in to see the detail':'Hover to preview · Tap or click any piece to enlarge · Swipe or use arrow keys in cinema';
 byId('artist-wall').closest('.artist-room-display').setAttribute('aria-label',joined?'One work shown in 20 original slices':'Twenty original artworks');
 byId('artist-date').textContent=curationDate(a);
 byId('artist-all-curations').hidden=artistCurations(a).length<2;
 byId('artist-all-curations').href=artistPath(a);
 byId('follow-link').href=followIntent(a);byId('follow-link').dataset.follow='true';
 byId('original-link').href=a.postUrl;
 const wall=byId('artist-wall');wall.replaceChildren();
 wall.classList.toggle('joined-wall',joined);
 if(joined){
  const scroll=create('div','joined-work-scroll');
  renderArtworkBackdrop(scroll,a);
  scroll.append(joinedWork(a));
  const zoom=button('Zoom in','ghost joined-work-zoom',()=>{
   const enlarged=scroll.classList.toggle('is-enlarged');
   zoom.textContent=enlarged?'Fit artwork':'Zoom in';
   zoom.setAttribute('aria-pressed',String(enlarged));
  });
  zoom.setAttribute('aria-pressed','false');
  wall.append(zoom,scroll);
 }else a.media.forEach((_,i)=>wall.append(makeTile(a,i)));
 revealCards(wall);
 spatialIndex=0;
 changeMode('wall');
 const index=artists.findIndex(item=>artistID(item)===artistID(a));
 const prev=artists[(index+artists.length-1)%artists.length];
 const next=artists[(index+1)%artists.length];
 byId('previous-artist').textContent='← '+prev.name;
 byId('next-artist').textContent=next.name+' →';
 byId('previous-artist').onclick=()=>goArtist(prev);
 byId('next-artist').onclick=()=>goArtist(next);
 byId('copy-artist').onclick=()=>copyLink(artistURL(a),byId('copy-artist'));
 byId('copy-curation').onclick=()=>copyLink(new URL(curationPath(a),CANONICAL).href,byId('copy-curation'));
 byId('download-qr').onclick=()=>downloadPoster(a,byId('download-qr'));
 byId('play-artist').onclick=()=>startCinema(artists,Math.max(0,artists.findIndex(x=>artistID(x)===artistID(a))),0,true);
}
function creditName(name){
 return name.replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200D\uFE0F\u20E3]/gu,'').trim().replace(/\s+/g,' ');
}
function renderArtistCredits(){
 const root=byId('artist-credits-list');
 const unique=new Map(artists.map(a=>[artistHandle(a).toLowerCase(),a]));
 const ordered=[...unique.values()].sort((a,b)=>a.name.localeCompare(b.name,'en',{sensitivity:'base'}));
 root.replaceChildren(...ordered.map(a=>{
  const item=create('li');
  item.append(link(creditName(a.name)||'@'+artistHandle(a),artistPath(a),''));
  return item;
 }));
}
function renderArtistArchive(artist){
 const owner=artistURL(artist), root=byId('archive-curations');
 const submit=byId('archive-download'), status=byId('archive-status');
 const curations=artistCurations(artist);
 status.textContent='';
 byId('archive-copy').onclick=()=>copyLink(owner,byId('archive-copy'));
 const choices=curations.map(curation=>{
  const item=create('article','artist-archive-entry');
  const entry=link('',curationPath(curation),'archive-preview');
  entry.removeAttribute('target');
  const image=create('img');
  image.loading='lazy';image.alt='';
  entry.append(image,create('strong','','Enter exhibition ↗'),create('span','',curationDate(curation)));
  renderArtworkPreview(image,curation,curation.media[previewIndex(curation)]);
  const checkbox=create('input');checkbox.type='checkbox';checkbox.checked=true;
  const label=create('label','archive-choice');label.append(checkbox,' Include in brochure');
  const copy=button('Copy curation link','ghost',()=>copyLink(new URL(curationPath(curation),CANONICAL).href,copy));
  item.append(entry,label,copy);
  return {checkbox,curation};
 });
 const update=()=>{submit.disabled=!choices.some(({checkbox})=>checkbox.checked)};
 root.replaceChildren(...choices.map(({checkbox})=>checkbox.closest('article')));
 choices.forEach(({checkbox})=>checkbox.addEventListener('change',update));
 update();
 submit.onclick=async()=>{
  submit.disabled=true;status.textContent='Preparing your booklet…';
  try{
   const selected=choices.filter(({checkbox})=>checkbox.checked).map(({curation})=>curation);
   const sheets=await Promise.all(selected.map(async curation=>{
    const data=await datedBrochure(curation,{embedded:true});
    return {curation,image:await new Promise((resolve,reject)=>{
     const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(data);
    })};
   }));
   const booklet=document.implementation.createHTMLDocument('TwentyX · '+artist.name);
   const style=booklet.createElement('style');
   style.textContent='body{margin:2rem auto;max-width:59rem;padding:1rem;font:17px system-ui;background:#14121a;color:#fff}a{color:inherit}section{margin:2rem 0;break-before:page}img{display:block;width:100%;height:auto}@media print{body{margin:0;padding:0}img{max-height:86vh;object-fit:contain}section{margin:0}}';
   booklet.head.append(style);
   const heading=booklet.createElement('h1');heading.textContent=artist.name+' · TwentyX';
   const artistLink=booklet.createElement('a');artistLink.href=owner;artistLink.textContent=owner;
   booklet.body.append(heading,artistLink);
   for(const {curation,image} of sheets){
    const section=booklet.createElement('section');
    const link=booklet.createElement('a');link.href=new URL(curationPath(curation),CANONICAL).href;
    link.textContent=curationDate(curation)+' · View exhibition';
    const artwork=booklet.createElement('img');artwork.src=image;artwork.alt='TwentyX brochure · '+curationDate(curation);
    section.append(link,artwork);booklet.body.append(section);
   }
   const url=URL.createObjectURL(new Blob(['<!doctype html>'+booklet.documentElement.outerHTML],{type:'text/html;charset=utf-8'}));
   const download=link('',url);download.download='TwentyX-'+artistHandle(artist)+'-curations.html';
   document.body.append(download);download.click();download.remove();
   setTimeout(()=>URL.revokeObjectURL(url),30000);
   status.textContent='Booklet downloaded. Use Print to save it as a PDF.';
  }catch(error){status.textContent=error.message}
  finally{update()}
 };
}
function renderRoute(){
 renderArtistCredits();
 const photographyPage=new URLSearchParams(location.search).get('room')==='photography';
 if(photographyPage)activeCuration='photography';
 else if(activeCuration==='photography')activeCuration='postphotography';
 const id=routeArtist(),match=artists.find(a=>artistID(a)===id);
 const onArtist=Boolean(match);
 byId('home-view').hidden=onArtist;
 document.body.dataset.view=onArtist?'artist':'home';
 byId('featured-six').hidden=onArtist||photographyPage;
 document.body.classList.toggle('photography-page',photographyPage&&!onArtist);
 byId('arrival-image').hidden=onArtist||photographyPage||!arrivalArtist;
 const landing=onArtist&&!new URLSearchParams(location.search).has('artist')&&artistCurations(match).length>1;
 byId('artist-view').hidden=!onArtist||landing;
 byId('artist-archive').hidden=!landing;
 if(landing){
  currentArtist=null;
  document.title=match.name+' • TwentyX Curations';
  document.body.dataset.artistRoom=artistRoom(match);
  applyViewingTheme();
  byId('archive-name').textContent=creditName(match.name)||artistHandle(match);
  scheduleHeadlineFit();
  byId('archive-x').textContent='@'+artistHandle(match)+' on X';
  byId('archive-x').href=artistX(match);
  renderArtistArchive(match);
 }else if(onArtist){
  delete document.body.dataset.galleryRoom;
  document.body.dataset.artistRoom=artistRoom(match);
  applyViewingTheme();
  renderArtist(match);
 }
 else{
  delete document.body.dataset.artistRoom;
  currentArtist=null;document.title=photographyPage?'Photography • TwentyX':'TwentyX • ArtVision X';
  renderHome();
  scheduleForegroundPalette();
 }
}
function openHelp(key){
 const data=help[key]||help.about;
 byId('help-title').textContent=data[0];byId('help-body').replaceChildren(create('p','',data[1]));
 if(!byId('help-modal').open)byId('help-modal').showModal();
}
function makeChecklist(){
 selection=new Set(artists.map(artistID));
 const list=byId('artist-checklist');list.replaceChildren();
 artists.forEach(a=>{
  const label=create('label','checkartist'),check=create('input');
  check.type='checkbox';check.value=artistID(a);check.checked=true;
  check.addEventListener('change',()=>{if(check.checked)selection.add(check.value);else selection.delete(check.value);updateSelectionCount()});
  const body=create('span');body.append(create('b','',a.name),create('small','','@'+artistHandle(a)+' • 20 works'));
  label.append(check,body);list.append(label);
 });
 updateSelectionCount();
}
function updateSelectionCount(){
 byId('selection-count').textContent=selection.size+' artist'+(selection.size===1?'':'s')+' selected';
 byId('launch-selection').disabled=selection.size===0;
}
function selectAll(checked){
 const boxes=byId('artist-checklist').querySelectorAll('input');
 boxes.forEach(box=>{box.checked=checked});
 selection=checked?new Set(artists.map(artistID)):new Set();
 updateSelectionCount();
}
function showCinema(fullscreen=false){
 const c=byId('cinema');
 c.classList.add('active');
 c.setAttribute('aria-hidden','false');
 document.body.style.overflow='hidden';
 c.focus();
 // Only the explicitly chosen Fullscreen Show requests native fullscreen.
 // Artwork magnification stays in a centered, full-size gallery overlay.
 if(fullscreen && typeof c.requestFullscreen==='function'){
  try{
   Promise.resolve(c.requestFullscreen({navigationUI:'hide'}))
    .then(()=>{cinemaNativeFullscreen=Boolean(document.fullscreenElement)})
    .catch(()=>{cinemaNativeFullscreen=false});
  }catch{cinemaNativeFullscreen=false}
 }
}
function startCinema(list,artistIndex,artIndex,autoplay){
 if(!list.length)return;
 lastFocus=document.activeElement;
 viewerArtists=list.slice();viewerArtistIndex=artistIndex||0;
 viewerWorkIndex=isJoinedWork(viewerArtists[viewerArtistIndex])?0:artIndex||0;
 if(byId('selection-modal').open)byId('selection-modal').close();
 showCinema(Boolean(autoplay));renderCinema();setPlaying(Boolean(autoplay)&&!prefersReduced);
}
function renderCinema(){
 if(!viewerArtists.length)return;
 const a=viewerArtists[viewerArtistIndex];
 byId('cinema-artist').textContent=a.name;
 byId('cinema-follow').href=followIntent(a);byId('cinema-follow').dataset.follow='true';
 const joined=isJoinedWork(a);
 byId('cinema-progress').textContent=joined?'One work · 20 slices':String(viewerWorkIndex+1).padStart(2,'0')+' / 20';
 const image=byId('cinema-img');
 const viewport=image.parentElement;
 viewport.querySelector('.joined-work')?.remove();
 image.hidden=joined;
 if(joined){
  const work=joinedWork(a);work.classList.add('cinema-joined-work');
  image.after(work);
  viewport.style.removeProperty('--artwork-source');
  renderArtworkBackdrop(byId('cinema').querySelector('.cinema-background'),a);
  return;
 }
 image.src=a.media[viewerWorkIndex];
 colorFromArtwork(a.media[viewerWorkIndex]);
 setArtBackdrop(viewport,a.media[viewerWorkIndex]);
 renderArtworkBackdrop(byId('cinema').querySelector('.cinema-background'),a,a.media[viewerWorkIndex]);
 image.alt='Artwork '+(viewerWorkIndex+1)+' of 20 by '+a.name;
 image.style.animation='none';void image.offsetWidth;image.style.animation='';
 // No thumbnail strip in cinema: the current artwork fills the entire stage.
}
function cinemaWorkCount(artist){return isJoinedWork(artist)?1:artist.media.length}
function cinemaStep(delta){
 viewerWorkIndex+=delta;
 if(viewerWorkIndex>=cinemaWorkCount(viewerArtists[viewerArtistIndex])){viewerWorkIndex=0;viewerArtistIndex=(viewerArtistIndex+1)%viewerArtists.length}
 if(viewerWorkIndex<0){
  viewerArtistIndex=(viewerArtistIndex+viewerArtists.length-1)%viewerArtists.length;
  viewerWorkIndex=cinemaWorkCount(viewerArtists[viewerArtistIndex])-1;
 }
 renderCinema();
}
function cinemaArtistStep(delta){
 viewerArtistIndex=(viewerArtistIndex+delta+viewerArtists.length)%viewerArtists.length;
 viewerWorkIndex=0;renderCinema();
}
function hideCinemaControls(){
 const cinema=byId('cinema');
 if(!prefersReduced && cinema.classList.contains('active') && cinema.classList.contains('playing')){
  cinema.classList.add('controls-hidden');
 }
}
function revealCinemaControls(){
 const cinema=byId('cinema');
 cinema.classList.remove('controls-hidden');
 if(cinemaFadeTimer){clearTimeout(cinemaFadeTimer);cinemaFadeTimer=null}
 if(!prefersReduced && cinema.classList.contains('active') && cinema.classList.contains('playing')){
  cinemaFadeTimer=setTimeout(hideCinemaControls,2400);
 }
}
function setPlaying(playing){
 if(timer){clearInterval(timer);timer=null}
 const cinema=byId('cinema');
 cinema.classList.toggle('playing',playing);
 byId('cinema-play').textContent=playing?'Ⅱ Pause':'▶ Play';
 if(playing)timer=setInterval(()=>cinemaStep(1),Number(byId('cinema-speed').value)||5000);
 revealCinemaControls();
}
function stopCinema(){
 setPlaying(false);
 const el=byId('cinema');el.classList.remove('active','playing','controls-hidden');el.setAttribute('aria-hidden','true');
 if(cinemaFadeTimer){clearTimeout(cinemaFadeTimer);cinemaFadeTimer=null}
 document.body.style.overflow='';
 if(document.fullscreenElement && typeof document.exitFullscreen==='function') Promise.resolve(document.exitFullscreen()).catch(()=>{});
 cinemaNativeFullscreen=false;
 viewerArtists=[];
 scheduleForegroundPalette();
 if(lastFocus&&lastFocus.isConnected)lastFocus.focus();
}
async function copyLink(url,target){
 try{
  if(!navigator.clipboard||!window.isSecureContext)throw Error('Clipboard not available');
  await navigator.clipboard.writeText(url);
  const original=target.textContent;target.textContent='✓ Link copied';
  setTimeout(()=>{target.textContent=original},1700);
 }catch{window.prompt('Copy this artist page URL:',url)}
}
const brochureDate=new Intl.DateTimeFormat('en-US',{dateStyle:'long'});
function brochureRange(artist,now=new Date()){
 const first=[...artistCurations(artist),artist].map(item=>item.date)
  .filter(date=>/^\d{4}-\d{2}-\d{2}$/.test(date)).sort()[0];
 return curationDate({date:first},now);
}
async function datedBrochure(artist,{embedded=false}={}){
 const base='/welcome/'+artistHandle(artist).toLowerCase()+'-'+artistID(artist);
 const theme=document.body.dataset.theme;
 const range=brochureRange(artist);
 for(const path of [base+'--'+theme+'.svg',base+'.svg']){
  try{
   const response=await fetch(path);
   if(!response.ok)continue;
   const svg=new DOMParser().parseFromString(await response.text(),'image/svg+xml');
   const date=svg.querySelector('#brochure-date');
   if(!date||(embedded&&[...svg.querySelectorAll('image')].some(image=>/^https?:/i.test(image.getAttribute('href')||''))))continue;
   date.textContent=range;
   return new Blob([new XMLSerializer().serializeToString(svg.documentElement)],{type:'image/svg+xml'});
  }catch{}
 }
 throw Error('A dated brochure is temporarily unavailable.');
}
async function downloadPoster(artist,target){
 const original=target.textContent;
 target.disabled=true;
 target.textContent='Preparing exhibition brochure…';
 try{
  const sheet=await datedBrochure(artist);
  const url=URL.createObjectURL(sheet);
  const download=link('',url);
  download.removeAttribute('target');
  download.download='TwentyX-'+artistHandle(artist)+'-exhibition.svg';
  download.setAttribute('aria-label','Download exhibition brochure');
  document.body.append(download);
  download.click();
  download.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
 }catch(error){
  window.alert(error.message);
 }finally{
  target.disabled=false;
  target.textContent=original;
 }
}
async function subscribeOpportunities(event){
 event.preventDefault();
 const form=byId('opportunity-signup'),input=byId('subscribe-email'),status=byId('subscribe-status'),submit=byId('subscribe-submit');
 const email=input.value.trim(),cadence=form.querySelector('input[name="cadence"]:checked')?.value;
 const website=form.querySelector('input[name="website"]')?.value||'';
 status.textContent='';
 if(!input.validity.valid){input.focus();status.textContent='Please enter a valid email address.';return}
 if(!byId('subscribe-consent').checked){status.textContent='Please confirm that you want ArtVision opportunity emails.';byId('subscribe-consent').focus();return}
 if(!['weekday','weekly','weekend'].includes(cadence)){status.textContent='Please choose how often you want updates.';return}
 submit.disabled=true;submit.textContent='Saving your preference…';
 try{
  const response=await fetch('https://xtkdnyqjheewsqnvugaj.supabase.co/functions/v1/artvision-subscribe',{
   method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({email,cadence,consent:true,website,source:'twentyx.artvision.today'})
  });
  const payload=await response.json().catch(()=>({}));
  if(!response.ok||!payload.ok)throw Error(payload.error||'The subscription service is temporarily unavailable.');
  status.textContent='You’re on the ArtVision list. Your '+({weekday:'weekday',weekly:'weekly',weekend:'weekend'}[cadence])+' preference has been saved. Welcome.';
  form.reset();
 }catch(error){
  status.textContent='We could not save your email yet. Please try again.';
  console.warn('Opportunity subscription could not be saved:',error.message);
 }finally{submit.disabled=false;submit.textContent='Join the ArtVision list ↗'}
}
async function playBlunder(){
 const Audio=window.AudioContext||window.webkitAudioContext;
 if(!Audio)return;
 let context;
 try{
  context=new Audio();
  await context.resume();
  const start=context.currentTime;
  [220,174.61,130.81].forEach((pitch,index)=>{
   const at=start+index*.23;
   const length=index===2?.38:.17;
   const voice=context.createOscillator(), gain=context.createGain(), filter=context.createBiquadFilter();
   voice.type='sawtooth';
   voice.frequency.setValueAtTime(pitch,at);
   voice.frequency.exponentialRampToValueAtTime(pitch*.78,at+length);
   filter.type='lowpass';filter.frequency.setValueAtTime(760,at);
   filter.frequency.exponentialRampToValueAtTime(300,at+length);
   gain.gain.setValueAtTime(.001,at);
   gain.gain.exponentialRampToValueAtTime(.07,at+.045);
   gain.gain.exponentialRampToValueAtTime(.001,at+length);
   voice.connect(filter).connect(gain).connect(context.destination);
   voice.start(at);voice.stop(at+length);
   if(index===2)voice.onended=()=>{void context.close().catch(()=>{})};
  });
 }catch{if(context)void context.close().catch(()=>{})}
}

function bindCurationIntake(){
 const tab=byId('curation-eye-tab');
 const dialog=byId('curation-intake');
 const input=byId('curation-post-url');
 const wtf=byId('curation-wtf'), panel=byId('curation-wtf-panel');
 byId('reprimand-dev').addEventListener('click',()=>{
  byId('reprimand-dialog').showModal();
  void playBlunder();
 });
 wtf.addEventListener('click',()=>{
  panel.hidden=!panel.hidden;
  wtf.setAttribute('aria-expanded',String(!panel.hidden));
 });
 let drag;
 let suppressClick=false;

 function moveTab(left,top){
  tab.style.left=Math.max(0,Math.min(left,window.innerWidth-tab.offsetWidth))+'px';
  tab.style.top=Math.max(0,Math.min(top,window.innerHeight-tab.offsetHeight))+'px';
  tab.dataset.labelSide=tab.offsetLeft>window.innerWidth/2?'left':'right';
 }

 tab.addEventListener('pointerdown',event=>{
  if(!event.isPrimary||event.button!==0)return;
  suppressClick=false;
  const bounds=tab.getBoundingClientRect();
  drag={id:event.pointerId,x:event.clientX,y:event.clientY,left:bounds.left,top:bounds.top};
  tab.setPointerCapture(event.pointerId);
 });
 tab.addEventListener('pointermove',event=>{
  if(drag?.id!==event.pointerId)return;
  const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
  if(!suppressClick&&Math.hypot(dx,dy)<7)return;
  suppressClick=true;
  moveTab(drag.left+dx,drag.top+dy);
 });
 tab.addEventListener('lostpointercapture',()=>{drag=undefined});
 window.addEventListener('resize',()=>{
  if(!tab.style.left)return;
  const bounds=tab.getBoundingClientRect();
  moveTab(bounds.left,bounds.top);
 });
 tab.addEventListener('click',event=>{
  if(suppressClick&&event.detail!==0){suppressClick=false;return}
  dialog.showModal();
 });
 input.addEventListener('input',()=>input.setCustomValidity(''));
 byId('curation-intake-form').addEventListener('submit',event=>{
  const url=new URL(input.value);
  const match=url.pathname.match(/^\/([a-z\d_]{1,15})\/status\/(\d+)\/?$/i);
  if(url.protocol!=='https:'||!['x.com','www.x.com','twitter.com','www.twitter.com'].includes(url.host)||url.username||url.password||!match){
   event.preventDefault();
   input.setCustomValidity('Enter the link to your original X post, including /status/ and the post number.');
   input.reportValidity();
   return;
  }
  byId('curation-intake-body').value='### Original X post\n\nhttps://x.com/'+match[1]+'/status/'+match[2];

 });
}

function bindCategoryRequest(){
 const form=byId('category-request-form');
 const post=byId('category-post-url');
 const category=byId('category-request-room');
 const custom=byId('category-request-custom');
 for(const tab of CURATION_TABS.filter(tab=>tab.id!=='all')){
  const option=create('option','',tab.name);
  option.value=tab.id;
  category.add(option,category.lastElementChild);
 }
 category.addEventListener('change',()=>{
  const show=category.value==='custom';
  byId('category-request-custom-field').hidden=!show;
  custom.disabled=!show;
  custom.required=show;
 });
 post.addEventListener('input',()=>post.setCustomValidity(''));
 custom.addEventListener('input',()=>custom.setCustomValidity(''));
 form.addEventListener('submit',event=>{
  let url;
  try{url=new URL(post.value)}catch{}
  const match=url?.pathname.match(/^\/([a-z\d_]{1,15})\/status\/(\d+)\/?$/i);
  if(!match||url.protocol!=='https:'||!['x.com','www.x.com','twitter.com','www.twitter.com'].includes(url.host)||url.username||url.password){
   event.preventDefault();
   post.setCustomValidity('Enter the link to the original X post, including its post number.');
   post.reportValidity();
   return;
  }
  const suggested=category.value==='custom'?custom.value.trim():category.selectedOptions[0].textContent;
  if(!suggested){
   event.preventDefault();
   custom.setCustomValidity('Enter the name of your suggested category.');
   custom.reportValidity();
   return;
  }
  const action=byId('category-request-action').value;
  byId('category-request-body').value=[
   '### Original X post with #TwentyX','https://x.com/'+match[1]+'/status/'+match[2],
   '### Requested placement',action,'### Category',suggested
  ].join('\n\n');
 });
}

function bindUI(){
 document.querySelectorAll('[data-open-mission]').forEach(trigger=>{
  trigger.addEventListener('click',()=>byId('mission-dialog').showModal());
 });
 bindCurationIntake();
 bindCategoryRequest();
 byId('opportunity-signup').addEventListener('submit',subscribeOpportunities);
 byId('header-subscribe').addEventListener('click',()=>{const d=byId('opportunities');if(!d.open)d.showModal()});
 byId('opportunities-close').addEventListener('click',()=>byId('opportunities').close());
 byId('theme-dock-panel').setAttribute('aria-hidden','true');
 if('inert' in byId('theme-dock-panel'))byId('theme-dock-panel').inert=true;
 byId('theme-dock-tab').addEventListener('click',()=>setThemeDock(byId('theme-dock').dataset.open!=='true'));
 byId('theme-dock-close').addEventListener('click',()=>setThemeDock(false));
 byId('theme-select').addEventListener('change',event=>setTheme(event.target.value));
 document.querySelectorAll('[data-open-guide]').forEach(b=>b.addEventListener('click',()=>showGuide(b.dataset.openGuide)));
 const removal=byId('removal-dialog');
 const removalHandle=byId('removal-handle');
 document.querySelectorAll('[data-open-removal]').forEach(button=>button.addEventListener('click',()=>{
  const guide=byId('guide-drawer');
  if(guide.open)guide.close();
  const intake=byId('curation-intake');
  const reprimand=byId('reprimand-dialog');
  if(reprimand.open)reprimand.close();
  if(intake.open)intake.close();
  removalHandle.value=currentArtist ? '@'+artistHandle(currentArtist) : '';
  if(!removal.open)removal.showModal();
 }));
 byId('close-removal').addEventListener('click',()=>removal.close());
 byId('removal-request').addEventListener('submit',event=>{
  event.preventDefault();
  const handle=removalHandle.value.trim().replace(/^@/,'').toLowerCase();
  if(!/^[a-z0-9_]{1,15}$/.test(handle))return;
  const request=new URL('https://github.com/DrkSiddh/twentyx-gallery/issues/new');
  request.searchParams.set('title','TwentyX exhibition removal request');
  request.searchParams.set('body','Please remove my TwentyX exhibitions for @'+handle+'.\n\nArtVision: please verify this request with me on X before processing it.');
  window.location.assign(request.href);
 });
 byId('guide-close').addEventListener('click',()=>byId('guide-drawer').close());
 byId('guide-community').addEventListener('click',()=>{
  byId('guide-drawer').close();
  openXAction('community');
 });
 byId('x-action-guide').addEventListener('click',()=>{
  byId('x-action-modal').close();
  showGuide('ideas');
 });
 document.querySelectorAll('[data-guide-tab]').forEach(tab=>tab.addEventListener('click',()=>showGuide(tab.dataset.guideTab)));
 byId('enter-artvision').addEventListener('click',()=>openXAction('community'));
 byId('artist-join-community').addEventListener('click',()=>{byId('curation-intake').close();openXAction('community')});
 byId('artist-join-guide').addEventListener('click',()=>{byId('curation-intake').close();showGuide('ideas')});
 byId('x-action-continue').addEventListener('click',openPendingX);
 byId('x-action-close').addEventListener('click',()=>byId('x-action-modal').close());
 byId('x-action-done').addEventListener('click',()=>byId('x-action-modal').close());
 const cinema=byId('cinema');
 cinema.addEventListener('pointermove',revealCinemaControls);
 cinema.addEventListener('touchstart',revealCinemaControls,{passive:true});
 cinema.addEventListener('focusin',revealCinemaControls);
 cinema.addEventListener('click',revealCinemaControls);
 window.addEventListener('resize',fitArtistHeadlines);
 window.addEventListener('resize',fitCategoryTitle);
 document.addEventListener('fullscreenchange',()=>{
  if(cinemaNativeFullscreen && !document.fullscreenElement && byId('cinema').classList.contains('active')) stopCinema();
 });
 document.addEventListener('click',popFollow);
 byId('home-link').addEventListener('click',event=>{event.preventDefault();goHome()});
 byId('feature-artwork').addEventListener('click',()=>{if(featuredArtist)startCinema(artists,Math.max(0,artists.findIndex(x=>artistID(x)===artistID(featuredArtist))),featuredIndex,false)});
 byId('feature-enter').addEventListener('click',()=>{if(featuredArtist)goArtist(featuredArtist)});
 byId('arrival-artwork').addEventListener('click',()=>{if(arrivalArtist)startCinema(artists,Math.max(0,artists.findIndex(x=>artistID(x)===artistID(arrivalArtist))),arrivalWorkIndex,false)});
 byId('arrival-enter').addEventListener('click',()=>{if(arrivalArtist)goArtist(arrivalArtist)});
 byId('feature-rotate').addEventListener('click',()=>featureWork(true));
 const chamber=byId('feature-chamber');
 chamber.addEventListener('pointermove',e=>{
  if(prefersReduced||e.pointerType==='touch')return;
  const r=chamber.getBoundingClientRect();const x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
  chamber.style.setProperty('--tiltX',(-y*4).toFixed(2)+'deg');chamber.style.setProperty('--tiltY',(x*5).toFixed(2)+'deg');
  byId('feature-artwork').style.setProperty('--parallax-x',(x*18).toFixed(1)+'px');
  byId('feature-artwork').style.setProperty('--parallax-y',(y*18).toFixed(1)+'px');
 });
 chamber.addEventListener('pointerleave',()=>{
  chamber.style.setProperty('--tiltX','0deg');chamber.style.setProperty('--tiltY','0deg');
  byId('feature-artwork').style.setProperty('--parallax-x','0px');
  byId('feature-artwork').style.setProperty('--parallax-y','0px');
 });
 const spatial=byId('spatial-stage');
 spatial.addEventListener('pointermove',event=>{
  if(prefersReduced||event.pointerType==='touch')return;
  const bounds=spatial.getBoundingClientRect(),x=(event.clientX-bounds.left)/Math.max(1,bounds.width)-.5;
  for(const id of ['spatial-prev','spatial-current','spatial-next']){
   byId(id).style.setProperty('--parallax-x',(x*12).toFixed(1)+'px');
  }
 });
 spatial.addEventListener('pointerleave',()=>{
  for(const id of ['spatial-prev','spatial-current','spatial-next'])byId(id).style.setProperty('--parallax-x','0px');
 });
 cinema.querySelector('.cinema-viewport').addEventListener('pointermove',event=>{
  if(prefersReduced||event.pointerType==='touch')return;
  const frame=cinema.querySelector('.cinema-viewport'),box=frame.getBoundingClientRect();
  frame.style.setProperty('--parallax-x',(((event.clientX-box.left)/Math.max(1,box.width)-.5)*15).toFixed(1)+'px');
  frame.style.setProperty('--parallax-y',(((event.clientY-box.top)/Math.max(1,box.height)-.5)*15).toFixed(1)+'px');
 });
 byId('back-to-all').addEventListener('click',goHome);
 byId('search').addEventListener('input',renderHome);
 byId('surprise').addEventListener('click',()=>{const pool=byId('search').value.trim()?artists:curationArtists();if(pool.length)goArtist(pool[Math.floor(Math.random()*pool.length)])});
 byId('wall-mode').addEventListener('click',()=>changeMode('wall'));
 byId('spatial-mode').addEventListener('click',()=>changeMode('spatial'));
 byId('spatial-prev').addEventListener('click',()=>moveSpatial(-1));
 byId('spatial-next').addEventListener('click',()=>moveSpatial(1));
 byId('stage-prev-button').addEventListener('click',()=>moveSpatial(-1));
 byId('stage-next-button').addEventListener('click',()=>moveSpatial(1));
 byId('spatial-current').addEventListener('click',()=>startCinema(artists,Math.max(0,artists.findIndex(x=>artistID(x)===artistID(currentArtist))),spatialIndex,false));
 byId('choose-slideshow').addEventListener('click',()=>{makeChecklist();byId('selection-modal').showModal()});
 byId('close-selection').addEventListener('click',()=>byId('selection-modal').close());
 byId('select-all').addEventListener('click',()=>selectAll(true));
 byId('select-none').addEventListener('click',()=>selectAll(false));
 byId('launch-selection').addEventListener('click',()=>startCinema(artists.filter(a=>selection.has(artistID(a))),0,0,true));
 document.querySelectorAll('[data-info]').forEach(b=>b.addEventListener('click',()=>openHelp(b.dataset.info)));
 byId('close-help').addEventListener('click',()=>byId('help-modal').close());
 byId('help-done').addEventListener('click',()=>byId('help-modal').close());
 byId('cinema-info').addEventListener('click',()=>openHelp('cinema'));
 byId('cinema-download').addEventListener('click',()=>{const a=viewerArtists[viewerArtistIndex];if(a)downloadPoster(a,byId('cinema-download'))});
 byId('cinema-close').addEventListener('click',stopCinema);
 byId('cinema-previous').addEventListener('click',()=>cinemaStep(-1));
 byId('cinema-next').addEventListener('click',()=>cinemaStep(1));
 byId('cinema-previous-artist').addEventListener('click',()=>cinemaArtistStep(-1));
 byId('cinema-next-artist').addEventListener('click',()=>cinemaArtistStep(1));
 byId('cinema-play').addEventListener('click',()=>setPlaying(!timer));
 byId('cinema-speed').addEventListener('change',()=>{if(timer)setPlaying(true)});
 document.addEventListener('keydown',event=>{
  if(byId('cinema').classList.contains('active')){
   revealCinemaControls();
   if(byId('help-modal').open)return;
   const key=event.key;
   if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' ','Escape'].includes(key))event.preventDefault();
   if(key==='Escape')stopCinema();
   if(key==='ArrowLeft')cinemaStep(-1);
   if(key==='ArrowRight')cinemaStep(1);
   if(key==='ArrowUp')cinemaArtistStep(-1);
   if(key==='ArrowDown')cinemaArtistStep(1);
   if(key===' ')setPlaying(!timer);
  }else if(currentArtist&&wallMode==='spatial'&&!byId('help-modal').open&&!(event.target instanceof HTMLInputElement)){
   if(event.key==='ArrowRight')moveSpatial(1);
   if(event.key==='ArrowLeft')moveSpatial(-1);
  }
 });
 let startX=0,startY=0;
 const c=byId('cinema');
 c.addEventListener('touchstart',event=>{startX=event.changedTouches[0].clientX;startY=event.changedTouches[0].clientY},{passive:true});
 c.addEventListener('touchend',event=>{
  const dx=event.changedTouches[0].clientX-startX,dy=event.changedTouches[0].clientY-startY;
  if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.2)cinemaStep(dx<0?1:-1);
  else if(Math.abs(dy)>65&&Math.abs(dy)>Math.abs(dx)*1.2)cinemaArtistStep(dy<0?1:-1);
 },{passive:true});
 window.addEventListener('popstate',()=>{renderRoute();window.scrollTo(0,0)});
}
async function syncLatestExhibitions(){
 try{
  const response=await fetch('/data/collections.json?v='+Date.now(),{cache:'no-store'});
  if(!response.ok)throw Error('HTTP '+response.status);
  const data=await response.json();
  if(!Array.isArray(data)||!data.length||!data.every(valid))throw Error('Invalid exhibition data');
  const fresh=sortArtists(data);
  if(JSON.stringify(fresh)===JSON.stringify(artists))return;
  const currentIds=new Set(fresh.map(artistID));
  if(arrivalArtist&&!currentIds.has(artistID(arrivalArtist))){
   arrivalArtist=null;
   arrivalSignature='';
  }
  if(viewerArtists.some(a=>!currentIds.has(artistID(a))))stopCinema();
  artists=fresh;
  byId('artist-count').textContent=artists.length;
  byId('work-count').textContent=(artists.length*20).toLocaleString();
  renderRoute();
  featureWork(false);
  renderNewArrivals();
  void renderArrivalImage();
  scheduleHeadlineFit();
 }catch(error){
  if(!artists.length){
   byId('home-status').textContent='The exhibition could not load: '+error.message;
   byId('home-view').hidden=false;byId('artist-view').hidden=true;
  }else console.warn('Live refresh unavailable; displaying bundled artworks:',error.message);
 }
}
async function load(){
 setDayPhase();initializeTheme();setInterval(()=>{setDayPhase();featureWork(false)},60000);bindUI();
 window.setInterval(syncLatestExhibitions,120000);
 window.addEventListener('scroll',scheduleForegroundPalette,{capture:true,passive:true});
 window.addEventListener('resize',scheduleForegroundPalette);
 document.addEventListener('load',event=>{
  if(event.target instanceof HTMLImageElement)scheduleForegroundPalette();
 },true);
 let seeded=[];
 try{
  const el=byId('seeded-artists');
  if(el){
   const data=JSON.parse(el.textContent);
   if(Array.isArray(data))seeded=sortArtists(data.filter(valid));
  }
 }catch(error){console.warn('Initial exhibition seed could not be read:',error)}
 if(!seeded.length){
  seeded=sourceArtistsFromArtworkDOM();
  seedRecoverySource='rendered HTML';
 }
 // Paint all twenty artworks immediately, without a network request.
 if(seeded.length){
  artists=seeded;
  if(!curationArtists(activeCuration).length)activeCuration='all';
  byId('artist-count').textContent=artists.length;
  byId('work-count').textContent=(artists.length*20).toLocaleString();
  renderRoute();
  featureWork(false);
  void renderArrivalImage();
  scheduleHeadlineFit();
 }
 await syncLatestExhibitions();
}
load();
