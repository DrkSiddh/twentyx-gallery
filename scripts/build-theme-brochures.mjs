#!/usr/bin/env node
/**
 * Produce fully downloadable themed brochures using actual TwentyX artwork.
 * Art pixels are extracted WITHOUT recoloring from the existing (verified)
 * exhibition brochure PNG, then placed on a freshly themed page.
 * The art mosaic is never AI-generated, fabricated or recolored.
 * The artwork supplies the backdrop colors and the selected theme supplies the type.
 */
import fs from 'node:fs';
import {brochureHeader,brochureFooter} from './brochure-header.mjs';
import {brochureBackdrop,curationPalette,readMosaic} from './brochure-palette.mjs';
import sharp from 'sharp';
import QRCode from 'qrcode';
import {pathToFileURL} from 'node:url';

const THEMES=['violet','analog','heritage','nostalgia','glitch','alien'];
const idOf=a=>String(a.postUrl||'').match(/\/status\/(\d+)\/?$/)?.[1];
const handleOf=a=>new URL(a.postUrl).pathname.split('/')[1].toLowerCase();
async function renderThemeBrochure(artist,theme,mosaic,palette){
 const handle=handleOf(artist),id=idOf(artist);
 const qr=(await QRCode.toDataURL('https://twentyx.artvision.today/@'+handle+'/',{
  margin:2,errorCorrectionLevel:'H',width:156,color:{dark:'#151329',light:'#ffffff'}
 })).split(',')[1];
 const svg=[
 '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">',
 brochureBackdrop(palette),
 brochureHeader(artist,handle,theme),
 '<rect x="64" y="387" width="952" height="755" rx="10" fill="'+palette.dark+'" stroke="'+palette.accent+'" stroke-opacity=".62" stroke-width="2"/>',
 // Extracted 20-artwork mosaic from the existing actual-art brochure, untouched.
 '<image x="76" y="399" width="928" height="741" href="data:image/png;base64,'+mosaic.toString('base64')+'"/>',
 '<rect x="65" y="1168" width="146" height="146" rx="5" fill="#ffffff"/>',
 '<image x="67" y="1170" width="142" height="142" href="data:image/png;base64,'+qr+'"/>',
 brochureFooter(handle,theme),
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
   mosaic=await readMosaic(pngBytes);
  }catch(e){withoutSource.push(handleOf(artist)+': '+e.message);continue}
  const palette=await curationPalette([mosaic]);
  for(const theme of THEMES){
   await renderThemeBrochure(artist,theme,mosaic,palette);
   generated++;
  }
 }
 console.log('Artwork-matched brochures ready:',generated,'theme editions; original 20-work PNG unavailable for',withoutSource.length,'artists');
 if(withoutSource.length)console.warn('Themed brochure fallback to original edition:',withoutSource.join(', '));
 return {generated,withoutSource};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const artists=JSON.parse(fs.readFileSync('artists.json','utf8'));
 buildThemeBrochures(artists).catch(e=>{console.error(e);process.exitCode=1});
}
