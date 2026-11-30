import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM,VirtualConsole} from 'jsdom';

const publishedArtists=JSON.parse(readFileSync('artists.json','utf8'));
const newestFirst=artists=>[...artists].sort((a,b)=>b.postId.localeCompare(a.postId));
const roomIds=['postphotography','photography','sculpture','sketchbook','illustration','abstract','fine-art','anime'];
function uncategorizedArtists(gallery){
 const curatedIds=new Set(roomIds.flatMap(room=>gallery.curationArtists(room).map(a=>a.postId)));
 return newestFirst(publishedArtists.filter(a=>!curatedIds.has(a.postId)));
}
function assertGalleryTotals(doc){
 assert.equal(Number(doc.getElementById('artist-count').textContent),publishedArtists.length);
 assert.equal(doc.getElementById('work-count').textContent,(publishedArtists.length*20).toLocaleString('en-US'));
}

function boot(url='https://twentyx.artvision.today/',file='index.html',transform=html=>html){
 const html=transform(readFileSync(file,'utf8'));
 const errors=[];
 const console=new VirtualConsole();
 console.on('jsdomError',err=>errors.push(err.message));
 console.on('error',msg=>errors.push(msg));
 console.on('warn',(...args)=>errors.push('WARN: '+args.map(a=>String(a)).join(' :: ')));
 const seed=html.match(/<script id="seeded-artists" type="application\/json">([\s\S]*?)<\/script>/)?.[1];
 if(!seed)errors.push('MISSING SEED TAG');else try{const data=JSON.parse(seed);if(!Array.isArray(data))errors.push('SEED NOT ARRAY')}catch(e){errors.push('INVALID SEED JSON: '+e.message+' near '+seed.slice(0,120))}
 const dom=new JSDOM(html,{
  url,
  runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:console,
  beforeParse(win){
   win.matchMedia=()=>({matches:false,addListener(){},removeListener(){}});
   win.scrollTo=()=>{};
   win.URL.createObjectURL=()=> 'blob:https://twentyx.artvision.today/brochure';
   win.URL.revokeObjectURL=()=>{};
   if(win.HTMLElement)win.HTMLElement.prototype.scrollIntoView=()=>{};
   win.fetch=()=>Promise.reject(new Error('No network in offline smoke test'));
   if(win.HTMLDialogElement){
    win.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','')};
    win.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open')};
   }
  }
 });
 return {dom,win:dom.window,doc:dom.window.document,errors,close:()=>dom.window.close()};
}
test('inline script boots with live statistics and working search',async()=>{
 const t=boot();
 try{
  await new Promise(done=>setTimeout(done,40));
  assert.deepEqual(t.errors.filter(e=>!e.startsWith('WARN: Live refresh unavailable')),[],t.errors.join('\n'));
  assertGalleryTotals(t.doc);
  assert.deepEqual([...t.doc.querySelectorAll('.collection-card')].map(card=>card.dataset.artistHandle),Array.from(t.win.curationArtists('postphotography'),a=>a.handle.toLowerCase()));
  assert.match(t.doc.querySelector('#feature-artwork .joined-preview img, #feature-image:not([hidden])').src,/pbs\.twimg\.com\/media/);
  assert.ok(JSON.parse(t.doc.querySelector('#seeded-artists').textContent).some(a=>a.name===t.doc.querySelector('#feature-title').textContent),'featured work is from an actual artist');
  assert.equal(t.doc.querySelectorAll('.card-mosaic img').length,t.win.curationArtists('postphotography').length*20);
  const input=t.doc.querySelector('#search');
  input.value='Stunnifer';input.dispatchEvent(new t.win.Event('input',{bubbles:true}));
  assert.equal(t.doc.querySelectorAll('.collection-card').length,1,'search should filter the exhibit');
  assert.match(t.doc.querySelector('.collection-card').textContent,/Stunnifer/);
  t.doc.querySelector('.artist-name-link').click();
  assert.equal(t.doc.querySelector('#artist-view').hidden,false);
  assert.equal(t.doc.querySelectorAll('#artist-wall img').length,20);
 }finally{t.close()}
});
test('slideshow selection opens and shows an actual artwork',async()=>{
 const t=boot();
 try{
  await new Promise(done=>setTimeout(done,40));
  t.doc.querySelector('#choose-slideshow').click();
  assert.ok(t.doc.querySelector('#selection-modal').open,'selection dialog should open');
  assert.equal(t.doc.querySelectorAll('.checkartist').length,publishedArtists.length);
  t.doc.querySelector('#launch-selection').click();
  assert.ok(t.doc.querySelector('#cinema').classList.contains('active'));
  assert.match(t.doc.querySelector('#cinema-img').src,/pbs\.twimg\.com\/media/);
  assert.equal(t.doc.querySelector('#cinema-filmstrip'),null,'No thumbnail strip must obscure the artwork');
  assert.equal(t.doc.querySelectorAll('.cinema-viewport img#cinema-img').length,1);
  t.doc.querySelector('#cinema-next').click();
  assert.match(t.doc.querySelector('#cinema-progress').textContent,/02 \/ 20/);
 }finally{t.close()}
});

test('clean @stunnifer route opens solo exhibition and old post-ID URL remains supported',async()=>{
 const clean=boot('https://twentyx.artvision.today/@stunnifer/','@stunnifer/index.html');
 try{
  await new Promise(done=>setTimeout(done,45));
  assert.equal(clean.doc.querySelector('#artist-view').hidden,false);
  assert.equal(clean.doc.querySelector('#artist-title').textContent,'Stunnifer');
  assert.equal(clean.doc.querySelectorAll('#artist-wall img').length,20);
  clean.doc.querySelector('#back-to-all').click();
  assert.equal(clean.win.location.pathname,'/');
 }finally{clean.close()}
 const legacy=boot('https://twentyx.artvision.today/?artist=2121572867485626453');
 try{
  await new Promise(done=>setTimeout(done,45));
  assert.equal(legacy.doc.querySelector('#artist-title').textContent,'Stunnifer');
 }finally{legacy.close()}
});


function serveBrochures(win){
 const requested=[];
 win.fetch=async path=>{
  assert.match(path,/^\/welcome\/[a-z0-9_-]+\.svg$/i);
  requested.push(path);
  try{return {ok:true,text:async()=>readFileSync('.'+path,'utf8')}}
  catch{return {ok:false}}
 };
 return requested;
}
test('artist credits use display type; brochure downloads a dated SVG from local artwork',async()=>{
 const t=boot('https://twentyx.artvision.today/@stunnifer/','@stunnifer/index.html');
 try{
  await new Promise(done=>setTimeout(done,45));
  assert.equal(t.doc.querySelector('.artist-presenter'),null,'repetitive presenter label is removed');
  assert.match(t.doc.querySelector('#artist-handle').textContent,/@stunnifer on X/);
  const captures=[];
  serveBrochures(t.win);
  let sheet;
  const createObjectURL=t.win.URL.createObjectURL;
  t.win.URL.createObjectURL=blob=>{sheet=blob;return createObjectURL(blob)};
  t.win.HTMLAnchorElement.prototype.click=function(){captures.push({href:this.href,filename:this.download})};
  t.doc.querySelector('#download-qr').click();
  await new Promise(done=>setTimeout(done,30));
  assert.equal(captures.length,1);
  assert.match(captures[0].href,/^blob:https:\/\/twentyx\.artvision\.today\//);
  const svg=await new Promise((resolve,reject)=>{
   const reader=new t.win.FileReader();
   reader.onload=()=>resolve(reader.result);
   reader.onerror=reject;
   reader.readAsText(sheet);
  });
  assert.match(svg,/id="brochure-date"[^>]*>[^<]+ – [^<]+</);
  assert.match(captures[0].filename,/^TwentyX-stunnifer-exhibition\.(svg|png)$/i);
 }finally{t.close()}
});


test('single-word artist names cannot wrap and dynamic fit marks both headlines',async()=>{
 const t=boot();
 try{
  await new Promise(done=>setTimeout(done,55));
  assert.equal(t.doc.querySelector('#feature-title').textContent.length>0,true);
  const feature=t.doc.querySelector('#feature-title');
  feature.textContent='Pepavaggio';t.win.fitArtistHeadlines();
  assert.ok(feature.classList.contains('single-moniker'));
  t.doc.querySelector('#search').value='Stunnifer';
   t.doc.querySelector('#search').dispatchEvent(new t.win.Event('input',{bubbles:true}));
   t.doc.querySelector('.artist-name-link').click();
  assert.ok(t.doc.querySelector('#artist-title').classList.contains('single-moniker'));
  const styles=readFileSync('styles.css','utf8');
  assert.match(styles,/\.feature-artist-name\.single-moniker[^}]+white-space:nowrap/);
  assert.match(styles,/font-family:'Oxanium'/);
  const template=readFileSync('src/index.template.html','utf8');
  assert.match(template,/family=Oxanium/);
 }finally{t.close()}
});

test('fullscreen autoplay hides controls but restores them on interaction or pause',async()=>{
 const t=boot();
 try{
  await new Promise(done=>setTimeout(done,55));
  t.doc.querySelector('#choose-slideshow').click();
  t.doc.querySelector('#launch-selection').click();
  const cinema=t.doc.querySelector('#cinema');
  assert.equal(cinema.classList.contains('playing'),true,'autoplay should start');
  t.win.hideCinemaControls();
  assert.equal(cinema.classList.contains('controls-hidden'),true,'playing cinema should fade UI');
  cinema.dispatchEvent(new t.win.Event('pointermove',{bubbles:true}));
  assert.equal(cinema.classList.contains('controls-hidden'),false,'pointer movement reveals UI');
  t.win.hideCinemaControls();
  cinema.dispatchEvent(new t.win.Event('touchstart',{bubbles:true}));
  assert.equal(cinema.classList.contains('controls-hidden'),false,'touch reveals UI');
  t.doc.querySelector('#cinema-play').click();
  assert.equal(cinema.classList.contains('playing'),false,'pause ends auto-fade');
  t.win.hideCinemaControls();
  assert.equal(cinema.classList.contains('controls-hidden'),false,'paused mode must remain visible');
  t.doc.querySelector('#cinema-close').click();
  assert.equal(cinema.classList.contains('active'),false);
 }finally{t.close()}
});


test('newest-to-oldest arrivals and priority-first full feature rotation',async()=>{
 const t=boot();
 try{
  await new Promise(done=>setTimeout(done,60));
  const priorityHandles=['ciphervoss','skelevaggio','stunnifer','pepavaggio','giselxphoto','hplovebux','artxygenishim','exolorian','jjjjere','ctwlk','turonworld','allthebots','nikdraperivey','dorthejoc','maxximillian'];
  const seed=JSON.parse(t.doc.querySelector('#seeded-artists').textContent);
  const priority=seed.filter(a=>priorityHandles.includes(a.handle.toLowerCase())).sort((a,b)=>b.postId.localeCompare(a.postId)).map(a=>a.handle.toLowerCase());
  const cards=[...t.doc.querySelectorAll('.collection-card')].map(x=>x.querySelector('.card-handle').textContent.toLowerCase());
  const recentFirst=Array.from(t.win.curationArtists('postphotography'),a=>'@'+a.handle.toLowerCase()+' on x');
  assert.deepEqual(cards,recentFirst,'gallery blocks must show newest artist posts first');
  assert.ok(cards.length>0);
  const hour=Math.floor(Date.now()/3600000);
  const scheduled=Array.from({length:priority.length},(_,i)=>t.win.currentFeature((hour+i)*3600000).artist);
  const featuredLength=priority.length;
  assert.equal(new Set(scheduled.map(x=>x.postUrl)).size,featuredLength,'every eligible featured artist rotates');
  assert.ok(scheduled.some(a=>String(a.handle).toLowerCase()==='ciphervoss'));
  assert.equal(t.win.currentFeature((hour+featuredLength)*3600000).artist.postUrl,scheduled[0].postUrl,'featured cycle repeats after all eligible artists');
  const restart=t.win.currentFeature(0).lineup;
  assert.deepEqual(Array.from(restart.slice(0,priority.length),a=>String(a.handle).toLowerCase()),priority,'curatorial priorities lead each full featured cycle');
  assert.equal(t.doc.querySelectorAll('#feature-ticker-track .ticker-entry').length,2*Math.max(8,featuredLength));
  assert.match(t.doc.querySelector('#feature-next-change').textContent,/NEXT FEATURE IN/);
  t.doc.querySelector('#search').value='dorthejoc';
  t.doc.querySelector('#search').dispatchEvent(new t.win.Event('input',{bubbles:true}));
  assert.equal(t.doc.querySelectorAll('.collection-card').length,1,'explicit search excludes priorities');
 }finally{t.close()}
});

test('Themes switch all views and persisted selected theme routes to matching original-art brochure',async()=>{
 const t=boot('https://twentyx.artvision.today/@stunnifer/','@stunnifer/index.html');
 try{
  await new Promise(done=>setTimeout(done,55));
  const themes=[...t.doc.querySelectorAll('#theme-select option')].map(x=>x.value);
  assert.deepEqual(themes,['violet','auto','analog','heritage','nostalgia','glitch','alien']);
  const select=t.doc.querySelector('#theme-select');
  assert.equal(t.doc.querySelector('#theme-dock').dataset.open,'false');
  t.doc.querySelector('#theme-dock-tab').click();
  assert.equal(t.doc.querySelector('#theme-dock').dataset.open,'true');
  select.value='analog';
  select.dispatchEvent(new t.win.Event('change',{bubbles:true}));
  assert.equal(t.doc.body.dataset.theme,'analog');
  assert.equal(t.doc.querySelector('#theme-dock').dataset.open,'false','theme dock automatically retracts');
  assert.equal(t.win.localStorage.getItem('twentyx-theme-v2'),'analog');
  const downloaded=[];
  const requested=serveBrochures(t.win);
  t.win.HTMLAnchorElement.prototype.click=function(){downloaded.push({href:this.href,filename:this.download})};
  t.doc.querySelector('#download-qr').click();
  await new Promise(done=>setTimeout(done,35));
  assert.equal(downloaded.length,1);
  assert.match(requested[0],/--analog\.svg$/);
  select.value='heritage';
  select.dispatchEvent(new t.win.Event('change',{bubbles:true}));
  t.doc.querySelector('#download-qr').click();
  await new Promise(done=>setTimeout(done,35));
  assert.equal(downloaded.length,2);
  assert.match(requested[1],/--heritage\.svg$/);
  const css=readFileSync('styles.css','utf8');
  assert.match(css,/#7400B8/);
  assert.match(css,/#FFCAD4/);
  assert.equal(css.includes('--theme-image:url('),false,'no displayed colorway image');
 }finally{t.close()}
});

test('time phases include the exclusive 4:20 to 4:43 PM green window',async()=>{
 const t=boot();
 try{
  await new Promise(done=>setTimeout(done,50));
  const NativeDate=t.win.Date;
  const mock=(minute)=>{t.win.Date=class extends NativeDate{constructor(...args){super(...(args.length?args:[2026,10,17,16,minute,0]))}};t.win.setDayPhase()};
  mock(19);assert.notEqual(t.doc.body.dataset.phase,'green');
  mock(20);assert.equal(t.doc.body.dataset.phase,'green');
  mock(43);assert.equal(t.doc.body.dataset.phase,'green');
  mock(44);assert.notEqual(t.doc.body.dataset.phase,'green');
  t.win.Date=NativeDate;
 }finally{t.close()}
});

test('X community and follow actions open centered site dialogs, not navigate away',async()=>{
 const t=boot('https://twentyx.artvision.today/@stunnifer/','@stunnifer/index.html');
 try{
  await new Promise(done=>setTimeout(done,50));
  const before=t.win.location.href;
  t.doc.querySelector('#enter-artvision').click();
  assert.ok(t.doc.querySelector('#x-action-modal').open);
  assert.match(t.doc.querySelector('#x-action-title').textContent,/ArtVision community/);
  t.doc.querySelector('#x-action-done').click();
  assert.equal(t.doc.querySelector('#x-action-modal').open,false);
  t.doc.querySelector('#follow-link').click();
  assert.equal(t.doc.querySelector('#x-action-modal').open,true);
  assert.match(t.doc.querySelector('#x-action-title').textContent,/@stunnifer/);
  let opened='';
  t.win.open=(url)=>{opened=url;return {closed:false}};
  t.doc.querySelector('#x-action-continue').click();
  assert.match(opened,/intent\/follow/);
  assert.equal(t.win.location.href,before,'original exhibition stays in current page');
 }finally{t.close()}
});


test('Skelevaggio enters as top priority with 20 authentic images and a dedicated permalink',async()=>{
 const t=boot('https://twentyx.artvision.today/@skelevaggio/','@skelevaggio/index.html');
 try{
  await new Promise(done=>setTimeout(done,45));
  assert.equal(t.doc.querySelector('#artist-title').textContent,'Skelevaggio');
  assert.equal(t.doc.querySelectorAll('#artist-wall img').length,20);
  assert.equal(t.doc.querySelector('#original-link').href,'https://x.com/skelevaggio/status/2122828926619992070');
  const seed=JSON.parse(t.doc.querySelector('#seeded-artists').textContent);
  const skelevaggio=seed.find(x=>x.handle==='skelevaggio');
  assert.equal(skelevaggio.media.length,20);
  assert.equal(new Set(skelevaggio.media).size,20);
  assert.match(skelevaggio.media[0],/HXXKTlKbAAASVo4/);
 }finally{t.close()}
});

test('site offers readable retractable vertical theme dock and slide-out curated guide',async()=>{
 const t=boot();
 try{
  await new Promise(done=>setTimeout(done,45));
  assert.equal(t.doc.querySelector('#theme-dock').dataset.open,'false');
  assert.equal(t.doc.querySelectorAll('.theme-toggle select').length,1,'only one compact theme selector');
  const button=t.doc.querySelector('#theme-dock-tab');
  button.click();
  assert.equal(button.getAttribute('aria-expanded'),'true');
  t.doc.querySelector('#theme-dock-close').click();
  assert.equal(button.getAttribute('aria-expanded'),'false');
  t.doc.querySelector('#header-guide').click();
  const guide=t.doc.querySelector('#guide-drawer');
  assert.ok(guide.open,'curation drawer opens');
  for(const tab of ['faq','terms','ideas']){
   guide.querySelector('[data-guide-tab="'+tab+'"]').click();
   assert.equal(guide.querySelector('[data-guide-panel="'+tab+'"]').hidden,false);
  }
  t.doc.querySelector('#guide-close').click();
  assert.equal(guide.open,false);
  const css=readFileSync('styles.css','utf8');
  assert.ok(css.includes('.theme-dock[data-open="true"]'));
  assert.ok(css.includes('.guide-drawer[open]'));
  assert.equal(css.includes('font-size:clamp(19px'),true,'readable mobile body type');
 }finally{t.close()}
});

test('ArtVision invite contains complete 20-image hashtag instructions and curation actions',async()=>{
 const t=boot();
 try{
  await new Promise(done=>setTimeout(done,45));
  t.doc.querySelector('#enter-artvision').click();
  const modal=t.doc.querySelector('#x-action-modal');
  assert.equal(modal.open,true);
  assert.match(t.doc.querySelector('#x-action-copy').textContent,/exactly 20 images and #TwentyX in the ArtVision community/);
  t.doc.querySelector('#x-action-guide').click();
  assert.equal(modal.open,false);
  assert.equal(t.doc.querySelector('#guide-drawer').open,true);
  t.doc.querySelector('#guide-community').click();
  assert.equal(modal.open,true);
 }finally{t.close()}
});

test('negative space derives from the current artwork in all three presentation modes',async()=>{
 const t=boot();
 try{
  await new Promise(done=>setTimeout(done,45));
  const lineup=t.win.currentFeature(0).lineup;
  t.win.Date.now=()=>lineup.findIndex(a=>a.handle.toLowerCase()!=='ciphervoss')*3600000;
  t.win.featureWork();
  const heroSrc=t.doc.querySelector('#feature-image').src;
  assert.ok(t.doc.querySelector('#feature-chamber').style.getPropertyValue('--artwork-source').includes(heroSrc));
  t.doc.querySelector('.artist-name-link').click();
  t.doc.querySelector('#spatial-mode').click();
  const stage=t.doc.querySelector('#stage-main');
  assert.ok(t.doc.querySelector('#spatial-current').style.getPropertyValue('--artwork-source').includes(stage.src));
  t.doc.querySelector('#play-artist').click();
  const theater=t.doc.querySelector('#cinema-img');
  assert.ok(t.doc.querySelector('.cinema-viewport').style.getPropertyValue('--artwork-source').includes(theater.src));
  const css=readFileSync('styles.css','utf8');
  assert.ok(css.includes('.feature-chamber::before'));
  assert.ok(css.includes('.perspective-scene button::before'));
  assert.ok(css.includes('.cinema-viewport::before'));
  assert.match(css,/object-fit:contain/);
 }finally{t.close()}
});

test('ArtVision branding is not duplicated, ticker is above hero, and mailing list has explicit choices',async()=>{
 const t=boot();
 try{
  await new Promise(done=>setTimeout(done,40));
  const logo=t.doc.querySelector('#home-link');
  assert.match(logo.textContent,/TwentyX/);
  assert.match(logo.textContent,/Presented by ArtVision/);
  assert.equal(t.doc.querySelectorAll('#phase-label').length,0);
  assert.ok(t.doc.querySelector('.top-feature-schedule').compareDocumentPosition(t.doc.querySelector('.hero')) & t.win.Node.DOCUMENT_POSITION_FOLLOWING);
  const form=t.doc.querySelector('#opportunity-signup');
  assert.ok(form);
  assert.deepEqual([...form.querySelectorAll('input[name="cadence"]')].map(x=>x.value),['weekday','weekly','weekend']);
  assert.equal(form.querySelector('#subscribe-consent').required,true);
 }finally{t.close()}
});

test('gallery cards show 20 uncropped images with matching blurred backgrounds and concise metadata',async()=>{
 const t=boot();
 try{
  await new Promise(done=>setTimeout(done,40));
  const cards=[...t.doc.querySelectorAll('.collection-card')];
  assert.ok(cards.length>0);
  for(const card of cards){
   const artworks=card.querySelectorAll('.card-mosaic .artwork-thumb');
   const joined=card.querySelector('.card-mosaic .joined-work');
   assert.equal(joined ? joined.querySelectorAll('img').length : artworks.length,20);
   assert.ok([...artworks].every(tile=>tile.style.getPropertyValue('--artwork-source').includes(tile.querySelector('img').src)),'each backdrop matches its own artwork');
   assert.match(card.querySelector('.card-handle').textContent,/@.* on X/);
   assert.match(card.querySelector('.card-date').textContent,/\d{2} \d{2} \d{4} curation/);
   assert.equal(card.querySelector('.card-explore'),null,'Explore overlay belongs only to the featured exhibitions');
   assert.ok(card.querySelector('.artist-name-link'));
   assert.ok(card.querySelector('.card-footer a[data-follow]'));
  }
  const css=readFileSync('styles.css','utf8');
  assert.match(css,/\.card-mosaic \.artwork-thumb img/);
  assert.match(css,/object-fit:contain/);
  assert.match(css,/column-count:4;column-gap:2px/);
  assert.ok(css.includes('height:auto!important'),'tile height must be intrinsic');
  assert.match(css,/background:var\(--artwork-source\) center \/ cover no-repeat!important/);
 }finally{t.close()}
});


test('curated opening row order and original artworks lead the featured gallery',async()=>{
 const t=boot();
 try{
  await new Promise(done=>setTimeout(done,65));
  const home=t.doc.querySelector('#home-view');
  const feature=home.querySelector('.feature-section');
  const selected=t.doc.querySelector('#featured-six');
  const header=t.doc.querySelector('.topbar');
  const ticker=t.doc.querySelector('.top-feature-schedule');
  const hero=home.querySelector('.hero');
  const gallery=home.querySelector('#home-gallery');
  const order=[t.doc.querySelector('#arrival-image'),selected,t.doc.querySelector('.arrival-curations'),header,ticker,feature,hero,gallery];
  assert.ok(order.every(Boolean),'all required elements must be present');
  for(let i=1;i<order.length;i++){
   assert.ok(order[i-1].compareDocumentPosition(order[i]) & t.win.Node.DOCUMENT_POSITION_FOLLOWING,'fourteen featured artworks first, then wordmark, ticker, XXL and gallery');
  }
  const featured=[...t.doc.querySelectorAll('.featured-six-card')];
  const opening=['turonworld','giselxphoto','ctwlk','pepavaggio','stunnifer','jjjjere'];
  const available=new Set(publishedArtists.map(a=>a.handle.toLowerCase()));
  assert.deepEqual([...t.doc.querySelectorAll('#featured-six-gallery .featured-six-card')].map(card=>card.dataset.artistHandle),opening.filter(handle=>available.has(handle)));
  assert.ok(t.doc.querySelector('#featured-continuation [data-artist-handle="ciphervoss"]'));
  assert.ok(t.doc.querySelector('#featured-continuation [data-artist-handle="skelevaggio"]'));
  for(const card of featured){
   const record=publishedArtists.find(a=>a.handle.toLowerCase()===card.dataset.artistHandle);
   assert.ok(record.media.includes(card.querySelector('img:not([hidden])').src));
   if(record.handle.toLowerCase()==='ciphervoss'){
    assert.deepEqual([...card.querySelectorAll('.joined-preview img')].map(img=>img.src),record.media);
    assert.equal(card.querySelector('.featured-six-art>img').hidden,true);
    assert.equal(card.querySelector('.joined-artwork-backdrop').children.length,20);
   }else assert.ok(card.querySelector('.featured-six-art').style.getPropertyValue('--artwork-source'));
   assert.match(card.querySelector('.featured-six-cta').textContent,/Explore the 20/);
  }
  assert.equal(t.doc.querySelectorAll('.arrival-curations a').length,Math.min(6,publishedArtists.length));
  const ctwlk=featured.find(card=>card.querySelector('.featured-six-name').textContent.includes('CTWLK XR'));
  ctwlk.click();
  assert.equal(t.doc.querySelector('#artist-title').textContent,'CTWLK XR Models');
  assert.equal(t.win.location.pathname,'/@ctwlk/');
  assert.equal(t.doc.querySelectorAll('#artist-wall img').length,20);
  t.win.history.pushState(null,'','/');
  t.win.renderRoute();
  assert.match(readFileSync('styles.css','utf8'),/object-fit:contain!important/);
  const css=readFileSync('styles.css','utf8');
  assert.ok(css.includes('.featured-six-card>.featured-six-cta'),'featured CTA has an absolute artwork overlay');
  assert.ok(css.includes('height:clamp(580px,62vw,900px)!important'),'XXL artwork frame uses its full edge-to-edge viewport area');
  featured[0].click();
  assert.equal(t.doc.querySelector('#artist-title').textContent,publishedArtists.find(a=>a.handle.toLowerCase()===featured[0].dataset.artistHandle).name);
 }finally{t.close()}
});

test('theme fonts restored and permanent TwentyX logo font fixed; ticker flush edge-to-edge',async()=>{
 const t=boot();
 try{
  await new Promise(done=>setTimeout(done,50));
  const css=readFileSync('styles.css','utf8');
  assert.ok(css.includes("font-family:'Analog Pixel Calculon'"));
  assert.ok(css.includes("font-family:'Heritage Stellari'"));
  assert.ok(css.includes("font-family:'Analog Multivac'"));
  assert.ok(css.includes("font-family:'Heritage SAIBA'"));
  assert.ok(css.includes(".brand-wordmark"));
  assert.ok(css.includes("font-family:'Dune Rise','Oxanium',sans-serif!important"));
  assert.equal(css.includes('CONSOLIDATED EDITORIAL TYPOGRAPHY'),false,'theme-level font flattening must stay removed');
  assert.ok(css.includes('border-radius:0!important'),'ticker is edge to edge');
  assert.equal(t.doc.querySelector('.top-feature-schedule .feature-ticker-track')!==null,true);
 }finally{t.close()}
});


test('artwork-derived color palettes and original plus two new theme identities',async()=>{
 const t=boot();
 try{
  await new Promise(done=>setTimeout(done,55));
  const css=readFileSync('styles.css','utf8');
  assert.ok(css.includes('body[data-art-color="ready"]'),'artwork atmosphere is styled');
  assert.ok(css.includes('body[data-theme="violet"] .brand-wordmark'),'ArtVision identity');
  assert.ok(css.includes("font-family:'Computerist'"),'Computerist wordmark');
  assert.ok(css.includes("font-family:'Golden Girdle'"),'metadata Golden Girdle');
  assert.ok(css.includes("font-family:'Analog Pixel Calculon'"),'Nostalgia ticker');
  assert.ok(css.includes("font-family:'Analog Multivac'"),'Glitch heading');
  assert.equal(typeof t.win.extractArtworkColors,'function','original image palette engine exists');
  const sample=new Uint8ClampedArray(4*10*10);
  for(let i=0;i<sample.length;i+=4){
   sample[i]=211;sample[i+1]=177;sample[i+2]=28;sample[i+3]=255;
  }
  const color=t.win.extractArtworkColors(sample,10,10);
  assert.match(color.edge,/rgb\(211 177 28\)/);
  t.doc.querySelector('#theme-select').value='glitch';
  t.doc.querySelector('#theme-select').dispatchEvent(new t.win.Event('change',{bubbles:true}));
  assert.equal(t.doc.body.dataset.theme,'glitch');
 }finally{t.close()}
});

test('no redundant XXL or ticker labels; gallery route hides opportunities and feature six',async()=>{
 const t=boot('https://twentyx.artvision.today/@stunnifer/','@stunnifer/index.html');
 try{
  await new Promise(done=>setTimeout(done,55));
  assert.equal(t.doc.body.dataset.view,'artist');
  assert.equal(t.doc.querySelector('#opportunities').open,false);
  assert.equal(t.doc.querySelector('#header-subscribe').hidden,false);
  assert.equal(t.doc.querySelector('#featured-six').hidden,true);
  assert.equal(t.doc.querySelector('.artist-presenter'),null);
  assert.equal(t.doc.querySelector('.feature-program-head .overline'),null);
  assert.equal(t.doc.querySelector('.feature-label-row .overline'),null);
  assert.match(t.doc.querySelector('.artist-interaction-cue').textContent,/Tap or click/);
 }finally{t.close()}
});

test('landscape-first ordering, newsletter drawer and cross-artist cinema navigation',async()=>{
 const t=boot();try{
  await new Promise(done=>setTimeout(done,55));
  const arrival=t.doc.getElementById('arrival-image');
  assert.ok(arrival,'artwork-first arrival exists');
  assert.ok(arrival.compareDocumentPosition(t.doc.querySelector('.topbar')) & t.win.Node.DOCUMENT_POSITION_FOLLOWING,'landscape precedes any menus');
  t.doc.getElementById('header-subscribe').click();
  assert.equal(t.doc.getElementById('opportunities').open,true);
  t.doc.getElementById('opportunities-close').click();
  assert.equal(t.doc.getElementById('opportunities').open,false);
  t.doc.getElementById('feature-artwork').click();
  const before=t.doc.getElementById('cinema-artist').textContent;
  t.doc.getElementById('cinema-next-artist').click();
  assert.notEqual(t.doc.getElementById('cinema-artist').textContent,before);
  assert.match(t.doc.getElementById('cinema-progress').textContent,/^(\d{2} \/ 20|One work · 20 slices)$/);
  assert.ok(t.doc.getElementById('cinema-download'));
 }finally{t.close()}
});

test('spatial carousel restores exclusive visibility and artwork navigation',async()=>{
 const t=boot();
 try{
  await new Promise(done=>setTimeout(done,50));
  t.doc.querySelector('.artist-name-link').click();
  const wall=t.doc.getElementById('artist-wall');
  const stage=t.doc.getElementById('spatial-stage');
  assert.equal(wall.hidden,false,'artist room starts on its exhibition wall');
  assert.equal(stage.hidden,true);
  t.doc.getElementById('spatial-mode').click();
  assert.equal(wall.hidden,true,'masonry wall must be fully hidden when spatial is active');
  assert.equal(wall.getAttribute('aria-hidden'),'true');
  assert.equal(stage.hidden,false,'spatial stage becomes visible');
  assert.equal(stage.getAttribute('aria-hidden'),'false');
  const original=t.doc.getElementById('stage-main').src;
  assert.match(original,/pbs\.twimg\.com\/media/);
  t.doc.getElementById('spatial-next').click();
  const next=t.doc.getElementById('stage-main').src;
  assert.notEqual(next,original,'next side artwork advances original work');
  assert.match(t.doc.getElementById('stage-counter').textContent,/02 \/ 20/);
  t.doc.getElementById('spatial-prev').click();
  assert.equal(t.doc.getElementById('stage-main').src,original,'previous artwork restores selected piece');
  t.doc.getElementById('spatial-current').click();
  assert.equal(t.doc.getElementById('cinema').classList.contains('active'),true,'center artwork opens cinema');
  assert.equal(t.doc.getElementById('cinema-img').src,original);
  const cinema=t.doc.getElementById('cinema');
  const sections=Array.from(cinema.children).filter(node=>!node.classList.contains('cinema-background'));
  assert.deepEqual(sections.map(node=>node.className),['cinema-top','cinema-viewport','cinema-bottom']);
  t.doc.getElementById('cinema-close').click();
  t.doc.getElementById('wall-mode').click();
  assert.equal(wall.hidden,false);
  assert.equal(stage.hidden,true);
  const css=readFileSync('styles.css','utf8');
  assert.match(css,/#artist-wall\[hidden\]/,'specific hidden rule defeats column masonry');
  assert.match(css,/animation:cinema-reveal/,'cinema animates each artwork change');
 }finally{t.close()}
});

test('artist title and actions are on one side of uncropped artwork',async()=>{
 const t=boot('https://twentyx.artvision.today/@stunnifer/','@stunnifer/index.html');
 try{
  await new Promise(done=>setTimeout(done,50));
  const room=t.doc.getElementById('artist-view');
  const rail=room.querySelector('.artist-room-rail');
  const art=room.querySelector('.artist-room-display');
  assert.ok(rail&&art);
  assert.ok(rail.contains(t.doc.getElementById('artist-title')));
  assert.ok(rail.contains(t.doc.getElementById('download-qr')));
  assert.ok(rail.contains(t.doc.getElementById('previous-artist')));
  assert.ok(art.contains(t.doc.getElementById('artist-wall')));
  assert.ok(art.contains(t.doc.getElementById('spatial-stage')));
  assert.equal(art.querySelectorAll('.artist-wall img').length,20);
 }finally{t.close()}
});

test('new CTWLK curation is 20 genuine unique artworks and listed in gallery',async()=>{
 const seed=JSON.parse(readFileSync('artists.json','utf8'));
 const ctwlk=seed.find(a=>a.handle.toLowerCase()==='ctwlk');
 assert.ok(ctwlk,'CTWLK is in the permanent gallery data');
 assert.equal(ctwlk.postUrl,'https://x.com/ctwlk/status/2123831155942453451');
 assert.equal(ctwlk.media.length,20);
 assert.equal(new Set(ctwlk.media).size,20);
 assert.ok(ctwlk.media.every(url=>url.startsWith('https://pbs.twimg.com/media/')));
 const t=boot();
 try{
  await new Promise(done=>setTimeout(done,55));
  assertGalleryTotals(t.doc);
  assert.equal(t.doc.querySelectorAll('.card-mosaic img').length,t.win.curationArtists('postphotography').length*20);
  assert.ok([...t.doc.querySelectorAll('.collection-card')].some(x=>x.dataset.artistHandle==='ctwlk'));
 }finally{t.close()}
});

test('Post Photography opens by default and empty viewing rooms stay hidden',async()=>{
 const t=boot();try{
  await new Promise(done=>setTimeout(done,70));
  const buttons=[...t.doc.querySelectorAll('#curation-tabs [data-curation]')];
  assert.deepEqual(buttons.map(x=>x.dataset.curation),[...roomIds,'other','all']);
  const uncategorized=uncategorizedArtists(t.win);
  const visibleRooms=[...roomIds.filter(id=>id==='sculpture'||t.win.curationArtists(id).length),...(uncategorized.length?['other']:[]),'all'];
  assert.deepEqual(buttons.filter(x=>!x.hidden).map(x=>x.dataset.curation),visibleRooms);
  assert.equal(t.doc.querySelector('[data-curation="postphotography"]').getAttribute('aria-selected'),'true');
  const handles=()=>[...t.doc.querySelectorAll('.collection-card')].map(c=>c.dataset.artistHandle);
  assert.ok(handles().includes('turonworld'));
  assert.ok(handles().includes('ciphervoss'));
  t.doc.querySelector('[data-curation="photography"]').click();
  assert.deepEqual(handles(),['giselxphoto']);
  assert.equal(t.doc.querySelectorAll('.photography-solo img').length,20);
  const other=t.doc.querySelector('[data-curation="other"]');
  assert.equal(other.hidden,uncategorized.length===0);
  assert.equal(Number(other.querySelector('.curation-tab-count').textContent),uncategorized.length);
  if(uncategorized.length){
   other.click();
   assert.deepEqual(handles(),uncategorized.map(a=>a.handle.toLowerCase()));
  }
  t.doc.querySelector('[data-curation="all"]').click();
  assert.deepEqual(handles(),newestFirst(publishedArtists).map(a=>a.handle.toLowerCase()));
  assert.equal(t.doc.querySelectorAll('.card-mosaic img').length,publishedArtists.length*20);
  t.doc.querySelector('[data-curation="postphotography"]').click();
  const search=t.doc.querySelector('#search');search.value='dorthejoc';search.dispatchEvent(new t.win.Event('input',{bubbles:true}));
  assert.deepEqual(handles(),['dorthejoc'],'artist search traverses every visual genre');
 }finally{t.close()}
});

test('Futurist Motor Club appears in the featured lineup and arrival links open individual curations',async()=>{
 const data=JSON.parse(readFileSync('artists.json','utf8'));
 const artist=data.find(a=>a.handle==='allthebots');
 assert.ok(artist);
 assert.equal(artist.postUrl,'https://x.com/allthebots/status/2124591130381836713');
 assert.equal(artist.media.length,20);
 assert.equal(new Set(artist.media).size,20);
 assert.ok(artist.media.every(u=>u.startsWith('https://pbs.twimg.com/media/')));
 const t=boot();try{
  await new Promise(done=>setTimeout(done,65));
  const featured=[...t.doc.querySelectorAll('.featured-six-card')];
  assert.ok(featured.some(card=>card.querySelector('.featured-six-name').textContent.includes('Futurist Motor Club')));
  const arrivals=[...t.doc.querySelectorAll('#arrival-links a')];
  assert.deepEqual(arrivals.map(a=>a.getAttribute('href')),
   newestFirst(data).slice(0,6).map(a=>'/@'+a.handle.toLowerCase()+'/?artist='+a.postId));
  assert.ok(t.win.currentFeature(0).lineup.some(a=>a.postId===artist.postId));
  const css=readFileSync('styles.css','utf8');
  assert.ok(css.includes('.curation-tab[aria-selected="true"]'));
 }finally{t.close()}
});

test('masonry preserves newest-first source order and horizontal numbering',async()=>{
 const t=boot();
 try{
  await new Promise(done=>setTimeout(done,70));
  const cards=[...t.doc.querySelectorAll('#home-gallery>.collection-card')];
  const seed=JSON.parse(t.doc.querySelector('#seeded-artists').textContent);
  const expected=seed.filter(a=>['allthebots','turonworld','ctwlk','skelevaggio','giselxphoto','pepavaggio','stunnifer','exolorian','jjjjere','ciphervoss'].includes(a.handle.toLowerCase()))
   .sort((a,b)=>b.postId.localeCompare(a.postId)).map(a=>a.handle.toLowerCase());
  assert.deepEqual(cards.map(c=>c.dataset.artistHandle),expected,'DOM order follows newest first across gallery rows');
  assert.ok(cards.some(c=>c.dataset.artistHandle==='ciphervoss'));
  cards.forEach((card,i)=>assert.equal(card.querySelector('.collection-sequence').textContent,String(i+1).padStart(2,'0')+' / '+String(cards.length).padStart(2,'0')));
  const ciphervoss=cards.find(c=>c.dataset.artistHandle==='ciphervoss');
  assert.equal(ciphervoss.querySelectorAll('.card-mosaic img').length,20,'Cipher retains intact twenty-work block');
  assert.equal(t.doc.querySelector('[data-curation="postphotography"] .curation-tab-count').textContent,String(cards.length));
  const featured=[...t.doc.querySelectorAll('.featured-six-card')];
  assert.deepEqual(featured.slice(0,3).map(x=>x.querySelector('.featured-six-number').textContent),['01','02','03'].map(n=>n+' / '+String(featured.length).padStart(2,'0')));
  t.doc.querySelector('[data-curation="all"]').click();
  const allCards=[...t.doc.querySelectorAll('#home-gallery>.collection-card')];
  assert.equal(allCards.length,publishedArtists.length);
  assert.equal(allCards[0].querySelector('.collection-sequence').textContent,'01 / '+String(publishedArtists.length).padStart(2,'0'));
  const css=readFileSync('styles.css','utf8');
  assert.match(css,/#home-gallery\.home-gallery\s*\{\s*display:block!important;\s*columns:2!important;/);
  assert.match(css,/break-inside:avoid!important/);
  assert.match(css,/writing-mode:horizontal-tb!important/,'ordinal labels must be horizontal');
 }finally{t.close()}
});

test('Cipher Voss keeps all 20 slices assembled during the hourly feature',()=>{
 const t=boot();
 try{
  const work=publishedArtists.find(a=>a.handle.toLowerCase()==='ciphervoss');
  const lineup=t.win.currentFeature(0).lineup;
  const hour=lineup.findIndex(a=>a.postId===work.postId);
  assert.ok(hour>=0);
  t.win.Date.now=()=>hour*3600000;
  t.win.featureWork();
  assert.deepEqual([...t.doc.querySelectorAll('#feature-artwork .joined-preview img')].map(img=>img.src),work.media);
  assert.equal(t.doc.querySelector('#feature-image').hidden,true);
  assert.equal(t.doc.querySelector('#feature-rotate').hidden,true);
  t.win.Date.now=()=>(hour+1)*3600000;
  t.win.featureWork();
  assert.equal(t.doc.querySelector('#feature-artwork .joined-preview'),null);
  assert.equal(t.doc.querySelector('#feature-image').hidden,false);
 }finally{t.close()}
});

test('Other Visions remains available for newly admitted unclassified art',async()=>{
 const t=boot();try{
  await new Promise(done=>setTimeout(done,60));
  const all=JSON.parse(t.doc.querySelector('#seeded-artists').textContent);
  const uncategorized=uncategorizedArtists(t.win);
  const futureUnclassified={name:'Future Curation',handle:'futureart',postId:'2125000000000000000',postUrl:'https://x.com/futureart/status/2125000000000000000',date:'2026-12-01',media:Array.from({length:20},(_,i)=>'https://pbs.twimg.com/media/test'+i+'.jpg')};
  assert.ok(t.win.curationArtists('other',[...all,futureUnclassified]).some(a=>a.postId===futureUnclassified.postId));
  assert.equal(t.doc.querySelector('[data-curation="other"]').hidden,uncategorized.length===0);
 }finally{t.close()}
});

test('Abstract feature and room spotlights use the admitted original artwork',async()=>{
 const t=boot();
 try{
  await new Promise(done=>setTimeout(done,60));
  const abstract=t.doc.querySelector('#home-abstract-feature .featured-abstract');
  assert.ok(abstract);
  const hourly=t.doc.querySelector('.feature-section');
  assert.ok(hourly.compareDocumentPosition(abstract)&t.win.Node.DOCUMENT_POSITION_FOLLOWING);
  const previews=section=>Array.from(section.querySelectorAll('.artwork-carousel-slide img'),img=>img.src);
  const expected=publishedArtists.filter(a=>['maxximillian','dorthejoc'].includes(a.handle.toLowerCase())).flatMap(a=>a.media);
  assert.equal(expected.length,40);
  assert.deepEqual(previews(abstract).sort(),expected.sort());

  const select=id=>t.doc.querySelector('#curation-tabs [data-curation="'+id+'"]').click();
  assert.equal(t.doc.querySelector('#curation-tabs [data-curation="alien"]'),null);
  t.win.setTheme('alien');
  assert.equal(t.doc.body.dataset.theme,'alien');
  t.win.setTheme('violet');
  assert.equal(t.doc.querySelector('.featured-brand .arrival-overline').textContent,'ARTVISION PRESENTS');
  assert.equal(t.doc.querySelector('.arrival-caption .arrival-overline'),null);
  assert.equal(t.doc.querySelectorAll('.artist-credits-list a').length,publishedArtists.length);
  assert.doesNotMatch(t.doc.querySelector('.artist-credits-list').textContent,/[\p{Extended_Pictographic}\p{Regional_Indicator}]/u);
  const spotlight=t.doc.querySelector('#category-spotlight');
  select('abstract');
  assert.deepEqual(previews(spotlight).sort(),expected);
  assert.notEqual(t.win.eval('dailyPreviewIndex(artists[0],20000)'),t.win.eval('dailyPreviewIndex(artists[0],20001)'));
 }finally{t.close()}
});

test('the canonical artist page lists both curations and each opens its own exhibition',()=>{
 const first=publishedArtists.find(a=>a.handle.toLowerCase()==='stunnifer');
 const secondId=String(BigInt(first.postId)+1n);
 const second={...first,postId:secondId,postUrl:'https://x.com/stunnifer/status/'+secondId,date:'2026-11-15'};
 const t=boot('https://twentyx.artvision.today/@stunnifer/','index.html',html=>
  html.replace(/(<script id="seeded-artists" type="application\/json">)\[/,(_,tag)=>tag+'['+JSON.stringify(second)+','));
 try{
  assert.equal(t.doc.querySelector('#artist-archive').hidden,false);
  const entries=t.doc.querySelectorAll('.artist-archive-entry a.archive-preview');
  assert.equal(entries.length,2);
  assert.match(entries[0].href,new RegExp(secondId+'$'));
  t.win.history.pushState(null,'',entries[1].href);
  t.win.dispatchEvent(new t.win.PopStateEvent('popstate'));
  assert.equal(t.doc.querySelector('#artist-archive').hidden,true);
  assert.equal(t.doc.querySelector('#artist-wall').children.length,20);
  assert.equal(t.doc.querySelector('#original-link').href,first.postUrl);
 }finally{t.close()}
});

test('Hello, Artist contains exhibition instructions and public-facing submission copy',()=>{
 const t=boot();
 try{
  assert.equal(t.doc.querySelector('#home-view .cta-instructions'),null);
  t.doc.querySelector('#curation-eye-tab').click();
  const dialog=t.doc.querySelector('#curation-intake');
  assert.ok(dialog.open);
  assert.match(dialog.textContent,/#TwentyX in the post/);
  assert.match(dialog.textContent,/Present your curation/);
  assert.doesNotMatch(dialog.textContent,/GitHub|caption/i);
 }finally{t.close()}
});
