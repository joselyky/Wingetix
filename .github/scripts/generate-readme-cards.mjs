#!/usr/bin/env node
/**
 * Generates animated Classic GitHub Dark & Light SVG stat cards
 * including a unified side-by-side panoramic overview (overview-dark.svg / overview-light.svg)
 * and sleek custom vector CTA pill buttons for README.md.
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

const DL_ICON = `<path d="M2.75 14A1.75 1.75 0 0 1 1 12.25v-2.5a.75.75 0 0 1 1.5 0v2.5c0 .138.112.25.25.25h10.5a.25.25 0 0 0 .25-.25v-2.5a.75.75 0 0 1 1.5 0v2.5A1.75 1.75 0 0 1 13.25 14Z"></path><path d="M7.25 7.689V2a.75.75 0 0 1 1.5 0v5.689l1.97-1.969a.749.749 0 1 1 1.06 1.06l-3.25 3.25a.749.749 0 0 1-1.06 0L4.22 6.78a.749.749 0 1 1 1.06-1.06l1.97 1.969Z"></path>`;
const PKG_ICON = `<path d="M0 1.75C0 .784.784 0 1.75 0h3.5C6.216 0 7 .784 7 1.75v3.5A1.75 1.75 0 0 1 5.25 7H4v4a1 1 0 0 0 1 1h4v-1.25C9 9.784 9.784 9 10.75 9h3.5c.966 0 1.75.784 1.75 1.75v3.5A1.75 1.75 0 0 1 14.25 16h-3.5A1.75 1.75 0 0 1 9 14.25v-.75H5A2.5 2.5 0 0 1 2.5 11V7h-.75A1.75 1.75 0 0 1 0 5.25Zm1.75-.25a.25.25 0 0 0-.25.25v3.5c0 .138.112.25.25.25h3.5a.25.25 0 0 0 .25-.25v-3.5a.25.25 0 0 0-.25-.25Zm9 9a.25.25 0 0 0-.25.25v3.5c0 .138.112.25.25.25h3.5a.25.25 0 0 0 .25-.25v-3.5a.25.25 0 0 0-.25-.25Z"></path>`;

function getDownloadItems(d) {
  return [
    { x: 16,  y: 44,  delay: 180, color: '#10b981', name: 'Wingetix (All)', sub: `${fmt(d.totalDownloads)} downloads`, icon: DL_ICON },
    { x: 205, y: 44,  delay: 250, color: '#38bdf8', name: 'Setup Installer', sub: `${fmt(d.setupDownloads)} downloads`, icon: DL_ICON },
    { x: 16,  y: 92,  delay: 320, color: '#a855f7', name: 'Portable USB', sub: `${fmt(d.portableDownloads)} downloads`, icon: DL_ICON },
    { x: 205, y: 92,  delay: 390, color: '#f59e0b', name: `Latest (${d.latestTag})`, sub: `${fmt(d.latestDownloads)} downloads`, icon: DL_ICON },
    { x: 16,  y: 140, delay: 460, color: '#3178c6', name: 'winget-pkgs', sub: 'winget install wingetix', icon: PKG_ICON }
  ];
}

function getSummaryRows(d) {
  return [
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
}

function buildOverviewSvg(d, theme) {
  const isDark = theme === 'dark';
  const fg = isDark ? '#f0f6fc' : '#1f2328';
  const col = isDark ? '#7d8590' : '#656d76';
  const sec = isDark ? '#9198a1' : '#59636e';
  const divider = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(31,35,40,0.12)';
  const ringTrack = isDark ? '#3d444d' : '#d0d7de';
  const ringStroke = isDark ? '#4493f8' : '#0969da';

  const circumference = 251.33;
  const offset = +(circumference * (1 - d.activePct / 100)).toFixed(2);

  const dlSvg = getDownloadItems(d).map(it => `
  <g transform="translate(${it.x} ${it.y})"><g class="fade" style="animation-delay: ${it.delay}ms"><circle cx="5" cy="8" r="5" fill="${it.color}"/><text x="16" y="13" class="label" style="font-weight: 600;">${esc(it.name)}</text><g class="icon" transform="translate(16 19) scale(0.875)">${it.icon}</g><text x="34" y="30" class="small secondary">${esc(it.sub)}</text></g></g>`).join('');

  const sumSvg = getSummaryRows(d).map(r => `
  <g transform="translate(430 ${r.y})"><g class="fade" style="animation-delay: ${r.fadeDelay}ms"><g class="icon" transform="translate(16 3) scale(1)">${r.icon}</g><text x="42" y="15" class="label">${esc(r.label)}</text><g class="year" style="animation-delay: ${r.flipDelay}ms"><text x="220" y="15" class="value" text-anchor="end">${esc(r.year)}</text></g><g class="all" style="animation-delay: ${r.flipDelay}ms"><text x="220" y="15" class="value" text-anchor="end">${esc(r.all)}</text></g></g></g>`).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="830" height="196" viewBox="0 0 830 196" fill="none" role="img" aria-labelledby="title desc">
<title id="title">Wingetix Release Downloads and Project Stats</title>
<desc id="desc">Total downloads: ${d.totalDownloads}, Stars: ${d.totalStars}, Commits: ${d.commitsAll}, Active days: ${d.activePct}%</desc>
<style>
  text { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif; fill: ${fg}; }
  .label { font-size: 13.5px; }
  .value { font-size: 13.5px; font-weight: 600; font-variant-numeric: tabular-nums; }
  .small { font-size: 12px; }
  .col { font-size: 11px; fill: ${col}; letter-spacing: 0.05em; font-weight: 600; }
  .secondary { fill: ${sec}; }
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
<!-- Left Column: Most Downloaded -->
<text x="16" y="26" class="col">MOST DOWNLOADED</text>${dlSvg}

<!-- Subtle Center Divider -->
<line x1="412" y1="18" x2="412" y2="180" stroke="${divider}" stroke-width="1" />

<!-- Right Column: Summary & Active Days Ring -->
<g class="year" style="animation-delay: 0ms"><text x="650" y="26" class="col" text-anchor="end">YEAR</text></g>
<g class="all" style="animation-delay: 0ms"><text x="650" y="26" class="col" text-anchor="end">ALL TIME</text></g>
<text x="748" y="26" class="col" text-anchor="middle">ACTIVE DAYS</text>${sumSvg}
<circle cx="748" cy="112" r="40" stroke="${ringTrack}" stroke-width="7" fill="none"/>
<circle class="ring" cx="748" cy="112" r="40" stroke="${ringStroke}" stroke-width="7" fill="none" stroke-linecap="round"
  stroke-dasharray="${circumference}" stroke-dashoffset="${offset}" transform="rotate(-90 748 112)"/>
<g class="pop"><text x="748" y="119" text-anchor="middle" style="font-size: 19px; font-weight: 700;">${d.activePct}%</text></g>
</svg>
`;
}

function measureTextPx(str, fontSize, isMono = false) {
  if (isMono) return Math.round(str.length * fontSize * 0.615);
  let units = 0;
  for (const ch of str) {
    if (ch === ' ') units += 0.30;
    else if ('ilI1.,:;|!'.includes(ch)) units += 0.28;
    else if ('mwMW'.includes(ch)) units += 0.88;
    else if ('%&@'.includes(ch)) units += 0.85;
    else if ('ABCDEFGHJKLNOPQRSTUVXYZ'.includes(ch)) units += 0.68;
    else if ('023456789+'.includes(ch)) units += 0.60;
    else if ('frt()/-'.includes(ch)) units += 0.39;
    else units += 0.56;
  }
  // 1.04 factor matches Chromium DirectWrite Segoe UI Semibold (font-weight: 600)
  return Math.round(units * fontSize * 1.04);
}

function makeCenteredPillSvg({
  label,
  iconPaths,
  height = 36,
  rx = 8,
  padX = 18,
  gap = 8,
  iconBox = 16,
  fontSize = 13,
  bgFill = '#161b22',
  bgGrad = null,
  stroke = '#30363d',
  strokeOpacity = '1',
  textColor = '#e6edf3',
  isMono = false
}) {
  const font = isMono
    ? `ui-monospace, SFMono-Regular, 'Cascadia Code', Consolas, monospace`
    : `-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif`;
  const textW = measureTextPx(label, fontSize, isMono);
  const contentW = iconBox + gap + textW;
  const width = Math.round(padX * 2 + contentW);
  const iconX = padX;
  const iconY = +((height - iconBox) / 2).toFixed(1);
  const textX = padX + iconBox + gap;
  // Optical vertical center for cap-height (avoids descender upward bias)
  const textBaselineY = +(height / 2 + fontSize * 0.35).toFixed(1);

  const defs = bgGrad
    ? `<defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${bgGrad[0]}"/><stop offset="100%" stop-color="${bgGrad[1]}"/></linearGradient></defs>`
    : '';
  const fillAttr = bgGrad ? 'url(#g)' : bgFill;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(label)}">
  ${defs}
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="${rx}" fill="${fillAttr}" stroke="${stroke}" stroke-opacity="${strokeOpacity}" stroke-width="1.1"/>
  <g transform="translate(${iconX}, ${iconY})">${iconPaths}</g>
  <text x="${textX}" y="${textBaselineY}" textLength="${textW}" lengthAdjust="spacing" fill="${textColor}" font-family="${font}" font-size="${fontSize}" font-weight="600">${esc(label)}</text>
</svg>`;
}

function buildActionButtons(latestTag) {
  const btnDownload = makeCenteredPillSvg({
    label: `Download ${latestTag}`,
    height: 36,
    padX: 18,
    gap: 8,
    fontSize: 13,
    bgGrad: ['#10b981', '#059669'],
    stroke: '#34d399',
    strokeOpacity: '0.5',
    textColor: '#ffffff',
    iconPaths: `<g fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 10v3a1.5 1.5 0 0 1-1.5 1.5H3A1.5 1.5 0 0 1 1.5 13v-3"/><polyline points="4.5 6.5 8 10 11.5 6.5"/><line x1="8" y1="10" x2="8" y2="1.5"/></g>`
  });

  const btnDocs = makeCenteredPillSvg({
    label: 'Docs & Guides',
    height: 36,
    padX: 18,
    gap: 8,
    fontSize: 13,
    stroke: '#30363d',
    iconPaths: `<g fill="none" stroke="#a78bfa" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 2.5h4.8a2 2 0 0 1 1.7 1.8v9.5a1.5 1.5 0 0 0-1.5-1.3H1.5z"/><path d="M14.5 2.5H9.7A2 2 0 0 0 8 4.3v9.5a1.5 1.5 0 0 1 1.5-1.3h5z"/></g>`
  });

  const btnWebsite = makeCenteredPillSvg({
    label: 'wingetix.com',
    height: 36,
    padX: 18,
    gap: 8,
    fontSize: 13,
    stroke: '#30363d',
    iconPaths: `<g fill="none" stroke="#6ee7b7" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="6.8"/><line x1="1.4" y1="8" x2="14.6" y2="8"/><path d="M8 1.2a10.4 10.4 0 0 1 2.8 6.8 10.4 10.4 0 0 1-2.8 6.8 10.4 10.4 0 0 1-2.8-6.8A10.4 10.4 0 0 1 8 1.2z"/></g>`
  });

  const btnAltTo = makeCenteredPillSvg({
    label: 'Vote on AlternativeTo',
    height: 36,
    padX: 18,
    gap: 8,
    fontSize: 13,
    stroke: '#30363d',
    iconPaths: `<g fill="#38bdf8"><path d="M8 14.2l-1-.9C3.4 10 1 7.9 1 5.2 1 3 2.7 1.4 4.9 1.4c1.2 0 2.3.6 3.1 1.5.8-.9 1.9-1.5 3.1-1.5C13.3 1.4 15 3 15 5.2c0 2.7-2.4 4.8-6 8.1l-1 .9z"/></g>`
  });

  // Row 2 & 3: Compact, pixel-centered technical info pills
  const pillPlatform = makeCenteredPillSvg({
    label: 'Windows 10 & 11 (x64)',
    height: 28,
    rx: 14,
    padX: 13,
    gap: 6,
    iconBox: 14,
    fontSize: 11.5,
    bgFill: '#0d1117',
    stroke: '#30363d',
    textColor: '#c9d1d9',
    iconPaths: `<g fill="#38bdf8"><rect x="1" y="1" width="5.4" height="5.4" rx="0.8"/><rect x="7.6" y="1" width="5.4" height="5.4" rx="0.8"/><rect x="1" y="7.6" width="5.4" height="5.4" rx="0.8"/><rect x="7.6" y="7.6" width="5.4" height="5.4" rx="0.8"/></g>`
  });

  const pillWinget = makeCenteredPillSvg({
    label: 'winget install wingetix',
    height: 28,
    rx: 14,
    padX: 13,
    gap: 6,
    iconBox: 14,
    fontSize: 11.2,
    bgFill: '#0d1117',
    stroke: '#238636',
    strokeOpacity: '0.65',
    textColor: '#6ee7b7',
    isMono: true,
    iconPaths: `<g fill="none" stroke="#6ee7b7" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="1.5 4 5.5 7.5 1.5 11"/><line x1="7" y1="11" x2="12.5" y2="11"/></g>`
  });

  const pillCatalog = makeCenteredPillSvg({
    label: '12,000+ Official Apps',
    height: 28,
    rx: 14,
    padX: 13,
    gap: 6,
    iconBox: 14,
    fontSize: 11.5,
    bgFill: '#0d1117',
    stroke: '#30363d',
    textColor: '#c9d1d9',
    iconPaths: `<g fill="none" stroke="#38bdf8" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 1.2L12.5 4v6L7 12.8 1.5 10V4L7 1.2z"/><polyline points="1.5 4 7 7 12.5 4"/><line x1="7" y1="7" x2="7" y2="12.8"/></g>`
  });

  const pillPortable = makeCenteredPillSvg({
    label: 'Setup + Zero-Footprint USB',
    height: 28,
    rx: 14,
    padX: 13,
    gap: 6,
    iconBox: 14,
    fontSize: 11.5,
    bgFill: '#0d1117',
    stroke: '#30363d',
    textColor: '#c9d1d9',
    iconPaths: `<g fill="none" stroke="#6ee7b7" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="4.5" width="7" height="8" rx="1.2"/><path d="M5 4.5V2h4v2.5"/></g>`
  });

  const pillVirusTotal = makeCenteredPillSvg({
    label: 'VirusTotal 0/70 Clean',
    height: 28,
    rx: 14,
    padX: 13,
    gap: 6,
    iconBox: 14,
    fontSize: 11.5,
    bgFill: '#0d1117',
    stroke: '#30363d',
    textColor: '#c9d1d9',
    iconPaths: `<g fill="none" stroke="#10b981" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 1.2l5.4 2v3.6c0 3.4-2.3 5.6-5.4 6.4-3.1-.8-5.4-3-5.4-6.4V3.2L7 1.2z"/><polyline points="4.6 7.1 6.3 8.7 9.6 5.4"/></g>`
  });

  const pillPrivacy = makeCenteredPillSvg({
    label: 'Zero Ads & Telemetry',
    height: 28,
    rx: 14,
    padX: 13,
    gap: 6,
    iconBox: 14,
    fontSize: 11.5,
    bgFill: '#0d1117',
    stroke: '#30363d',
    textColor: '#c9d1d9',
    iconPaths: `<g fill="none" stroke="#c084fc" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6.2" width="10" height="6.5" rx="1.5"/><path d="M4.5 6.2V4.3a2.5 2.5 0 0 1 5 0v1.9"/></g>`
  });

  const pillLicense = makeCenteredPillSvg({
    label: 'GNU GPLv3 License',
    height: 28,
    rx: 14,
    padX: 13,
    gap: 6,
    iconBox: 14,
    fontSize: 11.5,
    bgFill: '#0d1117',
    stroke: '#30363d',
    textColor: '#c9d1d9',
    iconPaths: `<g fill="none" stroke="#fbbf24" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 1.5v11"/><path d="M2 4h10"/><path d="M2.2 4L0.8 8h2.8L2.2 4z"/><path d="M11.8 4l-1.4 4h2.8l-1.4-4z"/><line x1="4.5" y1="12.5" x2="9.5" y2="12.5"/></g>`
  });

  return {
    btnDownload,
    btnDocs,
    btnWebsite,
    btnAltTo,
    pillPlatform,
    pillWinget,
    pillCatalog,
    pillPortable,
    pillVirusTotal,
    pillPrivacy,
    pillLicense
  };
}

const data = await collectData();
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(path.join(OUT_DIR, 'overview-dark.svg'), buildOverviewSvg(data, 'dark'), 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'overview-light.svg'), buildOverviewSvg(data, 'light'), 'utf8');

const btns = buildActionButtons(data.latestTag);
fs.writeFileSync(path.join(OUT_DIR, 'btn-download.svg'), btns.btnDownload, 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'btn-docs.svg'), btns.btnDocs, 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'btn-website.svg'), btns.btnWebsite, 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'btn-alternativeto.svg'), btns.btnAltTo, 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'pill-platform.svg'), btns.pillPlatform, 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'pill-winget.svg'), btns.pillWinget, 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'pill-catalog.svg'), btns.pillCatalog, 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'pill-portable.svg'), btns.pillPortable, 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'pill-virustotal.svg'), btns.pillVirusTotal, 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'pill-privacy.svg'), btns.pillPrivacy, 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'pill-license.svg'), btns.pillLicense, 'utf8');

console.log('Generated panoramic overview, centered buttons & info pills:', JSON.stringify(data));
