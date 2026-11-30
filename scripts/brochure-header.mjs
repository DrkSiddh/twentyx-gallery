import sharp from 'sharp';
import {brochureBackdrop} from './brochure-palette.mjs';
import {artistFont,outline,wordmarkFont} from './brochure-fonts.mjs';

const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
 .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');

const wordmark = outline('TwentyX',wordmarkFont,76,145,310,63);
const dateFormat = new Intl.DateTimeFormat('en-US',{dateStyle:'long',timeZone:'UTC'});

export function brochureHeader(artist, handle, theme='violet') {
 const plainName = String(artist.name || '')
  .replace(/[#*0-9]\uFE0F?\u20E3|[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u{E0020}-\u{E007F}\u200D\uFE0E\uFE0F]/gu, '')
  .replace(/\s+/g, ' ').trim() || handle;
 const artistName = escape(plainName);
 const font = artistFont(handle,theme);
 const glyphs = [...plainName].every(char=>font.hasGlyphForCodePoint(char.codePointAt(0)));
 const nameOutline = glyphs ? outline(plainName,font,76,307,928,149) : '';
 const date = /^\d{4}-\d{2}-\d{2}$/.test(artist.date) && new Date(artist.date+'T00:00:00Z');
 const timestamp = date && Number.isFinite(date.valueOf()) ? 'Curated '+dateFormat.format(date) : '';

 return [
 '<g id="brochure-header" role="group" aria-label="' + artistName + '">',
 '<defs>',
 '<radialGradient id="brochure-light"><stop stop-color="#bc8eba" stop-opacity=".24"/><stop offset="1" stop-color="#bc8eba" stop-opacity="0"/></radialGradient>',
 '<linearGradient id="brochure-metal" x2=".16" y2="1"><stop stop-color="#f9eef8"/><stop offset=".34" stop-color="#bdabc8"/><stop offset=".48" stop-color="#e4ecf5"/><stop offset=".53" stop-color="#9985a6"/><stop offset=".84" stop-color="#ead2dd"/><stop offset="1" stop-color="#bbcde1"/></linearGradient>',
 '</defs>',
 '<ellipse cx="245" cy="114" rx="216" ry="85" fill="url(#brochure-light)"/>',
 '<text x="76" y="62" font-family="DejaVu Sans,sans-serif" font-size="17" font-weight="700" letter-spacing="4" fill="#e6cbdc">PRESENTED BY ARTVISION</text>',
 '<g role="img" aria-label="TwentyX" fill="url(#brochure-metal)">'+wordmark+'</g>',
 '<g data-artist-font="'+escape(font.familyName)+'" fill="#fff7fc">'+(nameOutline ||
  '<text x="76" y="307" font-family="sans-serif" font-weight="700" font-size="105" textLength="928" lengthAdjust="spacingAndGlyphs">'+artistName+'</text>')+'</g>',
 '<path d="M76 321H1004M76 379H1004" stroke="#b69aac" stroke-opacity=".52"/>',
 '<text x="76" y="344" font-family="DejaVu Sans,sans-serif" font-size="21" fill="#f0dce9">Twenty works of art curated by '+artistName+'.</text>',
 '<text x="76" y="369" font-family="DejaVu Sans,sans-serif" font-size="17" fill="#e6cbdc">@'+escape(handle.toLowerCase())+' on X</text>',
 '<text id="brochure-date" x="1004" y="369" text-anchor="end" font-family="DejaVu Sans,sans-serif" font-size="17" fill="#e6cbdc">'+timestamp+'</text>',
 '</g>'
 ].join('\n');
}

export function brochureFooter(handle,theme='violet'){
 const font=artistFont(handle,theme);
 const lines=[
  ['TwentyX Presented By ArtVision',1213,28,'#fff7fc'],
  ['Scan to explore the full exhibition',1252,20,'#f2e8ed'],
  ['#TwentyX',1290,17,'#e6cbdf']
 ];
 return '<g id="brochure-footer" data-footer-font="'+escape(font.familyName)+'">'+lines.map(([text,y,size,fill])=>{
  const supports=[...text].every(char=>font.hasGlyphForCodePoint(char.codePointAt(0)));
  let lettering=supports ? outline(text,font,243,y,750,size,false) : '';
  if(!lettering&&text==='#TwentyX'){
   lettering=outline('#',wordmarkFont,243,y,23,size,false)+outline('TwentyX',font,264,y,729,size,false);
  }
  return '<g role="img" aria-label="'+escape(text)+'" fill="'+fill+'">'+(lettering||
   '<text x="243" y="'+y+'" font-family="sans-serif" font-size="'+size+'">'+escape(text)+'</text>')+'</g>';
 }).join('')+'</g>';
}

export async function refreshBrochurePng(png,header,footer,palette) {
 // Preserve the existing grid, labels, and QR block pixel for pixel.
 const cutouts='M62 384H1018V1145H62Z M65 1168H211V1314H65Z';
 const overlay = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350">'+
  brochureBackdrop(palette,cutouts)+header+footer+'</svg>');
 return sharp(png).composite([{input:overlay,top:0,left:0}]).png({compressionLevel:8}).toBuffer();
}
