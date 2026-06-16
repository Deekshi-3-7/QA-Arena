import { getAvatarPath } from './data.js';

export function buildMemberCard(member, metrics, bugs, initiatives, sprintId = null) {
  const memberMetrics     = metrics.filter(e => e.memberId === member.id && (sprintId === null || e.sprintId === sprintId));
  const memberBugs        = bugs.filter(e => e.memberId === member.id && (sprintId === null || e.sprintId === sprintId));
  const memberInitiatives = initiatives.filter(e => e.memberId === member.id && (sprintId === null || e.sprintId === sprintId));

  const manual     = memberMetrics.reduce((sum, e) => sum + e.manualTasksCompleted, 0);
  const automation = memberMetrics.reduce((sum, e) => sum + e.automationScriptsWritten, 0);
  const bugCount   = memberBugs.length;
  const initCount  = memberInitiatives.length;

  const projectMap = {};
  for (const entry of memberMetrics) {
    if (!projectMap[entry.projectName]) {
      projectMap[entry.projectName] = { manual: 0, automation: 0 };
    }
    projectMap[entry.projectName].manual     += entry.manualTasksCompleted;
    projectMap[entry.projectName].automation += entry.automationScriptsWritten;
  }

  const initials  = member.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  const avatarSrc = getAvatarPath(member.avatarFile);

  const projectEntries = Object.entries(projectMap);
  const projectHTML = projectEntries.length > 0
    ? `<div class="project-breakdown">
        <h4 class="breakdown-heading">By Project</h4>
        <ul class="project-list">
          ${projectEntries.map(([name, counts]) => `
            <li class="project-row">
              <span class="project-name">${name}</span>
              <span class="project-counts">${counts.manual} manual · ${counts.automation} scripts</span>
            </li>`).join('')}
        </ul>
      </div>`
    : '';

  const card = document.createElement('article');
  card.className = 'member-card';
  card.dataset.memberId = member.id;

  card.innerHTML = `
    <div class="card-header">
      <div class="avatar-wrap">
        <img class="avatar-img" src="${avatarSrc}" alt="${member.name} avatar">
        <div class="avatar-fallback">${initials}</div>
      </div>
      <div class="card-identity">
        <h3 class="member-name">${member.name}</h3>
        <span class="member-designation">${member.designation}</span>
      </div>
    </div>
    <div class="stat-grid">
      <div class="stat-block">
        <span class="stat-label">Manual Tasks</span>
        <span class="stat-value">${manual}</span>
        <div class="bar-track"><div class="bar-fill" data-metric="manual"></div></div>
      </div>
      <div class="stat-block">
        <span class="stat-label">Automation Scripts</span>
        <span class="stat-value">${automation}</span>
        <div class="bar-track"><div class="bar-fill" data-metric="automation"></div></div>
      </div>
      <div class="stat-block">
        <span class="stat-label">Production Bugs</span>
        <span class="stat-value stat-value--danger">${bugCount}</span>
      </div>
      <div class="stat-block">
        <span class="stat-label">Initiatives</span>
        <span class="stat-value">${initCount}</span>
      </div>
    </div>
    ${projectHTML}
  `;

  card.querySelector('.avatar-img').addEventListener('error', function () {
    this.classList.add('img-error');
  });

  return card;
}

export function applyProgressBars(containerEl, memberStats) {
  const maxManual     = Math.max(0, ...memberStats.map(s => s.manual));
  const maxAutomation = Math.max(0, ...memberStats.map(s => s.automation));

  for (const stats of memberStats) {
    const card = containerEl.querySelector(`[data-member-id="${stats.memberId}"]`);
    if (!card) continue;

    const manualBar     = card.querySelector('[data-metric="manual"]');
    const automationBar = card.querySelector('[data-metric="automation"]');

    if (manualBar) {
      const pct = maxManual > 0 ? ((stats.manual / maxManual) * 100).toFixed(1) : '0';
      manualBar.style.setProperty('--bar-fill', `${pct}%`);
    }

    if (automationBar) {
      const pct = maxAutomation > 0 ? ((stats.automation / maxAutomation) * 100).toFixed(1) : '0';
      automationBar.style.setProperty('--bar-fill', `${pct}%`);
    }
  }
}
