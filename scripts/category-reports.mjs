import fs from 'node:fs';

const pages = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
if (!Array.isArray(pages) || !pages.every(Array.isArray)) {
 throw Error('Expected paginated category issue data');
}
const reports = pages.flat()
 .filter(issue => !issue.pull_request && issue.state === 'open' &&
  issue.title.trim().toLowerCase() === '[reports] twentyx category request')
 .map(issue => {
  const body = String(issue.body || '');
  const field = name => body.match(new RegExp('^### ' + name + '\\r?\\n\\s*([^\\r\\n]+)', 'm'))?.[1].trim() || '';
  const postUrl = field('Original X post with #TwentyX');
  return {
   issue: issue.number,
   reportUrl: issue.html_url,
   openedAt: issue.created_at,
   status: 'open',
   postUrl: /^https:\/\/x\.com\/[a-z\d_]{1,15}\/status\/\d+$/i.test(postUrl) ? postUrl : null,
   request: field('Requested placement').slice(0, 80),
   category: field('Category').slice(0, 80),
  };
 }).sort((a, b) => a.issue - b.issue);

fs.writeFileSync('data/category-reports.json', JSON.stringify(reports, null, 2) + '\n');
