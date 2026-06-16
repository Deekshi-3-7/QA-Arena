let cache = null;

export async function loadAllData() {
  if (cache !== null) return cache;

  const base = window.location.pathname.includes('/pages/') ? '../' : '';

  const filenames = [
    'config.json',
    'members.json',
    'sprints.json',
    'metrics.json',
    'bugs.json',
    'initiatives.json',
  ];

  const results = await Promise.all(
    filenames.map(name =>
      fetch(`${base}data/${name}`).then(res => {
        if (!res.ok) {
          throw new Error(`Failed to load data/${name}: ${res.status} ${res.statusText}`);
        }
        return res.json();
      })
    )
  );

  cache = {
    config:      results[0],
    members:     results[1],
    sprints:     results[2],
    metrics:     results[3],
    bugs:        results[4],
    initiatives: results[5],
  };

  return cache;
}

export function getAvatarPath(avatarFile) {
  const base = window.location.pathname.includes('/pages/') ? '../' : '';
  return `${base}assets/img/avatars/${avatarFile}`;
}
