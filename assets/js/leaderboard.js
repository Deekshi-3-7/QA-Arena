import { getAvatarPath } from './data.js';

export function computeRankedMembers(members, metrics, initiatives, sprintId = null) {
  const scored = members.map(member => {
    const memberMetrics = metrics.filter(e =>
      e.memberId === member.id && (sprintId === null || e.sprintId === sprintId)
    );
    const memberInitiatives = initiatives.filter(e =>
      e.memberId === member.id && (sprintId === null || e.sprintId === sprintId)
    );

    const manual     = memberMetrics.reduce((sum, e) => sum + e.manualTasksCompleted, 0);
    const automation = memberMetrics.reduce((sum, e) => sum + e.automationScriptsWritten, 0);
    const initCount  = memberInitiatives.length;
    const composite  = manual + automation + initCount;

    return { member, manual, automation, initiatives: initCount, composite };
  });

  scored.sort((a, b) => {
    if (b.composite !== a.composite) return b.composite - a.composite;
    if (b.initiatives !== a.initiatives) return b.initiatives - a.initiatives;
    return a.member.name.localeCompare(b.member.name);
  });

  let currentRank = 1;
  return scored.map((item, index) => {
    if (index > 0 && item.composite !== scored[index - 1].composite) {
      currentRank = index + 1;
    }
    return { ...item, rank: currentRank };
  });
}

export function renderLeaderboard(containerEl, rankedMembers) {
  containerEl.innerHTML = '';

  const list = document.createElement('div');
  list.className = 'leaderboard-list';

  const isInPages = window.location.pathname.includes('/pages/');

  for (const { member, manual, automation, initiatives, composite, rank } of rankedMembers) {
    const initials  = member.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    const avatarSrc = getAvatarPath(member.avatarFile);
    const rankClass = rank <= 3 ? ` rank-badge--${rank}` : '';
    const profileHref = isInPages
      ? `member.html?id=${member.id}`
      : `pages/member.html?id=${member.id}`;

    const row = document.createElement('a');
    row.className = 'leaderboard-row';
    row.href = profileHref;
    row.innerHTML = `
      <div class="rank-badge${rankClass}">${rank}</div>
      <img class="leaderboard-avatar" src="${avatarSrc}" alt="${member.name} avatar">
      <div class="leaderboard-avatar-fallback">${initials}</div>
      <div class="leaderboard-identity">
        <div class="leaderboard-name">${member.name}</div>
        <div class="leaderboard-designation">${member.designation}</div>
      </div>
      <div class="leaderboard-stats">
        <div class="leaderboard-stat">
          <span class="leaderboard-stat__label">Manual</span>
          <span class="leaderboard-stat__value">${manual}</span>
        </div>
        <div class="leaderboard-stat">
          <span class="leaderboard-stat__label">Scripts</span>
          <span class="leaderboard-stat__value">${automation}</span>
        </div>
        <div class="leaderboard-stat">
          <span class="leaderboard-stat__label">Initiatives</span>
          <span class="leaderboard-stat__value">${initiatives}</span>
        </div>
      </div>
      <div class="composite-score">${composite}</div>
    `;

    row.querySelector('.leaderboard-avatar').addEventListener('error', function () {
      this.classList.add('img-error');
    });

    list.appendChild(row);
  }

  containerEl.appendChild(list);
}

export function initLeaderboardPage(data) {
  const { members, metrics, bugs, initiatives, sprints } = data;

  const eligibleSprintIds = new Set([
    ...metrics.map(e => e.sprintId),
    ...bugs.map(e => e.sprintId),
    ...initiatives.map(e => e.sprintId),
  ]);

  const eligibleSprints = sprints
    .filter(s => s.status !== 'upcoming' && eligibleSprintIds.has(s.id))
    .sort((a, b) => b.endDate.localeCompare(a.endDate));

  const activeSprint = eligibleSprints.find(s => s.status === 'active');
  let selectedSprintId = activeSprint ? activeSprint.id : (eligibleSprints[0] ? eligibleSprints[0].id : null);

  let activeView = 'alltime';

  const toggleAllTime  = document.getElementById('toggle-alltime');
  const toggleSprint   = document.getElementById('toggle-sprint');
  const sprintSelector = document.getElementById('sprint-selector');
  const listEl         = document.getElementById('leaderboard-list');

  if (!toggleAllTime || !toggleSprint || !sprintSelector || !listEl) return;

  eligibleSprints.forEach(sprint => {
    const opt = document.createElement('option');
    opt.value = sprint.id;
    opt.textContent = sprint.name;
    if (sprint.id === selectedSprintId) opt.selected = true;
    sprintSelector.appendChild(opt);
  });

  function render() {
    const sprintId = activeView === 'sprint' ? selectedSprintId : null;
    const ranked = computeRankedMembers(members, metrics, initiatives, sprintId);
    renderLeaderboard(listEl, ranked);
  }

  toggleAllTime.addEventListener('click', () => {
    activeView = 'alltime';
    toggleAllTime.classList.add('toggle-btn--active');
    toggleSprint.classList.remove('toggle-btn--active');
    sprintSelector.hidden = true;
    render();
  });

  toggleSprint.addEventListener('click', () => {
    if (eligibleSprints.length === 0) return;
    activeView = 'sprint';
    toggleSprint.classList.add('toggle-btn--active');
    toggleAllTime.classList.remove('toggle-btn--active');
    sprintSelector.hidden = false;
    render();
  });

  sprintSelector.addEventListener('change', () => {
    selectedSprintId = sprintSelector.value;
    render();
  });

  render();
}
