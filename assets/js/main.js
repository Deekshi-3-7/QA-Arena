import { loadAllData } from './data.js';
import { initLeaderboardPage, computeRankedMembers, renderLeaderboard } from './leaderboard.js';
import { buildMemberCard, applyProgressBars } from './charts.js';
import { renderMemberPage } from './member.js';
import { initSprintPage } from './sprint.js';

function showPageError(message) {
  document.body.innerHTML = `
    <div class="page-error">
      <p class="page-error__title">Failed to load dashboard</p>
      <p class="page-error__message">${message}</p>
    </div>`;
}

function initIndexPage(data) {
  const { members, metrics, bugs, initiatives } = data;

  /* ── Leaderboard summary strip ── */
  const summaryEl = document.getElementById('leaderboard-summary');
  if (summaryEl) {
    const ranked = computeRankedMembers(members, metrics, initiatives, null);
    const isInPages = window.location.pathname.includes('/pages/');
    summaryEl.innerHTML = '';

    for (const { member, composite, rank } of ranked) {
      const rankClass = rank <= 3 ? ` rank-badge--${rank}` : '';
      const profileHref = isInPages
        ? `member.html?id=${member.id}`
        : `pages/member.html?id=${member.id}`;
      const row = document.createElement('a');
      row.className = 'summary-row';
      row.href = profileHref;
      row.innerHTML = `
        <div class="rank-badge${rankClass}">${rank}</div>
        <span class="summary-name">${member.name}</span>
        <span class="summary-designation">${member.designation}</span>
        <span class="summary-score">${composite}</span>
      `;
      summaryEl.appendChild(row);
    }
  }

  /* ── All-time member cards grid ── */
  const gridEl = document.getElementById('members-grid');
  if (!gridEl) return;

  const memberStats = [];

  for (const member of members) {
    const card = buildMemberCard(member, metrics, bugs, initiatives, null);

    const isInPages = window.location.pathname.includes('/pages/');
    const profileHref = isInPages
      ? `member.html?id=${member.id}`
      : `pages/member.html?id=${member.id}`;

    const link = document.createElement('a');
    link.href = profileHref;
    link.className = 'card-link';
    link.appendChild(card);
    gridEl.appendChild(link);

    const memberMetrics = metrics.filter(e => e.memberId === member.id);
    memberStats.push({
      memberId:   member.id,
      manual:     memberMetrics.reduce((sum, e) => sum + e.manualTasksCompleted, 0),
      automation: memberMetrics.reduce((sum, e) => sum + e.automationScriptsWritten, 0),
    });
  }

  applyProgressBars(gridEl, memberStats);
}

async function init() {
  const path = window.location.pathname;

  try {
    const data = await loadAllData();
    document.title = `${data.config.teamName} — Dashboard`;

    if (path.includes('leaderboard.html')) {
      document.title = `Leaderboard — ${data.config.teamName}`;
      initLeaderboardPage(data);
    } else if (path.includes('member.html')) {
      const params = new URLSearchParams(window.location.search);
      const memberId = params.get('id');
      if (!memberId) {
        const mainEl = document.querySelector('main');
        if (mainEl) mainEl.innerHTML = `
          <div class="container">
            <div class="error-state">
              <p class="error-state__title">No member specified</p>
              <p class="error-state__message">Open a member profile from the home page or leaderboard.</p>
            </div>
          </div>`;
        return;
      }
      const containerEl = document.getElementById('member-content');
      if (containerEl) renderMemberPage(containerEl, memberId, data);
    } else if (path.includes('sprint.html')) {
      document.title = `Sprint View — ${data.config.teamName}`;
      initSprintPage(data);
    } else {
      initIndexPage(data);
    }
  } catch (err) {
    showPageError(err.message);
  }
}

init();
