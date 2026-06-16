import { buildMemberCard, applyProgressBars } from './charts.js';

export function initSprintPage(data) {
  const { members, sprints, metrics, bugs, initiatives } = data;

  const eligibleSprintIds = new Set([
    ...metrics.map(e => e.sprintId),
    ...bugs.map(e => e.sprintId),
    ...initiatives.map(e => e.sprintId),
  ]);

  const eligibleSprints = sprints
    .filter(s => s.status !== 'upcoming' && eligibleSprintIds.has(s.id))
    .sort((a, b) => b.endDate.localeCompare(a.endDate));

  const selectorEl  = document.getElementById('sprint-selector');
  const gridEl      = document.getElementById('sprint-cards-grid');
  const noSprintsEl = document.getElementById('no-sprints-message');

  if (!selectorEl || !gridEl) return;

  if (eligibleSprints.length === 0) {
    selectorEl.hidden = true;
    if (noSprintsEl) noSprintsEl.hidden = false;
    return;
  }

  if (noSprintsEl) noSprintsEl.hidden = true;

  const activeSprint = eligibleSprints.find(s => s.status === 'active');
  const defaultSprint = activeSprint || eligibleSprints[0];

  eligibleSprints.forEach(sprint => {
    const opt = document.createElement('option');
    opt.value = sprint.id;
    opt.textContent = sprint.name;
    if (sprint.id === defaultSprint.id) opt.selected = true;
    selectorEl.appendChild(opt);
  });

  function renderSprint(sprintId) {
    gridEl.innerHTML = '';

    const memberStats = [];

    for (const member of members) {
      const card = buildMemberCard(member, metrics, bugs, initiatives, sprintId);
      gridEl.appendChild(card);

      const sprintMetrics = metrics.filter(e => e.memberId === member.id && e.sprintId === sprintId);
      memberStats.push({
        memberId:   member.id,
        manual:     sprintMetrics.reduce((sum, e) => sum + e.manualTasksCompleted, 0),
        automation: sprintMetrics.reduce((sum, e) => sum + e.automationScriptsWritten, 0),
      });
    }

    applyProgressBars(gridEl, memberStats);
  }

  renderSprint(defaultSprint.id);

  selectorEl.addEventListener('change', () => {
    renderSprint(selectorEl.value);
  });
}
