const screens = {
  home: {
    title: 'Find something to play',
    description: 'Browse suggested playlists and recommended tracks, or jump back to your liked songs.',
    caption: 'Home screen',
    alt: 'Vybe Home screen showing suggested playlists and recommended tracks',
  },
  search: {
    title: 'Go straight to the track',
    description: 'Search for a song or artist and browse matching tracks from one screen.',
    caption: 'Search screen',
    alt: 'Vybe Search screen showing matching songs and their durations',
  },
  lyrics: {
    title: 'Sing along in time',
    description: 'Follow synced lyrics while a song plays, adjust their timing, or import a local lyrics file.',
    caption: 'Lyrics screen',
    alt: 'Vybe lyrics screen highlighting the current line above playback controls',
  },
  library: {
    title: 'Keep the songs you love',
    description: 'Save favorites to Liked songs, organize your playlists, and download music for offline listening.',
    caption: 'Liked songs screen',
    alt: 'Vybe Liked songs screen with a heart cover and its empty-library message',
  },
};

const buttons = document.querySelectorAll('.preview-option');
const previewImage = document.querySelector('#screen-image');

for (const button of buttons) {
  button.addEventListener('click', () => {
    const key = button.dataset.screen;
    const screen = screens[key];
    if (!screen || button.getAttribute('aria-pressed') === 'true') return;

    for (const option of buttons) {
      const selected = option === button;
      option.setAttribute('aria-pressed', String(selected));
      option.classList.toggle('is-selected', selected);
    }

    previewImage.alt = screen.alt;
    previewImage.src = `assets/${key}.webp`;
    document.querySelector('#screen-title').textContent = screen.title;
    document.querySelector('#screen-description').textContent = screen.description;
    document.querySelector('#screen-caption').textContent = screen.caption;
  });
}


// GitHub counts main APK downloads, including repeat downloads and updates.
async function showDownloadStats() {
  const stats = document.querySelector('#download-stats');
  const count = document.querySelector('#download-count');
  if (!stats || !count) return;

  try {
    const response = await fetch('/api/downloads', { signal: AbortSignal.timeout(12000) });
    if (!response.ok) return;
    const data = await response.json();
    if (!Number.isSafeInteger(data.downloads) || data.downloads < 0) return;
    count.textContent = new Intl.NumberFormat('en-US').format(data.downloads);
    stats.hidden = false;
  } catch {
    // Leave the counter hidden rather than presenting a fabricated count.
  }
}

showDownloadStats();

async function showInstallationStats() {
  const section = document.querySelector('#installation-stats');
  if (!section) return;
  try {
    const response = await fetch('/api/app-stats', { signal: AbortSignal.timeout(10000) });
    if (!response.ok) return;
    const data = await response.json();
    if (!Number.isSafeInteger(data.trackedInstallations) || data.trackedInstallations < 0 ||
        !Number.isSafeInteger(data.activeInstallations) || data.activeInstallations < 0 ||
        data.activeInstallations > data.trackedInstallations || data.activeWindowDays !== 30) return;
    const asOf = new Date(data.asOf);
    if (!Number.isFinite(asOf.getTime())) return;
    const format = new Intl.NumberFormat('en-US');
    const rows = data.versions.sort((a, b) =>
      (b.version || '').localeCompare(a.version || '', 'en', { numeric: true })).map(item => {
      const row = document.createElement('tr');
      const label = document.createElement('th');
      label.scope = 'row';
      label.textContent = item.version || 'Unreported';
      row.append(label);
      for (const value of [item.activeInstallations, item.freshInstalls, item.upgrades, item.unknown]) {
        row.insertCell().textContent = format.format(value);
      }
      return row;
    });
    if (!rows.length) {
      const empty = document.createElement('tr');
      const cell = empty.insertCell();
      cell.colSpan = 5;
      cell.textContent = 'Waiting for the first opted-in report.';
      rows.push(empty);
    }
    document.querySelector('#version-counts').replaceChildren(...rows);
    document.querySelector('#tracked-installations').textContent = format.format(data.trackedInstallations);
    document.querySelector('#active-installations').textContent = format.format(data.activeInstallations);
    document.querySelector('#installation-stats-updated').textContent = `Updated ${asOf.toLocaleString()}`;
    section.hidden = false;
  } catch {
    // Never substitute APK downloads or sample data for measured installations.
  }
}

showInstallationStats();

setInterval(() => { if (!document.hidden) showInstallationStats(); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) showInstallationStats(); });
