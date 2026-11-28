import {readFileSync} from 'node:fs';
import {inflateRawSync} from 'node:zlib';
import {create,openSync} from 'fontkit';
import {ROOM_HANDLES} from './curation-rooms.mjs';

const themeFonts = {
 analog: 'Analog Nostalgia/Analog Nostalgia Fonts/Pixel Calculon.otf',
 nostalgia: 'Analog Nostalgia/Analog Nostalgia Fonts/Pixel Calculon.otf',
 heritage: 'Minimalist Heritage/Minimalist Heritage_Fonts/ep-stellari-display.ttf',
 glitch: 'Analog Nostalgia/Analog Nostalgia Fonts/multivac-ghost.ttf',
 alien: 'bioliquid-Regular.ttf'
};
const roomFonts = {
 postphotography: 'LINER___.TTF',
 sketchbook: 'Deco Mood font.ttf',
 'fine-art': 'Heritage font.ttf',
 illustration: 'cartoon paint font.ttf'
};

export const computerist = (() => {
 const zip = readFileSync('Themes/Default theme (unstated)/H3/computerist.zip');
 const start = 30 + zip.readUInt16LE(26) + zip.readUInt16LE(28);
 const data = zip.subarray(start, start + zip.readUInt32LE(18));
 return zip.readUInt16LE(8) === 8 ? inflateRawSync(data) : data;
})();
export const wordmarkFont = create(computerist);
const fonts = new Map();

export function artistFont(handle, theme) {
 const room = Object.keys(roomFonts).find(key => ROOM_HANDLES[key].includes(handle.toLowerCase()));
 const path = themeFonts[theme] || roomFonts[room];
 if(!path)return wordmarkFont;
 if(!fonts.has(path)) fonts.set(path, openSync('Themes/'+path));
 return fonts.get(path);
}

// Convert the actual font outlines so downloaded SVGs require no installed fonts.
export function outline(text, font, x, y, targetWidth, maxHeight, fitWidth=true) {
 const {glyphs,positions} = font.layout(text);
 let pen = 0, left = Infinity, right = -Infinity, bottom = Infinity, top = -Infinity;
 const paths = [];
 for(const [index,glyph] of glyphs.entries()){
  const pos = positions[index], shift = pen + pos.xOffset;
  if(glyph.path.commands.length){
   const bounds = glyph.bbox;
   left = Math.min(left, shift + bounds.minX);
   right = Math.max(right, shift + bounds.maxX);
   bottom = Math.min(bottom, pos.yOffset + bounds.minY);
   top = Math.max(top, pos.yOffset + bounds.maxY);
   paths.push('<path transform="translate('+shift+' '+pos.yOffset+')" d="'+glyph.path.toSVG()+'"/>');
  }
  pen += pos.xAdvance;
 }
 if(!paths.length)return '';
 const sx = Math.min(targetWidth / (right - left), fitWidth ? Infinity : maxHeight / (top - bottom));
 const sy = Math.min(maxHeight / (top - bottom), sx);
 return '<g transform="translate('+x+' '+y+') scale('+sx+' '+(-sy)+') translate('+(-left)+' '+(-bottom)+')">'+paths.join('')+'</g>';
}
