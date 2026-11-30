export const ROOM_HANDLES = {
 'postphotography': ['turonworld','skelevaggio','stunnifer','ctwlk','pepavaggio','giselxphoto','exolorian','jjjjere','allthebots','ciphervoss'],
 photography: ['giselxphoto'],
 'sculpture': ['allthebots'],
 'sketchbook': ['_amaka_o','iridescent_bug','andyybzyy','lovecolors4','dylanbrion71545'],
 'illustration': ['artxygenishim','nikdraperivey','ink_relic','andyybzyy','periblitzv2','turonworld'],
 'abstract': ['dorthejoc','maxximillian'],
 'fine-art': ['wolfthewarlord','hplovebux','dorthejoc'],
 'digital-paintings': ['turonworld','dorthejoc'],
 'glitch-art': [],
 'anime': ['mheenam_lily7','nikkiyaki_','jellitix','spalienart','elyris_art','mintshiiii','ayyzirly','aarandommm','ftpickaxe','for1un3'],
 'other': [],
 'all': [],
};

export const ANIME_POSTS = ['2124865554229989623'];

// Match complete, unambiguous genre hashtags from the verified original post.
export function roomsFromPost(text) {
 const aliases = {
  fineart: 'fine-art', postphotography: 'postphotography',
  glitchart: 'glitch-art', digitalpainting: 'digital-paintings',
  digitalpaintings: 'digital-paintings', abstractart: 'abstract',
  abstractpainting: 'abstract', abstractpaintings: 'abstract', abstracts: 'abstract',
  abstractdigitalpainting: 'abstract', abstractdigitalpaintings: 'abstract',
  photography: 'photography',
 };
 const tags = [...String(text || '').matchAll(/(?:^|[^\p{L}\p{N}_#])#([\p{L}\p{N}_]+)/gu)]
  .map(([,tag]) => tag.toLowerCase().replaceAll('_', ''));
 if (!/(^|[^\p{L}\p{N}_#])#twentyx(?![\p{L}\p{N}_])/iu.test(text)) return [];
 return [...new Set(tags.filter(tag => Object.hasOwn(aliases, tag)).map(tag => aliases[tag]))];
}
