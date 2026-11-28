import sharp from 'sharp';

export const defaultPalette = {dark:'#201826',light:'#412d43',accent:'#d9bfd3'};
export const readMosaic = image => sharp(image)
 .extract({left:76,top:399,width:928,height:741}).png().toBuffer();

export async function curationPalette(images) {
 const bins = new Map();
 for(const image of images){
  const pixels = await sharp(image).removeAlpha().toColourspace('srgb')
   .resize(90,72,{fit:'fill'}).raw().toBuffer();
  for(let i=0;i<pixels.length;i+=3){
   const [r,g,b] = pixels.subarray(i,i+3);
   const max=Math.max(r,g,b), min=Math.min(r,g,b);
   // Exclude the dark matte used when an artwork needs letterboxing.
   if(max<48 || (r<28 && g<32 && b<46))continue;
   const weight=1+(max-min)/60;
   const key=[r,g,b].map(channel=>channel>>5).join(',');
   const bin=bins.get(key)||{weight:0,r:0,g:0,b:0};
   bin.weight+=weight;
   bin.r+=r*weight;
   bin.g+=g*weight;
   bin.b+=b*weight;
   bins.set(key,bin);
  }
 }
 const dominant=[...bins.values()].sort((a,b)=>b.weight-a.weight)[0];
 if(!dominant)return defaultPalette;
 const rgb=['r','g','b'].map(channel=>dominant[channel]/dominant.weight);
 const peak=Math.max(...rgb);
 const hex=(base,depth)=>'#'+rgb.map(channel=>
  Math.round(base+depth*channel/peak).toString(16).padStart(2,'0')).join('');
 return {dark:hex(12,20),light:hex(16,58),accent:hex(132,95)};
}

export function brochureBackdrop(palette, preserve='') {
 return [
 '<defs><linearGradient id="curation-palette" x1="0%" y1="100%" x2="100%" y2="0%">',
 '<stop stop-color="'+palette.dark+'"/><stop offset=".62" stop-color="'+palette.light+'"/><stop offset="1" stop-color="'+palette.dark+'"/>',
 '</linearGradient></defs>',
 '<path fill-rule="evenodd" fill="url(#curation-palette)" d="M0 0H1080V1350H0Z '+preserve+'"/>',
 '<path d="M0 8H1080" stroke="'+palette.accent+'" stroke-width="15"/>',
 '<rect x="22" y="22" width="1036" height="1306" rx="9" fill="none" stroke="'+palette.accent+'" stroke-opacity=".55"/>'
 ].join('');
}
