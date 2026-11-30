#!/usr/bin/env node
/**
 * Build the self-contained, fully artwork-seeded GitHub Pages landing page.
 * No API keys, network requests, build service, or database required.
 *
 * Produces a single index.html with:
 *  - embedded CSS and JS (no relative asset requests to break in previews)
 *  - embedded canonical collection archive (network-independent first paint)
 *  - server-rendered 20-work artist mosaics for even JS-disabled browsers
 *
 * New validated artist records are always rendered on the next publication.
 */
import fs from 'node:fs';
import {brochureHeader,brochureFooter,refreshBrochurePng} from './brochure-header.mjs';
import {hasAdmissionEvidence} from './admissions.mjs';
import QRCode from 'qrcode';
import {computerist} from './brochure-fonts.mjs';
import {brochureBackdrop,curationPalette,defaultPalette,readMosaic} from './brochure-palette.mjs';
import {ANIME_POSTS, ROOM_HANDLES, roomsFromPost} from './curation-rooms.mjs';

const load=file=>fs.readFileSync(file,'utf8');
const html=load('src/index.template.html');
const css=load('styles.css')+'\n@font-face{font-family:"Computerist";src:url("data:font/ttf;base64,'+
 computerist.toString('base64')+'") format("truetype");font-display:swap}\n';
const arrivalSpotlightPost='2124689739081023575';
const joinedWorkPost='2121401555081716009';
const javascript='const JOINED_WORK_POST='+JSON.stringify(joinedWorkPost)+';\n'+'const ARRIVAL_SPOTLIGHT_POST='+JSON.stringify(arrivalSpotlightPost)+';\n'+'const ROOM_HANDLES='+JSON.stringify(ROOM_HANDLES)+';\n'+'const ANIME_POSTS=new Set('+JSON.stringify(ANIME_POSTS)+');\n'+roomsFromPost.toString()+';\n'+load('app.js');
const artists=JSON.parse(load('data/collections.json'));
const esc=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const idOf=artist=>String(artist.postUrl||'').match(/\/status\/(\d+)\/?$/)?.[1];
const handle=artist=>new URL(artist.postUrl).pathname.split('/')[1];
const validMedia=url=>{try{const u=new URL(url);return u.protocol==='https:'&&u.hostname==='pbs.twimg.com'&&u.pathname.startsWith('/media/')}catch{return false}};
if(!Array.isArray(artists)||!artists.length)throw Error('No artists: refusing blank exhibition build');
const ids=new Set();
for(const a of artists){
 const id=idOf(a),h=handle(a);
 if(!hasAdmissionEvidence(a))throw Error('Missing #TwentyX evidence for post '+id);
 if(!id||!h||ids.has(id))throw Error('Duplicate or invalid artist source: '+a.name);
 if(!Array.isArray(a.media)||a.media.length!==20||new Set(a.media).size!==20)throw Error('Not twenty works: '+a.name);
 if(a.media.some(u=>!validMedia(u)))throw Error('Unsafe media source for '+a.name);
 ids.add(id);
}
// Gallery arrivals are chronological, independent of feature priority.
const ordered=[...artists].sort((a,b)=>idOf(b).localeCompare(idOf(a)));
const creditedArtists=[...new Map(ordered.map(a=>[handle(a).toLowerCase(),a])).values()]
 .sort((a,b)=>a.name.localeCompare(b.name,'en',{sensitivity:'base'}));
const creditName=name=>name.replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200D\uFE0F\u20E3]/gu,'').trim().replace(/\s+/g,' ');
const credits=creditedArtists.map(a=>'<li><a href="/@'+esc(handle(a).toLowerCase())+'/">'+esc(creditName(a.name)||'@'+handle(a))+'</a></li>').join('');
const formatCuration=date=>{
 const start=new Date(date+'T00:00:00Z');
 const formatter=new Intl.DateTimeFormat('en-US',{dateStyle:'long',timeZone:'UTC'});
 return Number.isFinite(start.valueOf())?'Curation '+formatter.format(start):'Artist curation';
};
function renderCard(a,index,total){
 const title=esc(a.name),artistHandle=esc(handle(a)),date=esc(a.date||''),slug=artistHandle.toLowerCase();
 const joined=idOf(a)===joinedWorkPost;
 const originals=joined
  ? '<a class="joined-work-link" href="/@'+slug+'/"><div class="joined-work" role="img" aria-label="One artwork by '+title+' shown in 20 separate slices">'+a.media.map(u=>'<img src="'+esc(u)+'" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">').join('')+'</div></a>'
  : a.media.map((u,i)=>'<a class="artwork-thumb" href="'+esc(a.postUrl)+'" target="_blank" rel="noopener noreferrer" aria-label="Work '+(i+1)+' of 20 by '+title+'"><img src="'+esc(u)+'" loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="Artwork '+(i+1)+' by '+title+'"></a>').join('');
 return '<article class="collection-card" data-artist-handle="'+slug+'" id="artist-'+idOf(a)+'">'
  +'<div class="card-mosaic">'+originals+'</div>'
  +'<div class="card-meta"><span class="collection-sequence">'+String(index+1).padStart(2,'0')+' / '+String(total).padStart(2,'0')+'</span><div class="card-heading"><h3 class="card-name"><a class="artist-name-link" href="/@'+slug+'/?artist='+idOf(a)+'">'+title+'</a></h3><div class="card-labels"><span class="card-handle">@'+artistHandle+' on X</span><span class="card-count">'+(joined?'One work · 20 slices':'20 works')+'</span></div></div></div>'
  +'<div class="card-footer"><span class="card-date" data-raw-date="'+date+'">'+esc(formatCuration(a.date))+'</span>'
  +'<div class="card-link-actions"><a class="pill primary" href="https://twitter.com/intent/follow?screen_name='+artistHandle+'" data-follow="true" target="_blank" rel="noopener noreferrer">Follow on X ↗</a>'
  +'<a class="ghost" href="'+esc(a.postUrl)+'" target="_blank" rel="noopener noreferrer">Original post ↗</a></div></div></article>';
}
// Server render only the selected Post Photography room to prevent an
// uncurated anime-heavy flash before the client-side gallery initializes.
const frontRoom=new Set(ROOM_HANDLES.postphotography);
const postPhotography=ordered.filter(a=>frontRoom.has(handle(a).toLowerCase()) || roomsFromPost(a.submission?.caption).includes('postphotography'));
const firstRoom=postPhotography.length ? postPhotography : ordered;
const initial=firstRoom.map((a,i)=>renderCard(a,i,firstRoom.length)).join('\n');
const seed=JSON.stringify(ordered).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026');
let output=html;
const requireReplace=(from,to)=>{if(!output.includes(from))throw Error('Missing expected HTML anchor: '+from);output=output.replace(from,to)};
const curated=ordered.find(a=>['skelevaggio','stunnifer','pepavaggio','giselxphoto','hplovebux','artxygenishim'].includes(handle(a).toLowerCase()))||ordered[0];
const sourceFeatured=curated.media[0];
requireReplace('<strong id="artist-count">0</strong>','<strong id="artist-count">'+artists.length+'</strong>');
requireReplace('<strong id="work-count">0</strong>','<strong id="work-count">'+(artists.length*20)+'</strong>');
requireReplace('<img id="feature-image" alt="Featured TwentyX artwork" loading="eager" decoding="async">',
 '<img id="feature-image" src="'+esc(sourceFeatured)+'" alt="Featured original artwork curated by '+esc(curated.name)+'" loading="eager" decoding="async">');
requireReplace('<h2 id="feature-title" class="feature-artist-name">Artist spotlight</h2>',
 '<h2 id="feature-title" class="feature-artist-name">'+esc(curated.name)+'</h2>');

requireReplace('<link rel="stylesheet" href="./styles.css">','<style>\n'+css+'\n</style>');
requireReplace('<script src="./app.js" defer></script>','');
requireReplace('<ul id="artist-credits-list" class="artist-credits-list"></ul>','<ul id="artist-credits-list" class="artist-credits-list">'+credits+'</ul>');
requireReplace('<div class="home-gallery" id="home-gallery"></div>','<div class="home-gallery" id="home-gallery">\n'+initial+'\n</div>');
requireReplace('</body>','<script id="seeded-artists" type="application/json">'+seed+'</script>\n<script>\n'+javascript.replaceAll('</script','<\\/script')+'\n</script>\n</body>');
if(!output.includes('id="seeded-artists"')||!output.includes('class="card-mosaic"')||!output.includes('id="featured-six-gallery"')||!output.includes('pbs.twimg.com/media/')) {
 throw Error('Missing verified artwork grid, six-artist feature, or seeded gallery data');
}
const result='index.html';
fs.writeFileSync(result,output);

const slugCounts=new Map();
for(const artist of ordered){
 const slug=handle(artist).toLowerCase();
 slugCounts.set(slug,(slugCounts.get(slug)||0)+1);
}
const slugs=new Set();
for(const artist of ordered){
 const slug=handle(artist).toLowerCase();
 if(!/^[a-z0-9_]{1,15}$/.test(slug))throw Error('Unsafe artist handle '+slug);
 if(slugs.has(slug))continue;
 slugs.add(slug);
 const path='@'+slug;
 fs.mkdirSync(path,{recursive:true});
 const canonical='https://twentyx.artvision.today/'+path+'/';
 const description=slugCounts.get(slug)>1?'Explore the TwentyX curations by '+artist.name+'.':'A twenty-work digital art exhibition curated by '+artist.name+'.';
 const artistHtml=output.replace('<title>TwentyX • ArtVision X</title>','<title>'+esc(artist.name)+' — TwentyX Presented By ArtVision</title>')
   .replace('</head>','<link rel="canonical" href="'+canonical+'">\n<meta property="og:title" content="'+esc(artist.name)+' — TwentyX">\n<meta property="og:description" content="'+esc(description)+'">\n</head>');
 fs.writeFileSync(path+'/index.html',artistHtml);
}

// Fallback brochures exist at every publication, even when remote artwork
// thumbnail downloads fail. The SVG has a built-in QR and references each
// original artist artwork, so a brochure click never points to a missing file.
fs.mkdirSync('welcome',{recursive:true});
const svgEsc=esc;
for(const artist of ordered){
 const h=handle(artist).toLowerCase();
 const id=idOf(artist);
 const base='welcome/'+h+'-'+id;
 const header=brochureHeader(artist,h);
 const footer=brochureFooter(h);
 let palette=defaultPalette;
 const pngPath=base+'.png';
 if(fs.existsSync(pngPath)){
  const original=fs.readFileSync(pngPath);
  palette=await curationPalette([await readMosaic(original)]);
  const refreshed=await refreshBrochurePng(original,header,footer,palette);
  if(!original.equals(refreshed))fs.writeFileSync(pngPath,refreshed);
 }
 const qr=await QRCode.toDataURL('https://twentyx.artvision.today/@'+h+'/',{
   width:160,margin:2,errorCorrectionLevel:'H',
   color:{dark:'#151329',light:'#ffffff'}
 });
 const qrData=qr.replace(/^data:image\/png;base64,/,'');
 const works=artist.media.map((url,i)=>{
   const x=76+(i%5)*187,y=399+Math.floor(i/5)*187;
   return '<rect x="'+(x-2)+'" y="'+(y-2)+'" width="184" height="184" fill="#15182d" stroke="#fffc"/>'+
     '<image x="'+x+'" y="'+y+'" width="180" height="180" preserveAspectRatio="xMidYMid meet" href="'+svgEsc(url)+'"/>'+
     '<text x="'+(x+8)+'" y="'+(y+171)+'" font-family="sans-serif" font-size="15" fill="#fff" stroke="#000" stroke-width="2" paint-order="stroke">'+String(i+1).padStart(2,'0')+'</text>';
 }).join('');
 const poster= [
 '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1080 1350" width="1080" height="1350">',
 '<metadata>https://twentyx.artvision.today/@'+h+'/</metadata>',
 brochureBackdrop(palette),
 header,
 '<rect x="64" y="385" width="952" height="758" rx="10" fill="#100f21" stroke="#ffffff" stroke-opacity=".2"/>',
 works,
 '<rect x="65" y="1168" width="146" height="146" rx="5" fill="#fff"/>',
 '<image x="67" y="1170" width="142" height="142" href="data:image/png;base64,'+qrData+'"/>',
 footer,
 '</svg>'
 ].join('\n');
 fs.writeFileSync(base+'.svg',poster);
 for(const theme of ['analog','heritage','nostalgia','glitch','alien']){
  fs.writeFileSync(base+'--'+theme+'.svg',poster.replace(header,()=>brochureHeader(artist,h,theme)).replace(footer,()=>brochureFooter(h,theme)));
 }
}

// Match the chosen visitor theme in downloadable brochures, retaining all
// twenty unchanged works via their existing self-contained collage PNG.
const {buildThemeBrochures}=await import('./build-theme-brochures.mjs');
await buildThemeBrochures(ordered);

console.log('Built TwentyX exhibition:',artists.length,'artist rooms;',artists.length*20,'works;',Buffer.byteLength(output),'bytes home');
