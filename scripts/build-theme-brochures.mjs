#!/usr/bin/env node
/**
 * Produce fully downloadable themed brochures using actual TwentyX artwork.
 * Art pixels are extracted WITHOUT recoloring from the existing (verified)
 * exhibition brochure PNG, then placed on a freshly themed page.
 * The art mosaic is never AI-generated, fabricated or recolored.
 * Only brochure furniture / backdrop changes. Source colorway images are
 * taken from user-supplied case-sensitive Themes/ folder.
 */
import fs from 'node:fs';
import {brochureHeader} from './brochure-header.mjs';
import sharp from 'sharp';
import QRCode from 'qrcode';
import {pathToFileURL} from 'node:url';

// Color stops transcribed exactly from the supplied Themes/ palette swatches.
// Swatch PNGs are reference images only and NEVER embedded in the brochure.
const THEMES={
 violet:{
  name:'ArtVision Chrome',bg:'#11161c',deep:'#30383f',frame:'#b7bfc6',
  text:'#f5f6f5',muted:'#d2ccd0',accent:'#e6a784',
  stops:['#101419','#30363c','#b4b8bd','#a96b50','#171b22']
 },
 analog:{
  name:'Analog Nostalgia',bg:'#1b102c',deep:'#403277',frame:'#80FFDB',
  text:'#fff8ff',muted:'#e2f5ff',accent:'#80FFDB',
  stops:['#7400B8','#6930C3','#5E60CE','#5390D9','#4EA8DE','#48BFE3','#56CFE1','#64DFDF','#72EFDD','#80FFDB']
 },
 heritage:{
  name:'Minimalist Heritage',bg:'#201727',deep:'#55424e',frame:'#FFCAD4',
  text:'#fff9fc',muted:'#f4e2e8',accent:'#FFCAD4',
  stops:['#D8E2DC','#FFE5D9','#FFCAD4','#F4ACB7','#9D8189']
 },
 nostalgia:{
  name:'Nostalgia',bg:'#1e1326',deep:'#614273',frame:'#fcbfcb',
  text:'#fff4f7',muted:'#e9daeb',accent:'#ffd0d9',
  stops:['#311640','#86627E','#C76A9E','#EED6BB']
 },
 alien:{
  name:'Alien',bg:'#0a1018',deep:'#203746',frame:'#85efc4',
  text:'#e4faf0',muted:'#a8bef1',accent:'#abf5e2',
  stops:['#0a1018','#203746','#193737','#0a1018']
 },
 glitch:{
  name:'Glitch Redlight',bg:'#10070c',deep:'#5b101d',frame:'#fb9dc4',
  text:'#fff0f5',muted:'#edc7d6',accent:'#ffd0dc',
  stops:['#09070B','#420C1C','#961D38','#FB9DC4','#150912']
 }
};
const safe=str=>String(str).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&apos;");
const idOf=a=>String(a.postUrl||'').match(/\/status\/(\d+)\/?$/)?.[1];
const handleOf=a=>new URL(a.postUrl).pathname.split('/')[1].toLowerCase();
async function renderThemeBrochure(artist,theme,mosaic){
 const color=THEMES[theme],handle=handleOf(artist),id=idOf(artist);
 if(!color||!mosaic)throw Error('Invalid brochure theme or original mosaic');
 const stops=color.stops.map((hex,index)=>'<stop offset="'+(index*100/(color.stops.length-1)).toFixed(2)+'%" stop-color="'+hex+'"/>').join('');
 const qr=(await QRCode.toDataURL('https://twentyx.artvision.today/@'+handle+'/',{
  margin:2,errorCorrectionLevel:'H',width:156,color:{dark:color.bg,light:'#ffffff'}
 })).split(',')[1];
 const svg=[
 '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">',
 '<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">'+stops+'</linearGradient></defs>',
 '<rect width="1080" height="1350" fill="url(#bg)"/>',
 // A translucent legibility veil is composited; no palette image used.
 '<rect width="1080" height="1350" fill="'+color.bg+'" opacity=".73"/>',
 '<path d="M0 8H1080" stroke="'+color.accent+'" stroke-width="15"/>',
 '<rect x="22" y="22" width="1036" height="1306" rx="10" fill="none" stroke="'+color.frame+'" stroke-opacity=".61"/>',
 brochureHeader(artist,handle,theme),
 '<rect x="64" y="387" width="952" height="755" rx="10" fill="'+color.bg+'" stroke="'+color.frame+'" stroke-opacity=".62" stroke-width="2"/>',
 // Extracted 20-artwork mosaic from the existing actual-art brochure, untouched.
 '<image x="76" y="399" width="928" height="741" href="data:image/png;base64,'+mosaic.toString('base64')+'"/>',
 '<rect x="65" y="1168" width="146" height="146" rx="5" fill="#ffffff"/>',
 '<image x="67" y="1170" width="142" height="142" href="data:image/png;base64,'+qr+'"/>',
 '<text x="243" y="1213" font-family="sans-serif" font-size="26" font-weight="bold" fill="'+color.text+'">TwentyX Presented By ArtVision</text>',
 '<text x="243" y="1250" font-family="sans-serif" font-size="21" fill="'+color.muted+'">Scan to see all 20 artworks in full size.</text>',
 '<text x="243" y="1290" font-family="sans-serif" font-size="18" letter-spacing="2" fill="'+color.accent+'">#TWENTYX  &#8226;  '+safe(color.name).toUpperCase()+'</text>',
 '</svg>'
 ].join('\n');
 const base='welcome/'+handle+'-'+id+'--'+theme;
 fs.writeFileSync(base+'.svg',svg);
 const png=await sharp(Buffer.from(svg)).png({compressionLevel:8}).toBuffer();
 fs.writeFileSync(base+'.png',png);
 return base;
}
export async function buildThemeBrochures(artists){
 let generated=0,withoutSource=[];
 for(const artist of artists){
  const base='welcome/'+handleOf(artist)+'-'+idOf(artist);
  if(!fs.existsSync(base+'.png')){withoutSource.push(handleOf(artist));continue}
  const pngBytes=fs.readFileSync(base+'.png');
  let mosaic;
  try{
   mosaic=await sharp(pngBytes).extract({left:76,top:399,width:928,height:741}).png().toBuffer();
  }catch(e){withoutSource.push(handleOf(artist)+': '+e.message);continue}
  for(const theme of Object.keys(THEMES)){
   // Always rebuild: earlier editions embedded the swatch PNG itself.
   // Overwriting ensures every edition now uses the hex gradient only.
   await renderThemeBrochure(artist,theme,mosaic);
   generated++;
  }
 }
 console.log('Hex-gradient brochures ready:',generated,'theme editions; original 20-work PNG unavailable for',withoutSource.length,'artists');
 if(withoutSource.length)console.warn('Themed brochure fallback to original edition:',withoutSource.join(', '));
 return {generated,withoutSource};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const artists=JSON.parse(fs.readFileSync('artists.json','utf8'));
 buildThemeBrochures(artists).catch(e=>{console.error(e);process.exitCode=1});
}
