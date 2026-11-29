#!/usr/bin/env node
/**
 * Generates animated Classic GitHub Dark & Light SVG stat cards
 * (Release Downloads breakdown + Maintainer/Project Summary with Active Days ring)
 * using zero external dependencies and standard GitHub REST/GraphQL APIs.
 */
import fs from 'node:fs';
import path from 'node:path';

const OWNER = process.env.REPO_OWNER || 'joselyky';
const REPO = process.env.REPO_NAME || 'Wingetix';
const TOKEN = process.env.GITHUB_TOKEN || '';
const OUT_DIR = process.argv[2] || path.resolve(process.cwd(), '.cards-out');

const headers = {
  'Accept': 'application/vnd.github+json',
  'User-Agent': 'Wingetix-Readme-Cards'
};
if (TOKEN) headers['Authorization'] = `Bearer ${TOKEN}`;

async function ghGet(url) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`GET ${url} -> ${res.status}`);
  return res.json();
}

async function ghGraphQL(query, variables) {
  if (!TOKEN) return null;
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables })
  });
  if (!res.ok) return null;
  const json = await res.json();
  return json.data || null;
}

function fmt(n) {
  return Number(n || 0).toLocaleString('en-US');
}

function esc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function collectData() {
  // 1. Releases & download breakdown for Wingetix
  const releases = await ghGet(`https://api.github.com/repos/${OWNER}/${REPO}/releases?per_page=100`);
  let totalDownloads = 0;
  let setupDownloads = 0;
  let portableDownloads = 0;
  let latestDownloads = 0;
  let latestTag = releases[0]?.tag_name || 'v1.2.0';

  releases.forEach((rel, idx) => {
    for (const asset of rel.assets || []) {
      const count = asset.download_count || 0;
      totalDownloads += count;
      if (idx === 0) latestDownloads += count;
      const lower = (asset.name || '').toLowerCase();
      if (lower.includes('setup') || lower.endsWith('.msi')) {
        setupDownloads += count;
      } else if (lower.endsWith('.exe') || lower.endsWith('.zip')) {
        portableDownloads += count;
      }
    }
  });

  // 2. Public repos stars & issues
  const repos = await ghGet(`https://api.github.com/users/${OWNER}/repos?per_page=100&type=owner`);
  let totalStars = 0;
  for (const r of repos) {
    if (!r.fork) totalStars += r.stargazers_count || 0;
  }

  const allIssuesAndPrs = await ghGet(`https://api.github.com/repos/${OWNER}/${REPO}/issues?state=all&per_page=100`);
  let prCountRepo = 0;
  let issueCountRepo = 0;
  for (const item of allIssuesAndPrs) {
    if (item.pull_request) prCountRepo++;
    else issueCountRepo++;
  }

  // Count commits across main repos via Contributors API as reliable fallback
  let fallbackCommits = 0;
  for (const r of repos.filter(x => !x.fork)) {
    try {
      const contribs = await ghGet(`https://api.github.com/repos/${OWNER}/${r.name}/contributors?per_page=100`);
      if (Array.isArray(contribs)) {
        for (const c of contribs) {
          if ((c.login || '').toLowerCase() === OWNER.toLowerCase()) {
            fallbackCommits += c.contributions || 0;
          }
        }
      }
    } catch (_) {}
  }

  // 3. GraphQL contribution stats (Year & All-Time + Active Days calendar)
  let commitsYear = fallbackCommits;
  let commitsAll = fallbackCommits;
  let prsYear = prCountRepo;
  let prsAll = prCountRepo;
  let issuesYear = issueCountRepo;
  let issuesAll = issueCountRepo;
  let activePct = 82;

  const gql = await ghGraphQL(`
    query($login: String!) {
      user(login: $login) {
        contributionsCollection {
          totalCommitContributions
          restrictedContributionsCount
          totalPullRequestContributions
          totalPullRequestReviewContributions
          totalIssueContributions
          contributionCalendar {
            weeks {
              contributionDays {
                contributionCount
                date
              }
            }
          }
        }
      }
    }
  `, { login: OWNER });

  if (gql?.user?.contributionsCollection) {
    const cc = gql.user.contributionsCollection;
    const gqlCommits = (cc.totalCommitContributions || 0) + (cc.restrictedContributionsCount || 0);
    commitsYear = Math.max(gqlCommits, fallbackCommits);
    commitsAll = Math.max(commitsYear, fallbackCommits);
    prsYear = Math.max(cc.totalPullRequestContributions || 0, prCountRepo);
    prsAll = prsYear;
    issuesYear = Math.max(cc.totalIssueContributions || 0, issueCountRepo);
    issuesAll = issuesYear;

    const allDays = (cc.contributionCalendar?.weeks || []).flatMap(w => w.contributionDays || []);
    const todayStr = new Date().toISOString().slice(0, 10);
    const pastDays = allDays.filter(d => d.date <= todayStr);
    // Calculate active share over the active project window (since first contribution day in the last year)
    const firstActiveIdx = pastDays.findIndex(d => d.contributionCount > 0);
    const windowDays = firstActiveIdx >= 0 ? pastDays.slice(firstActiveIdx) : pastDays;
    const activeDays = windowDays.filter(d => d.contributionCount > 0).length;
    if (windowDays.length > 0) {
      activePct = Math.min(100, Math.max(15, Math.round((activeDays / windowDays.length) * 100)));
    }
  }

  return {
    totalDownloads,
    setupDownloads,
    portableDownloads,
    latestDownloads,
    latestTag,
    releasesCount: releases.length,
    commitsYear,
    commitsAll,
    prsYear,
    prsAll,
    issuesYear,
    issuesAll,
    totalStars,
    activePct
  };
}

function buildDownloadsSvg(d, theme) {
  const isDark = theme === 'dark';
  const fg = isDark ? '#f0f6fc' : '#1f2328';
  const col = isDark ? '#7d8590' : '#656d76';
  const sec = isDark ? '#9198a1' : '#59636e';

  const dlIcon = `<path d="M2.75 14A1.75 1.75 0 0 1 1 12.25v-2.5a.75.75 0 0 1 1.5 0v2.5c0 .138.112.25.25.25h10.5a.25.25 0 0 0 .25-.25v-2.5a.75.75 0 0 1 1.5 0v2.5A1.75 1.75 0 0 1 13.25 14Z"></path><path d="M7.25 7.689V2a.75.75 0 0 1 1.5 0v5.689l1.97-1.969a.749.749 0 1 1 1.06 1.06l-3.25 3.25a.749.749 0 0 1-1.06 0L4.22 6.78a.749.749 0 1 1 1.06-1.06l1.97 1.969Z"></path>`;
  const pkgIcon = `<path d="M0 1.75C0 .784.784 0 1.75 0h3.5C6.216 0 7 .784 7 1.75v3.5A1.75 1.75 0 0 1 5.25 7H4v4a1 1 0 0 0 1 1h4v-1.25C9 9.784 9.784 9 10.75 9h3.5c.966 0 1.75.784 1.75 1.75v3.5A1.75 1.75 0 0 1 14.25 16h-3.5A1.75 1.75 0 0 1 9 14.25v-.75H5A2.5 2.5 0 0 1 2.5 11V7h-.75A1.75 1.75 0 0 1 0 5.25Zm1.75-.25a.25.25 0 0 0-.25.25v3.5c0 .138.112.25.25.25h3.5a.25.25 0 0 0 .25-.25v-3.5a.25.25 0 0 0-.25-.25Zm9 9a.25.25 0 0 0-.25.25v3.5c0 .138.112.25.25.25h3.5a.25.25 0 0 0 .25-.25v-3.5a.25.25 0 0 0-.25-.25Z"></path>`;

  const items = [
    { x: 20,  y: 44,  delay: 200, color: '#10b981', name: 'Wingetix (All)', sub: `${fmt(d.totalDownloads)} downloads`, icon: dlIcon },
    { x: 205, y: 44,  delay: 270, color: '#38bdf8', name: 'Setup Installer', sub: `${fmt(d.setupDownloads)} downloads`, icon: dlIcon },
    { x: 20,  y: 90,  delay: 340, color: '#a855f7', name: 'Portable USB', sub: `${fmt(d.portableDownloads)} downloads`, icon: dlIcon },
    { x: 205, y: 90,  delay: 410, color: '#f59e0b', name: `Latest (${d.latestTag})`, sub: `${fmt(d.latestDownloads)} downloads`, icon: dlIcon },
    { x: 20,  y: 136, delay: 480, color: '#3178c6', name: 'winget-pkgs', sub: 'winget install wingetix', icon: pkgIcon }
  ];

  const rowsSvg = items.map(it => `
<g transform="translate(${it.x} ${it.y})"><g class="fade" style="animation-delay: ${it.delay}ms"><circle cx="5" cy="8" r="5" fill="${it.color}"/><text x="16" y="13" class="label" style="font-weight: 600;">${esc(it.name)}</text><g class="icon" transform="translate(16 19) scale(0.875)">${it.icon}</g><text x="34" y="30" class="small secondary">${esc(it.sub)}</text></g></g>`).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="450" height="219" viewBox="0 0 400 195" fill="none" role="img" aria-labelledby="title desc">
<title id="title">Most downloaded</title>
<desc id="desc">Wingetix total release downloads: ${d.totalDownloads}</desc>
<style>
  text { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif; fill: ${fg}; }
  .label { font-size: 14px; }
  .value { font-size: 14px; font-weight: 600; font-variant-numeric: tabular-nums; }
  .small { font-size: 12px; }
  .col { font-size: 11px; fill: ${col}; letter-spacing: 0.04em; }
  .secondary { fill: ${sec}; }
  .icon { fill: ${sec}; }
  .fade { animation: fade 0.45s ease-out both; }
  @keyframes fade { from { opacity: 0; transform: translateY(4px); } }
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
</style>
<rect x="0.5" y="0.5" width="399" height="194" rx="6" fill="none" stroke="none"/>
<text x="20" y="28" class="col">MOST DOWNLOADED</text>${rowsSvg}
</svg>
`;
}

function buildSummarySvg(d, theme) {
  const isDark = theme === 'dark';
  const fg = isDark ? '#f0f6fc' : '#1f2328';
  const col = isDark ? '#7d8590' : '#656d76';
  const sec = isDark ? '#9198a1' : '#59636e';
  const ringTrack = isDark ? '#3d444d' : '#d0d7de';
  const ringStroke = isDark ? '#4493f8' : '#0969da';

  const circumference = 251.33;
  const offset = +(circumference * (1 - d.activePct / 100)).toFixed(2);

  const rows = [
    {
      y: 46, fadeDelay: 200, flipDelay: 70, label: 'Commits',
      year: fmt(d.commitsYear), all: fmt(d.commitsAll),
      icon: `<path d="M11.93 8.5a4.002 4.002 0 0 1-7.86 0H.75a.75.75 0 0 1 0-1.5h3.32a4.002 4.002 0 0 1 7.86 0h3.32a.75.75 0 0 1 0 1.5Zm-1.43-.75a2.5 2.5 0 1 0-5 0 2.5 2.5 0 0 0 5 0Z"></path>`
    },
    {
      y: 74, fadeDelay: 290, flipDelay: 140, label: 'Releases published',
      year: fmt(d.releasesCount), all: fmt(d.releasesCount),
      icon: `<path d="M1 7.775V2.75C1 1.784 1.784 1 2.75 1h5.025c.464 0 .91.184 1.238.513l6.25 6.25a1.75 1.75 0 0 1 0 2.474l-5.026 5.026a1.75 1.75 0 0 1-2.474 0l-6.25-6.25A1.752 1.752 0 0 1 1 7.775Zm1.5 0c0 .066.026.13.073.177l6.25 6.25a.25.25 0 0 0 .354 0l5.025-5.025a.25.25 0 0 0 0-.354l-6.25-6.25a.25.25 0 0 0-.177-.073H2.75a.25.25 0 0 0-.25.25ZM6 5a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z"></path>`
    },
    {
      y: 102, fadeDelay: 380, flipDelay: 210, label: 'PRs & Reviews',
      year: fmt(d.prsYear), all: fmt(d.prsAll),
      icon: `<path d="M1.5 3.25a2.25 2.25 0 1 1 3 2.122v5.256a2.251 2.251 0 1 1-1.5 0V5.372A2.25 2.25 0 0 1 1.5 3.25Zm5.677-.177L9.573.677A.25.25 0 0 1 10 .854V2.5h1A2.5 2.5 0 0 1 13.5 5v5.628a2.251 2.251 0 1 1-1.5 0V5a1 1 0 0 0-1-1h-1v1.646a.25.25 0 0 1-.427.177L7.177 3.427a.25.25 0 0 1 0-.354ZM3.75 2.5a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm0 9.5a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm8.25.75a.75.75 0 1 0 1.5 0 .75.75 0 0 0-1.5 0Z"></path>`
    },
    {
      y: 130, fadeDelay: 470, flipDelay: 280, label: 'Issues tracked',
      year: fmt(d.issuesYear), all: fmt(d.issuesAll),
      icon: `<path d="M8 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z"></path><path d="M8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0ZM1.5 8a6.5 6.5 0 1 0 13 0 6.5 6.5 0 0 0-13 0Z"></path>`
    },
    {
      y: 158, fadeDelay: 560, flipDelay: 350, label: 'Stars earned',
      year: fmt(d.totalStars), all: fmt(d.totalStars),
      icon: `<path d="M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Zm0 2.445L6.615 5.5a.75.75 0 0 1-.564.41l-3.097.45 2.24 2.184a.75.75 0 0 1 .216.664l-.528 3.084 2.769-1.456a.75.75 0 0 1 .698 0l2.77 1.456-.53-3.084a.75.75 0 0 1 .216-.664l2.24-2.183-3.096-.45a.75.75 0 0 1-.564-.41L8 2.694Z"></path>`
    }
  ];

  const rowsSvg = rows.map(r => `
<g transform="translate(0 ${r.y})"><g class="fade" style="animation-delay: ${r.fadeDelay}ms"><g class="icon" transform="translate(20 3) scale(1)">${r.icon}</g><text x="46" y="15" class="label">${esc(r.label)}</text><g class="year" style="animation-delay: ${r.flipDelay}ms"><text x="222" y="15" class="value" text-anchor="end">${esc(r.year)}</text></g><g class="all" style="animation-delay: ${r.flipDelay}ms"><text x="222" y="15" class="value" text-anchor="end">${esc(r.all)}</text></g></g></g>`).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="450" height="219" viewBox="0 0 400 195" fill="none" role="img" aria-labelledby="title desc">
<title id="title">GitHub stats</title>
<desc id="desc">Commits: ${d.commitsAll}, Releases: ${d.releasesCount}, Stars: ${d.totalStars}, Active days: ${d.activePct}%</desc>
<style>
  text { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif; fill: ${fg}; }
  .label { font-size: 14px; }
  .value { font-size: 14px; font-weight: 600; font-variant-numeric: tabular-nums; }
  .col { font-size: 11px; fill: ${col}; letter-spacing: 0.04em; }
  .icon { fill: ${sec}; }
  .fade { animation: fade 0.45s ease-out both; }
  .ring { animation: ring 1.2s cubic-bezier(.2,.7,.2,1) 0.2s both; }
  .pop { transform-box: fill-box; transform-origin: center; animation: pop 0.4s ease-out 0.5s both; }
  @keyframes fade { from { opacity: 0; transform: translateY(4px); } }
  @keyframes pop { from { opacity: 0; transform: scale(0.6); } }
  @keyframes ring { from { stroke-dashoffset: 251.33; } }
  .year, .all { transform-box: fill-box; transform-origin: center; }
  .year { opacity: 0; animation: year 7.72s ease-in-out infinite both; }
  .all { animation: all 7.72s ease-in-out infinite both; }
  @keyframes year { 0%, 45.34% { opacity: 1; transform: scaleY(1); } 47.67%, 97.67% { opacity: 1; transform: scaleY(0); } 100% { opacity: 1; transform: scaleY(1); } }
  @keyframes all { 0%, 47.67% { transform: scaleY(0); } 50.00%, 95.34% { transform: scaleY(1); } 97.67%, 100% { transform: scaleY(0); } }
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
</style>
<rect x="0.5" y="0.5" width="399" height="194" rx="6" fill="none" stroke="none"/>
<g class="year" style="animation-delay: 0ms"><text x="222" y="28" class="col" text-anchor="end">YEAR</text></g><g class="all" style="animation-delay: 0ms"><text x="222" y="28" class="col" text-anchor="end">ALL TIME</text></g><text x="314" y="28" class="col" text-anchor="middle">ACTIVE DAYS</text>${rowsSvg}
<circle cx="314" cy="112" r="40" stroke="${ringTrack}" stroke-width="7" fill="none"/>
<circle class="ring" cx="314" cy="112" r="40" stroke="${ringStroke}" stroke-width="7" fill="none" stroke-linecap="round"
  stroke-dasharray="${circumference}" stroke-dashoffset="${offset}" transform="rotate(-90 314 112)"/>
<g class="pop"><text x="314" y="119" text-anchor="middle" style="font-size: 20px; font-weight: 700;">${d.activePct}%</text></g>
</svg>
`;
}

const data = await collectData();
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(path.join(OUT_DIR, 'downloads-dark.svg'), buildDownloadsSvg(data, 'dark'), 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'downloads-light.svg'), buildDownloadsSvg(data, 'light'), 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'summary-dark.svg'), buildSummarySvg(data, 'dark'), 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'summary-light.svg'), buildSummarySvg(data, 'light'), 'utf8');
console.log('Generated README SVG cards:', JSON.stringify(data));
