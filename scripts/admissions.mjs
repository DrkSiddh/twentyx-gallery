export const hasSubmissionTag = text =>
  typeof text === 'string' && /(^|[^\p{L}\p{N}_#])#twentyx(?![\p{L}\p{N}_])/iu.test(text);

export const hasArtVisionTag = text =>
  typeof text === 'string' && /(^|[^\p{L}\p{N}_#])#artvision(?![\p{L}\p{N}_])/iu.test(text);

export function hasAdmissionEvidence(artist) {
  return Boolean(artist.postUrl) &&
    artist.submission?.postUrl === artist.postUrl &&
    (hasSubmissionTag(artist.submission?.caption) || hasDirectConsent(artist.submission));
}

// Manually recorded by the gallery owner after a direct conversation with the artist.
function hasDirectConsent(submission) {
  const consent = submission.artistConsent;
  return consent?.confirmedBy === "gallery-owner" &&
    consent.method === "direct-conversation" && /^\d{4}-\d{2}-\d{2}$/.test(consent.confirmedOn);
}
