import {
  TYPE_META,
  analyzeCommits,
  commitImpact,
  hashString,
  interpretationFor,
  parseGitLog,
  seededRandom
} from './core.js';
import { DEMO_COMMITS } from './demo-data.js';

const STORAGE_KEY = 'gitcommit-moodboard:v1';
const $ = (selector) => document.querySelector(selector);

const elements = {
  sourceName: $('#sourceName'),
  sourceMeta: $('#sourceMeta'),
  status: $('#status'),
  headline: $('#headline'),
  summary: $('#summary'),
  palette: $('#palette'),
  scores: $('#scores'),
  statsGrid: $('#statsGrid'),
  dominantMood: $('#dominantMood'),
  filters: $('#filters'),
  board: $('#board'),
  boardCount: $('#boardCount'),
  emptyState: $('#emptyState'),
  searchInput: $('#searchInput'),
  sortSelect: $('#sortSelect'),
  pinnedOnlyButton: $('#pinnedOnlyButton'),
  privacyButton: $('#privacyButton'),
  dialog: $('#commitDialog'),
  dialogContent: $('#dialogContent'),
  toast: $('#toast')
};

const state = {
  source: 'Projet de démonstration',
  sourceMeta: '16 commits fictifs pour découvrir l’outil',
  commits: DEMO_COMMITS,
  analysis: null,
  activeType: 'all',
  search: '',
  sort: 'recent',
  pinnedOnly: false,
  privacyMode: false,
  pinned: new Set(),
  seed: 7,
  shuffled: false
};

let toastTimer;

function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function formatDate(value) {
  if (!value) return 'Date inconnue';
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(new Date(value));
}

function formatNumber(value) {
  return new Intl.NumberFormat('fr-FR').format(value || 0);
}

function authorLabel(author) {
  if (!state.privacyMode) return author;
  const index = state.analysis?.authors.indexOf(author) ?? -1;
  return index <= 0 ? 'Utilisateur' : `Auteur ${index + 1}`;
}

function displaySource() {
  return state.privacyMode ? 'Projet importé' : state.source;
}

function syncPrivacyButton() {
  elements.privacyButton.setAttribute('aria-pressed', String(state.privacyMode));
}

function setStatus(message = '', success = false) {
  elements.status.textContent = message;
  elements.status.classList.toggle('success', success);
}

function toast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => elements.toast.classList.remove('show'), 2600);
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      source: state.source,
      sourceMeta: state.sourceMeta,
      commits: state.commits,
      pinned: [...state.pinned],
      privacyMode: state.privacyMode,
      seed: state.seed,
      repoPath: $('#repoPath').value,
      githubRepo: $('#githubRepo').value
    }));
  } catch {
    // Le moodboard reste utilisable si le navigateur refuse le stockage local.
  }
}

function restoreState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (!saved?.commits?.length) return;
    state.source = saved.source || state.source;
    state.sourceMeta = saved.sourceMeta || state.sourceMeta;
    state.commits = saved.commits;
    state.pinned = new Set(saved.pinned || []);
    state.privacyMode = Boolean(saved.privacyMode);
    state.seed = Number(saved.seed) || state.seed;
    $('#repoPath').value = saved.repoPath || '';
    $('#githubRepo').value = saved.githubRepo || '';
  } catch {
    localStorage.removeItem(STORAGE_KEY);
  }
}

function setDataset(source, sourceMeta, commits, message) {
  if (!commits?.length) throw new Error('Aucun commit exploitable n’a été trouvé.');
  state.source = source;
  state.sourceMeta = sourceMeta;
  state.commits = commits;
  state.activeType = 'all';
  state.search = '';
  state.pinnedOnly = false;
  state.shuffled = false;
  elements.searchInput.value = '';
  elements.pinnedOnlyButton.setAttribute('aria-pressed', 'false');
  render();
  saveState();
  if (message) {
    setStatus(message, true);
    toast(message);
  }
}

function renderPortrait() {
  const analysis = state.analysis;
  elements.sourceName.textContent = state.source;
  elements.sourceMeta.textContent = state.sourceMeta;
  elements.headline.textContent = analysis.headline;
  elements.summary.textContent = analysis.summary;
  elements.dominantMood.textContent = analysis.dominantMood;

  elements.palette.innerHTML = analysis.palette.map((color) => `
    <button class="swatch" type="button" data-color="${color}" style="background:${color};color:${isLight(color) ? '#15130f' : '#fff'}" title="Copier ${color}">
      ${color}
    </button>
  `).join('');
  elements.palette.querySelectorAll('.swatch').forEach((swatch) => {
    swatch.addEventListener('click', () => copyText(swatch.dataset.color, `${swatch.dataset.color} copié.`));
  });

  const scoreLabels = [
    ['energy', 'Énergie'],
    ['focus', 'Focus'],
    ['chaos', 'Chaos'],
    ['positivity', 'Positivité']
  ];
  elements.scores.innerHTML = scoreLabels.map(([key, label]) => `
    <div class="score-row">
      <span>${label}</span>
      <div class="meter" aria-label="${label} : ${analysis.scores[key]} sur 100"><i style="width:${analysis.scores[key]}%"></i></div>
      <strong>${analysis.scores[key]}</strong>
    </div>
  `).join('');

  const period = analysis.period.start
    ? `${formatDate(analysis.period.start)} → ${formatDate(analysis.period.end)}`
    : 'Période inconnue';
  const stats = [
    [formatNumber(analysis.total), 'commits analysés'],
    [formatNumber(analysis.authors.length), analysis.authors.length > 1 ? 'auteurs' : 'auteur'],
    [`${analysis.period.commitsPerDay}`, 'commit / jour en moyenne'],
    [analysis.rhythm.peakHour === null ? '—' : `${analysis.rhythm.peakHour} h`, 'heure la plus active'],
    [`+${formatNumber(analysis.insertions)}`, 'lignes ajoutées connues'],
    [`−${formatNumber(analysis.deletions)}`, 'lignes supprimées connues'],
    [`${analysis.rhythm.nightPercent} %`, 'commits de nuit'],
    [period, 'période couverte']
  ];
  elements.statsGrid.innerHTML = stats.map(([value, label]) => `
    <div class="stat"><strong>${escapeHtml(value)}</strong><span>${escapeHtml(label)}</span></div>
  `).join('');
}

function isLight(hex) {
  const value = hex.replace('#', '');
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 165;
}

function renderFilters() {
  const entries = Object.entries(state.analysis.counts).sort((a, b) => b[1] - a[1]);
  const chips = [
    `<button class="filter-chip ${state.activeType === 'all' ? 'active' : ''}" data-type="all" type="button" style="--chip:#15130f"><i></i>Tout <small>${state.analysis.total}</small></button>`,
    ...entries.map(([type, count]) => `
      <button class="filter-chip ${state.activeType === type ? 'active' : ''}" data-type="${type}" type="button" style="--chip:${TYPE_META[type].color}">
        <i></i>${TYPE_META[type].label} <small>${count}</small>
      </button>
    `)
  ];
  elements.filters.innerHTML = chips.join('');
  elements.filters.querySelectorAll('.filter-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      state.activeType = chip.dataset.type;
      renderFilters();
      renderBoard();
    });
  });
}

function visibleCommits() {
  const query = state.search.trim().toLowerCase();
  let commits = state.analysis.commits.filter((commit) => {
    if (state.activeType !== 'all' && commit.type !== state.activeType) return false;
    if (state.pinnedOnly && !state.pinned.has(commit.id)) return false;
    if (!query) return true;
    return [commit.message, authorLabel(commit.author), commit.shortHash, commit.mood, TYPE_META[commit.type].label]
      .join(' ')
      .toLowerCase()
      .includes(query);
  });

  const impactWeight = { small: 1, medium: 2, large: 3, xl: 4 };
  commits = [...commits];
  if (state.shuffled) {
    const random = seededRandom(state.seed * 7919);
    commits.sort(() => random() - .5);
  } else if (state.sort === 'recent') {
    commits.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
  } else if (state.sort === 'oldest') {
    commits.sort((a, b) => new Date(a.date || 0) - new Date(b.date || 0));
  } else if (state.sort === 'impact') {
    commits.sort((a, b) => impactWeight[commitImpact(b)] - impactWeight[commitImpact(a)] || (b.insertions + b.deletions) - (a.insertions + a.deletions));
  } else if (state.sort === 'author') {
    commits.sort((a, b) => a.author.localeCompare(b.author, 'fr') || new Date(b.date || 0) - new Date(a.date || 0));
  }

  // Les épinglés restent en tête, sauf quand l’utilisateur demande explicitement un mélange.
  if (!state.shuffled) {
    commits.sort((a, b) => Number(state.pinned.has(b.id)) - Number(state.pinned.has(a.id)));
  }
  return commits;
}

function cardHtml(commit) {
  const meta = TYPE_META[commit.type];
  const random = seededRandom(hashString(commit.id) + state.seed);
  const tilt = ((random() * 2.4) - 1.2).toFixed(2);
  const impact = commitImpact(commit);
  const heights = { small: 150, medium: 190, large: 235, xl: 285 };
  const pinned = state.pinned.has(commit.id);
  const stats = [];
  if (commit.files) stats.push(`${commit.files} fichier${commit.files > 1 ? 's' : ''}`);
  if (commit.insertions || commit.deletions) stats.push(`+${formatNumber(commit.insertions)} / −${formatNumber(commit.deletions)}`);
  stats.push(meta.mood);

  return `
    <article class="commit-card" data-id="${escapeHtml(commit.id)}"
      style="--tilt:${tilt}deg;--card-bg:#fffaf0;--card-fg:#15130f;--card-color:${meta.color};--card-accent:${meta.accent};--card-deep:#15130f;--art-height:${heights[impact]}px;--orb-x:${20 + random() * 65}%;--orb-y:${15 + random() * 55}%">
      <button class="pin-button ${pinned ? 'pinned' : ''}" type="button" data-pin="${escapeHtml(commit.id)}" aria-label="${pinned ? 'Retirer l’épingle' : 'Épingler'} du commit ${escapeHtml(commit.shortHash)}" aria-pressed="${pinned}">${pinned ? '📌' : '📍'}</button>
      <div class="card-art">
        <span class="card-symbol" aria-hidden="true">${meta.symbol}</span>
        <div class="card-hash">${escapeHtml(commit.shortHash)}</div>
        <span class="card-type">${meta.label}</span>
      </div>
      <div class="card-body">
        <h3>${escapeHtml(commit.title)}</h3>
        <div class="card-meta"><span>${escapeHtml(authorLabel(commit.author))}</span><time>${formatDate(commit.date)}</time></div>
        <div class="card-stats">${stats.map((stat) => `<span>${escapeHtml(stat)}</span>`).join('')}</div>
        <p class="card-mood">${escapeHtml(interpretationFor(commit).split(' — ')[0])}</p>
        <button class="card-open" type="button">Lire la carte →</button>
      </div>
    </article>
  `;
}

function renderBoard() {
  const commits = visibleCommits();
  elements.board.innerHTML = commits.map(cardHtml).join('');
  elements.emptyState.hidden = commits.length > 0;
  elements.board.hidden = commits.length === 0;
  elements.boardCount.textContent = `${commits.length} carte${commits.length > 1 ? 's' : ''} affichée${commits.length > 1 ? 's' : ''} sur ${state.analysis.total}. Clique sur une carte pour la lire en grand.`;

  elements.board.querySelectorAll('.commit-card').forEach((card) => {
    const commit = state.analysis.commits.find((item) => item.id === card.dataset.id);
    card.addEventListener('click', () => openCommit(commit));
  });
  elements.board.querySelectorAll('[data-pin]').forEach((button) => {
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      const id = button.dataset.pin;
      if (state.pinned.has(id)) state.pinned.delete(id);
      else state.pinned.add(id);
      saveState();
      renderBoard();
      toast(state.pinned.has(id) ? 'Commit épinglé en tête de planche.' : 'Épingle retirée.');
    });
  });
}

function render() {
  state.analysis = analyzeCommits(state.commits, state.seed);
  renderPortrait();
  renderFilters();
  renderBoard();
}

function openCommit(commit) {
  if (!commit) return;
  const meta = TYPE_META[commit.type];
  elements.dialogContent.innerHTML = `
    <div class="dialog-art" style="--dialog-color:${meta.color}">
      <p class="eyebrow light">${meta.label} · ${meta.mood}</p>
      <div class="hash">${escapeHtml(commit.shortHash)}</div>
    </div>
    <div class="dialog-body">
      <h2>${escapeHtml(commit.title)}</h2>
      <p>${escapeHtml(interpretationFor(commit))}</p>
      ${commit.body ? `<p>${escapeHtml(commit.body).replaceAll('\n', '<br>')}</p>` : ''}
      <div class="dialog-grid">
        <div><span>Auteur</span><strong>${escapeHtml(authorLabel(commit.author))}</strong></div>
        <div><span>Date</span><strong>${formatDate(commit.date)}</strong></div>
        <div><span>Fichiers</span><strong>${commit.files || 'Non renseigné'}</strong></div>
        <div><span>Lignes</span><strong>+${formatNumber(commit.insertions)} / −${formatNumber(commit.deletions)}</strong></div>
      </div>
      <div class="dialog-actions">
        <button class="button dark" type="button" data-copy-hash>Copier le hash</button>
        <button class="button ghost" type="button" data-copy-message>Copier le message</button>
        ${commit.url ? `<a class="button ghost" href="${escapeHtml(commit.url)}" target="_blank" rel="noreferrer">Voir sur GitHub</a>` : ''}
      </div>
    </div>
  `;
  elements.dialogContent.querySelector('[data-copy-hash]').addEventListener('click', () => copyText(commit.hash || commit.shortHash, 'Hash copié.'));
  elements.dialogContent.querySelector('[data-copy-message]').addEventListener('click', () => copyText(commit.message, 'Message copié.'));
  if (!elements.dialog.open) elements.dialog.showModal();
}

async function copyText(text, message) {
  try {
    await navigator.clipboard.writeText(text);
    toast(message);
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    document.body.append(area);
    area.select();
    document.execCommand('copy');
    area.remove();
    toast(message);
  }
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeFilename(value) {
  return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'gitcommit-moodboard';
}

function exportJson() {
  const payload = {
    exportedAt: new Date().toISOString(),
    source: displaySource(),
    headline: state.analysis.headline,
    summary: state.analysis.summary,
    dominantMood: state.analysis.dominantMood,
    palette: state.analysis.palette,
    scores: state.analysis.scores,
    counts: state.analysis.counts,
    commits: state.privacyMode
      ? state.analysis.commits.map((commit) => ({ ...commit, author: authorLabel(commit.author), email: '', url: '' }))
      : state.analysis.commits
  };
  downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), `${safeFilename(displaySource())}-moodboard.json`);
  toast('Analyse JSON téléchargée.');
}

function wrapCanvasText(context, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (context.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) break;
    } else {
      line = test;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  lines.slice(0, maxLines).forEach((item, index) => context.fillText(item, x, y + index * lineHeight));
  return lines.length;
}

function roundedRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}

function exportPng() {
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 1100;
  const context = canvas.getContext('2d');
  const analysis = state.analysis;

  context.fillStyle = '#f4efe4';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#15130f';
  context.font = '900 54px Inter, Arial, sans-serif';
  context.fillText('GitCommit Moodboard', 70, 92);
  context.font = '700 28px Inter, Arial, sans-serif';
  context.fillStyle = '#6d675d';
  context.fillText(displaySource().slice(0, 72), 72, 138);

  roundedRect(context, 70, 180, 700, 300, 34);
  context.fillStyle = '#15130f';
  context.fill();
  context.fillStyle = '#f0abfc';
  context.font = '900 22px Inter, Arial, sans-serif';
  context.fillText('PORTRAIT DU PROJET', 110, 238);
  context.fillStyle = '#ffffff';
  context.font = '900 58px Inter, Arial, sans-serif';
  wrapCanvasText(context, analysis.headline, 110, 312, 610, 62, 2);
  context.font = '500 27px Inter, Arial, sans-serif';
  context.fillStyle = 'rgba(255,255,255,.78)';
  wrapCanvasText(context, analysis.summary, 110, 414, 610, 36, 2);

  const paletteX = 820;
  context.fillStyle = '#15130f';
  context.font = '900 24px Inter, Arial, sans-serif';
  context.fillText('PALETTE', paletteX, 212);
  analysis.palette.forEach((color, index) => {
    const x = paletteX + (index % 3) * 235;
    const y = 238 + Math.floor(index / 3) * 130;
    roundedRect(context, x, y, 210, 105, 24);
    context.fillStyle = color;
    context.fill();
    context.fillStyle = isLight(color) ? '#15130f' : '#ffffff';
    context.font = '900 22px Inter, Arial, sans-serif';
    context.fillText(color.toUpperCase(), x + 22, y + 76);
  });

  context.fillStyle = '#15130f';
  context.font = '900 30px Inter, Arial, sans-serif';
  context.fillText(`${analysis.total} commits · ${analysis.dominantMood} · Énergie ${analysis.scores.energy}/100 · Chaos ${analysis.scores.chaos}/100`, 70, 555);

  const featured = [...analysis.commits]
    .sort((a, b) => Number(state.pinned.has(b.id)) - Number(state.pinned.has(a.id)) || (b.insertions + b.deletions) - (a.insertions + a.deletions))
    .slice(0, 8);
  featured.forEach((commit, index) => {
    const meta = TYPE_META[commit.type];
    const x = 70 + (index % 4) * 375;
    const y = 600 + Math.floor(index / 4) * 215;
    roundedRect(context, x, y, 345, 185, 28);
    context.fillStyle = '#fffaf0';
    context.fill();
    context.strokeStyle = '#15130f';
    context.lineWidth = 2;
    context.stroke();
    roundedRect(context, x, y, 345, 72, 28);
    context.fillStyle = meta.color;
    context.fill();
    context.fillRect(x, y + 45, 345, 27);
    context.fillStyle = '#ffffff';
    context.font = '900 34px Consolas, monospace';
    context.fillText(commit.shortHash, x + 24, y + 49);
    context.fillStyle = '#15130f';
    context.font = '850 25px Inter, Arial, sans-serif';
    wrapCanvasText(context, commit.title, x + 24, y + 112, 295, 30, 2);
    context.fillStyle = '#6d675d';
    context.font = '700 20px Inter, Arial, sans-serif';
    context.fillText(`${meta.label} · ${authorLabel(commit.author)}`.slice(0, 34), x + 24, y + 166);
  });

  canvas.toBlob((blob) => {
    if (!blob) return toast('L’export PNG a échoué dans ce navigateur.');
    downloadBlob(blob, `${safeFilename(displaySource())}-moodboard.png`);
    toast('Planche PNG téléchargée.');
  }, 'image/png');
}

async function importLocal(event) {
  event.preventDefault();
  const path = $('#repoPath').value.trim();
  const limit = Number($('#repoLimit').value);
  if (!path) return setStatus('Colle d’abord le chemin du dossier de ton dépôt Git.');
  setStatus('Lecture du dépôt local…');
  try {
    const response = await fetch('/api/repo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path, limit })
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || 'Impossible de lire ce dépôt.');
    setDataset(
      payload.source,
      `${payload.commits.length} commits lus en local${payload.branch ? ` · branche ${payload.branch}` : ''}`,
      payload.commits,
      `Planche créée depuis ${payload.source}.`
    );
  } catch (error) {
    setStatus(error.message);
  }
}

function importPaste(event) {
  event.preventDefault();
  try {
    const commits = parseGitLog($('#logInput').value);
    setDataset('Log collé manuellement', `${commits.length} commits importés depuis le texte collé`, commits, 'Log analysé et planche créée.');
  } catch (error) {
    setStatus(error.message);
  }
}

async function importGithub(event) {
  event.preventDefault();
  const raw = $('#githubRepo').value.trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');
  const [owner, repo] = raw.split('/');
  if (!owner || !repo) return setStatus('Écris le dépôt au format propriétaire/dépôt.');
  setStatus('Import des commits publics depuis GitHub…');
  try {
    const response = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits?per_page=100`, {
      headers: { Accept: 'application/vnd.github+json' }
    });
    if (response.status === 404) throw new Error('Dépôt introuvable ou privé. L’import sans clé ne lit que les dépôts publics.');
    if (response.status === 403) throw new Error('GitHub a temporairement limité les imports publics. Réessaie plus tard ou utilise le dépôt local.');
    if (!response.ok) throw new Error(`GitHub a répondu avec une erreur ${response.status}.`);
    const payload = await response.json();
    const commits = payload.map((item) => ({
      hash: item.sha,
      shortHash: item.sha.slice(0, 7),
      author: item.commit.author.name,
      email: item.commit.author.email,
      date: item.commit.author.date,
      message: item.commit.message.split('\n')[0],
      body: item.commit.message.split('\n').slice(1).join('\n').trim(),
      url: item.html_url
    }));
    setDataset(`${owner}/${repo}`, `${commits.length} commits publics importés depuis GitHub`, commits, `Planche créée depuis ${owner}/${repo}.`);
  } catch (error) {
    setStatus(error.message);
  }
}

function bindEvents() {
  document.querySelectorAll('.tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach((item) => {
        item.classList.toggle('active', item === tab);
        item.setAttribute('aria-selected', String(item === tab));
      });
      document.querySelectorAll('.panel').forEach((panel) => {
        panel.classList.toggle('active', panel.id === `${tab.dataset.tab}Panel`);
      });
      setStatus('');
    });
  });

  $('#localPanel').addEventListener('submit', importLocal);
  $('#pastePanel').addEventListener('submit', importPaste);
  $('#githubPanel').addEventListener('submit', importGithub);
  $('#demoButton').addEventListener('click', () => {
    setDataset('Projet de démonstration', '16 commits fictifs pour découvrir l’outil', DEMO_COMMITS, 'Démo rechargée.');
  });

  elements.searchInput.addEventListener('input', () => {
    state.search = elements.searchInput.value;
    renderBoard();
  });
  elements.sortSelect.addEventListener('change', () => {
    state.sort = elements.sortSelect.value;
    state.shuffled = false;
    renderBoard();
  });
  elements.pinnedOnlyButton.addEventListener('click', () => {
    state.pinnedOnly = !state.pinnedOnly;
    elements.pinnedOnlyButton.setAttribute('aria-pressed', String(state.pinnedOnly));
    renderBoard();
  });
  elements.privacyButton.addEventListener('click', () => {
    state.privacyMode = !state.privacyMode;
    syncPrivacyButton();
    saveState();
    renderBoard();
    toast(state.privacyMode ? 'Noms masqués : les auteurs deviennent Utilisateur, Auteur 2…' : 'Noms des auteurs réaffichés.');
  });
  $('#resetFiltersButton').addEventListener('click', () => {
    state.activeType = 'all';
    state.search = '';
    state.pinnedOnly = false;
    elements.searchInput.value = '';
    elements.pinnedOnlyButton.setAttribute('aria-pressed', 'false');
    renderFilters();
    renderBoard();
  });
  $('#shuffleButton').addEventListener('click', () => {
    state.seed += 1;
    state.shuffled = true;
    render();
    saveState();
    toast('Nouvelle composition générée.');
    document.querySelector('.board-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('#copyPaletteButton').addEventListener('click', () => copyText(state.analysis.palette.join(', '), 'Palette copiée.'));
  $('#exportPngButton').addEventListener('click', exportPng);
  $('#exportJsonButton').addEventListener('click', exportJson);
  $('#dialogClose').addEventListener('click', () => elements.dialog.close());
  elements.dialog.addEventListener('click', (event) => {
    const rect = elements.dialog.getBoundingClientRect();
    const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
    if (!inside) elements.dialog.close();
  });
}

restoreState();
bindEvents();
syncPrivacyButton();
render();
