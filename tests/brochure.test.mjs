import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {brochureHeader,brochureFooter,refreshBrochurePng} from '../scripts/brochure-header.mjs';
import {curationPalette} from '../scripts/brochure-palette.mjs';
import {makeBrochure} from '../scripts/welcome.mjs';
import {readFileSync,existsSync} from 'node:fs';

test('brochure includes twenty real-source image slots and renders PNG & SVG',async()=>{
 const artist=JSON.parse(readFileSync('artists.json','utf8'))[0];
 const fixture=await sharp({create:{width:12,height:12,channels:3,background:'#17223b'}}).jpeg().toBuffer();
 let requests=0;
 const card=await makeBrochure(artist,{loadImage:async url=>{
  assert.ok(url.startsWith('https://pbs.twimg.com/media/'));
  requests++;return fixture;
 }});
 assert.equal(requests,20);
 assert.equal((card.svg.match(/data:image\/jpeg;base64,/g)||[]).length,20);
 assert.ok(card.svg.includes('data:image/png;base64,'));
 const meta=await sharp(card.png).metadata();
 assert.equal(meta.width,1080);assert.equal(meta.height,1350);
 assert.equal(meta.format,'png');
 assert.ok(card.png.length>10000);
});
test('brochure refuses incomplete twenty-media source',async()=>{
 const artist=JSON.parse(readFileSync('artists.json','utf8'))[0];
 await assert.rejects(()=>makeBrochure({...artist,media:artist.media.slice(0,4)}),/20 distinct/);
});


test('every current artist has a directly downloadable QR brochure fallback',()=>{
 const entries=JSON.parse(readFileSync('artists.json','utf8'));
 for(const a of entries){
  const id=a.postUrl.match(/\/status\/(\d+)\/?$/)?.[1];
  const h=new URL(a.postUrl).pathname.split('/')[1].toLowerCase();
  const file='welcome/'+h+'-'+id+'.svg';
  assert.ok(existsSync(file),'Missing downloadable brochure: '+file);
  const svg=readFileSync(file,'utf8');
  assert.equal((svg.match(/href="https:\/\/pbs\.twimg\.com\/media\//g)||[]).length,20);
  assert.match(svg,/data:image\/png;base64,/,'QR code must be embedded');
  assert.match(svg,/PRESENTED BY ARTVISION/);
  assert.match(svg,/aria-label="TwentyX"/);
  assert.match(svg,/Twenty works of art curated by /);
  assert.ok(svg.includes("@"+h+" on X"));
  assert.match(svg,/TwentyX Presented By ArtVision/);
  assert.match(svg,new RegExp('/@'+h+'/'));
 }
});

test('new header fits long artist names and preserves existing art and QR pixels',async()=>{
 const artist={name:'👁️ A Very Long Exhibition Artist Name 🎨',date:'2026-11-14'};
 const header=await brochureHeader(artist,'testartist');
 assert.match(header,/aria-label="A Very Long Exhibition Artist Name"/);
 assert.match(header,/data-artist-font="Computerist"/i);
 assert.match(header,/Twenty works of art curated by A Very Long Exhibition Artist Name\./);
 assert.match(header,/@testartist on X/);
 assert.match(header,/Curated November 14, 2026/);
 assert.match(brochureHeader(artist,'stunnifer'),/data-artist-font="Liner"/i);
 assert.match(brochureHeader(artist,'stunnifer','nostalgia'),/data-artist-font="Pixel Calculon"/i);
 const original=await sharp({create:{width:1080,height:1350,channels:3,background:'#17223b'}}).png().toBuffer();
 const footer=brochureFooter('testartist','nostalgia');
 assert.match(footer,/data-footer-font="Pixel Calculon"/);
 const palette=await curationPalette([original]);
 const refreshed=await refreshBrochurePng(original,header,footer,palette);
 for(const region of [{left:62,top:384,width:956,height:761},{left:65,top:1168,width:146,height:146}]){
  const pixels=input=>sharp(input).extract(region).removeAlpha().raw().toBuffer();
  assert.deepEqual(await pixels(refreshed),await pixels(original));
 }
 const red=await sharp({create:{width:20,height:20,channels:3,background:'#b73325'}}).png().toBuffer();
 assert.notDeepEqual(await curationPalette([red]),palette);
});
