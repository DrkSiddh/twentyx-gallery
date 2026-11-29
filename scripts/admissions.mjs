export const hasSubmissionTag = text =>
  typeof text === 'string' && /(^|[^\p{L}\p{N}_#])#twentyx(?![\p{L}\p{N}_])/iu.test(text);

export const hasArtVisionTag = text =>
  typeof text === 'string' && /(^|[^\p{L}\p{N}_#])#artvision(?![\p{L}\p{N}_])/iu.test(text);

export function hasAdmissionEvidence(artist) {
  return Boolean(artist.postUrl) &&
    artist.submission?.postUrl === artist.postUrl &&
    hasSubmissionTag(artist.submission?.caption);
}
