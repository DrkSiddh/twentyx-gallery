import fs from 'node:fs';
import {ANIME_POSTS, ROOM_HANDLES} from './curation-rooms.mjs';

const legacy = new Set(JSON.parse(fs.readFileSync(
  new URL('../data/legacy-exhibition-ids.json', import.meta.url), 'utf8'
)));

export const hasSubmissionTag = text =>
  typeof text === 'string' && /(^|[^\p{L}\p{N}_#])#twentyx(?![\p{L}\p{N}_])/iu.test(text);

export function hasAdmissionEvidence(artist) {
  const match = artist.postUrl?.match(/\/([^/]+)\/status\/(\d+)\/?$/);
  const handle = match?.[1]?.toLowerCase();
  const id = match?.[2];
  const isAnime = ROOM_HANDLES.anime.includes(handle) || ANIME_POSTS.includes(id);
  return (!isAnime && legacy.has(id)) || (
    artist.submission?.postUrl === artist.postUrl &&
    hasSubmissionTag(artist.submission?.caption)
  );
}
