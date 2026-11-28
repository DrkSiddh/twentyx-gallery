import sharp from 'sharp';

const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
 .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');

const gridLeft = 76;
const gridWidth = 928;

// Hand-drawn lettering keeps the wordmark identical in browsers and PNG exports.
const wordmark = [
 'M0 3H55L52 13H34V55H21V13H0Z',
 'M53 20H65L70 42L77 23H87L94 42L99 20H111L101 55H89L82 37L75 55H63Z',
 'M151 40H124C125 46 130 48 136 48C141 48 145 46 149 44V52C145 55 140 57 134 57C121 57 112 50 112 38C112 27 120 19 132 19C145 19 152 27 151 40ZM124 33H140C139 28 136 26 132 26C128 26 125 29 124 33Z',
 'M158 20H169V25C173 21 178 19 184 19C194 19 199 25 199 35V55H187V36C187 30 184 28 180 28C174 28 170 32 170 38V55H158Z',
 'M209 11L221 7V20H233V29H221V41C221 46 223 48 227 48L233 47V55L225 57C215 57 209 52 209 43V29H203V20H209Z',
 'M237 20H250L258 41L267 20H279L263 58C259 68 254 72 244 72H238V63H243C247 63 250 61 252 55Z',
 'M280 3H296L311 20L326 3H342L319 28L344 55H327L311 36L295 55H279L303 28Z'
].join('');

export async function brochureHeader(artist, handle) {
 const plainName = String(artist.name || '')
  .replace(/[#*0-9]\uFE0F?\u20E3|[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u{E0020}-\u{E007F}\u200D\uFE0E\uFE0F]/gu, '')
  .replace(/\s+/g, ' ').trim() || handle;
 const artistName = escape(plainName);
 const glyphs = await sharp({text: {
  text: '<span foreground="#fff7fc">' + artistName + '</span>',
  font: 'DejaVu Sans Bold 224',
  rgba: true
 }}).png().toBuffer();
 const {width, height} = await sharp(glyphs).metadata();
 // Scale from the rendered glyph bounds so even wide letters reach the grid edges.
 const nameHeight = Math.min(158, Math.max(90, Math.round(gridWidth * height / width)));
 const isoDate = /^\d{4}-\d{2}-\d{2}$/.test(artist.date) ? artist.date : '';
 const metadata = ['@' + handle.toLowerCase(), '20 WORKS', "COLLECTOR'S EDITION", isoDate]
  .filter(Boolean).join('  |  ');

 return [
 '<g id="brochure-header" role="group" aria-label="' + artistName + '">',
 '<defs>',
 '<linearGradient id="brochure-plum" x2="1" y2="1"><stop stop-color="#211625"/><stop offset=".55" stop-color="#17131c"/><stop offset="1" stop-color="#25212a"/></linearGradient>',
 '<radialGradient id="brochure-light"><stop stop-color="#bc8eba" stop-opacity=".24"/><stop offset="1" stop-color="#bc8eba" stop-opacity="0"/></radialGradient>',
 '<linearGradient id="brochure-metal" x2=".16" y2="1"><stop stop-color="#f9eef8"/><stop offset=".34" stop-color="#bdabc8"/><stop offset=".48" stop-color="#e4ecf5"/><stop offset=".53" stop-color="#9985a6"/><stop offset=".84" stop-color="#ead2dd"/><stop offset="1" stop-color="#bbcde1"/></linearGradient>',
 '</defs>',
 '<rect x="25" y="25" width="1030" height="359" fill="url(#brochure-plum)"/>',
 '<ellipse cx="245" cy="114" rx="216" ry="85" fill="url(#brochure-light)"/>',
 '<text x="76" y="62" font-family="DejaVu Sans,sans-serif" font-size="17" font-weight="700" letter-spacing="4" fill="#e6cbdc">PRESENTED BY ARTVISION</text>',
 '<g role="img" aria-label="TwentyX" transform="translate(76 79) scale(.92)" fill="url(#brochure-metal)"><path fill-rule="evenodd" d="' + wordmark + '"/></g>',
 '<image x="' + gridLeft + '" y="' + (319 - nameHeight) + '" width="' + gridWidth + '" height="' + nameHeight + '" preserveAspectRatio="none" href="data:image/png;base64,' +
  (await sharp(glyphs).resize(gridWidth * 2, nameHeight * 2, {fit:'fill'}).png().toBuffer()).toString('base64') + '"/>',
 '<path d="M76 332H1004M76 379H1004" stroke="#b69aac" stroke-opacity=".52"/>',
 '<text x="76" y="363" font-family="DejaVu Sans,sans-serif" font-size="20" letter-spacing="1.8" fill="#f0dce9" xml:space="preserve">' + escape(metadata) + '</text>',
 '</g>'
 ].join('\n');
}

export async function refreshBrochurePng(png, header) {
 const overlay = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="384">' + header + '</svg>');
 return sharp(png).composite([{input:overlay, top:0, left:0}]).png({compressionLevel:8}).toBuffer();
}
