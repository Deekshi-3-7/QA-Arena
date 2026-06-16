import { buildMemberCard } from './charts.js';

export function renderMemberPage(containerEl, memberId, data) {
  const { members, sprints, metrics, bugs, initiatives } = data;

  const member = members.find(m => m.id === memberId);
  if (!member) {
    containerEl.innerHTML = `
      <div class="error-state">
        <p class="error-state__title">Member not found</p>
        <p class="error-state__message">No member with id "${memberId}" exists in the team roster.</p>
      </div>`;
    return;
  }

  document.title = `${member.name} — QA Arena`;

  const sprintMap = Object.fromEntries(sprints.map(s => [s.id, s]));

  const memberMetrics     = metrics.filter(e => e.memberId === memberId);
  const memberBugs        = bugs.filter(e => e.memberId === memberId);
  const memberInitiatives = initiatives.filter(e => e.memberId === memberId);

  const activeSprints = sprints.filter(s => s.status !== 'upcoming');
  const sprintIdsWithData = new Set([
    ...memberMetrics.map(e => e.sprintId),
    ...memberBugs.map(e => e.sprintId),
    ...memberInitiatives.map(e => e.sprintId),
  ]);

  const historySprintIds = activeSprints
    .filter(s => sprintIdsWithData.has(s.id))
    .sort((a, b) => b.endDate.localeCompare(a.endDate))
    .map(s => s.id);

  containerEl.innerHTML = '';

  /* ── All-time card ── */
  const cardSection = document.createElement('section');
  cardSection.className = 'page-section profile-card-section';
  const card = buildMemberCard(member, metrics, bugs, initiatives, null);
  cardSection.appendChild(card);

  const { manual: allManual, automation: allAutomation } = computeTotals(memberMetrics);
  const manualBar = card.querySelector('[data-metric="manual"]');
  const autoBar   = card.querySelector('[data-metric="automation"]');
  if (manualBar) manualBar.style.setProperty('--bar-fill', allManual > 0 ? '100%' : '0%');
  if (autoBar)   autoBar.style.setProperty('--bar-fill', allAutomation > 0 ? '100%' : '0%');

  containerEl.appendChild(cardSection);

  /* ── Sprint history table ── */
  const historySection = document.createElement('section');
  historySection.className = 'page-section';
  historySection.innerHTML = `<h2 class="section-heading">Sprint History</h2>`;

  if (historySprintIds.length === 0) {
    historySection.insertAdjacentHTML('beforeend', `
      <div class="zero-state">
        <p class="zero-state__message">No sprint data recorded yet.</p>
      </div>`);
  } else {
    const tableWrap = document.createElement('div');
    tableWrap.className = 'table-wrap';

    const table = document.createElement('table');
    table.className = 'sprint-history-table';
    table.innerHTML = `
      <thead>
        <tr>
          <th>Sprint</th>
          <th>Manual Tasks</th>
          <th>Automation Scripts</th>
          <th>Bugs</th>
          <th>Initiatives</th>
          <th>Velocity</th>
        </tr>
      </thead>`;

    const tbody = document.createElement('tbody');
    for (const sprintId of historySprintIds) {
      const sprint       = sprintMap[sprintId];
      const sprintMet    = memberMetrics.filter(e => e.sprintId === sprintId);
      const sprintBugs   = memberBugs.filter(e => e.sprintId === sprintId);
      const sprintInits  = memberInitiatives.filter(e => e.sprintId === sprintId);
      const { manual, automation } = computeTotals(sprintMet);
      const velocity = manual + automation;

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="sprint-name-cell">${sprint ? sprint.name : sprintId}</td>
        <td class="stat-cell">${manual}</td>
        <td class="stat-cell">${automation}</td>
        <td class="stat-cell stat-cell--danger">${sprintBugs.length}</td>
        <td class="stat-cell">${sprintInits.length}</td>
        <td class="stat-cell stat-cell--velocity">${velocity}</td>
      `;
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    tableWrap.appendChild(table);
    historySection.appendChild(tableWrap);
  }

  containerEl.appendChild(historySection);

  /* ── Full bug list ── */
  const bugsSection = document.createElement('section');
  bugsSection.className = 'page-section';
  bugsSection.innerHTML = `<h2 class="section-heading">Production Bugs</h2>`;

  if (memberBugs.length === 0) {
    bugsSection.insertAdjacentHTML('beforeend', `
      <div class="zero-state">
        <p class="zero-state__message">No production bugs recorded — keep it up!</p>
      </div>`);
  } else {
    const bugList = document.createElement('ul');
    bugList.className = 'bug-list';
    for (const bug of memberBugs) {
      const sprint = sprintMap[bug.sprintId];
      const li = document.createElement('li');
      li.className = 'bug-item';
      li.innerHTML = `
        <div class="bug-title">${bug.title}</div>
        <div class="bug-meta">
          <span class="bug-meta-tag bug-meta-tag--severity bug-meta-tag--${bug.severity.toLowerCase()}">${bug.severity}</span>
          <span class="bug-meta-tag">${sprint ? sprint.name : bug.sprintId}</span>
          ${bug.projectName ? `<span class="bug-meta-tag">${bug.projectName}</span>` : ''}
        </div>`;
      bugList.appendChild(li);
    }
    bugsSection.appendChild(bugList);
  }

  containerEl.appendChild(bugsSection);

  /* ── Full initiative list ── */
  const initSection = document.createElement('section');
  initSection.className = 'page-section';
  initSection.innerHTML = `<h2 class="section-heading">Initiatives</h2>`;

  if (memberInitiatives.length === 0) {
    initSection.insertAdjacentHTML('beforeend', `
      <div class="zero-state">
        <p class="zero-state__message">No initiatives recorded yet.</p>
      </div>`);
  } else {
    const initList = document.createElement('ul');
    initList.className = 'initiative-list';
    for (const init of memberInitiatives) {
      const sprint = sprintMap[init.sprintId];
      const li = document.createElement('li');
      li.className = 'initiative-item';
      li.innerHTML = `
        <div class="initiative-title">${init.title}</div>
        <div class="initiative-meta">
          <span class="initiative-meta-tag">${sprint ? sprint.name : init.sprintId}</span>
          ${init.description ? `<span class="initiative-description">${init.description}</span>` : ''}
        </div>`;
      initList.appendChild(li);
    }
    initSection.appendChild(initList);
  }

  containerEl.appendChild(initSection);
}

function computeTotals(memberMetrics) {
  return {
    manual:     memberMetrics.reduce((sum, e) => sum + e.manualTasksCompleted, 0),
    automation: memberMetrics.reduce((sum, e) => sum + e.automationScriptsWritten, 0),
  };
}
