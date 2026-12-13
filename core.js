export const TYPE_META = {
  feat: { label: 'Nouveauté', mood: 'Élan créatif', color: '#7c3aed', accent: '#f0abfc', symbol: '✦' },
  fix: { label: 'Correction', mood: 'Réparation', color: '#dc2626', accent: '#fdba74', symbol: '✚' },
  docs: { label: 'Documentation', mood: 'Clarté', color: '#0284c7', accent: '#bae6fd', symbol: '¶' },
  style: { label: 'Style', mood: 'Finition', color: '#db2777', accent: '#fbcfe8', symbol: '◐' },
  refactor: { label: 'Refonte', mood: 'Calme technique', color: '#0f766e', accent: '#99f6e4', symbol: '↻' },
  perf: { label: 'Performance', mood: 'Vitesse', color: '#ea580c', accent: '#fed7aa', symbol: '»' },
  test: { label: 'Test', mood: 'Confiance', color: '#16a34a', accent: '#bbf7d0', symbol: '✓' },
  build: { label: 'Build', mood: 'Structure', color: '#475569', accent: '#cbd5e1', symbol: '⬢' },
  ci: { label: 'CI/CD', mood: 'Automatisation', color: '#4f46e5', accent: '#c7d2fe', symbol: '∞' },
  chore: { label: 'Maintenance', mood: 'Rangement', color: '#a16207', accent: '#fde68a', symbol: '⌂' },
  revert: { label: 'Retour arrière', mood: 'Prudence', color: '#7f1d1d', accent: '#fecaca', symbol: '↩' },
  other: { label: 'Exploration', mood: 'Exploration', color: '#111827', accent: '#e5e7eb', symbol: '?' }
};

const KEYWORDS = [
  ['revert', /\b(revert|rollback|annule|retour arrière)\b/i],
  ['fix', /\b(fix|bug|hotfix|corrige|correction|répare|resoud|résout|patch)\b/i],
  ['feat', /\b(feat|feature|add|ajoute|nouveau|nouvelle|crée|create|implement|implémente)\b/i],
  ['docs', /\b(docs?|readme|documentation|guide|commentaire)\b/i],
  ['style', /\b(style|css|design|ui|ux|thème|theme|responsive|layout)\b/i],
  ['refactor', /\b(refactor|refonte|nettoie|cleanup|simplifie|restructure)\b/i],
  ['perf', /\b(perf|performance|optimise|optimisation|rapide|cache)\b/i],
  ['test', /\b(test|tests|spec|coverage|couverture)\b/i],
  ['ci', /\b(ci|cd|workflow|github actions|pipeline|déploiement|deploy)\b/i],
  ['build', /\b(build|deps?|dépendances|package|version|release)\b/i],
  ['chore', /\b(chore|maintenance|ménage|rangement|config|configuration)\b/i]
];

export function detectType(message = '') {
  const conventional = String(message).trim().match(/^([a-z]+)(?:\([^)]*\))?!?:/i);
  if (conventional && TYPE_META[conventional[1].toLowerCase()]) {
    return conventional[1].toLowerCase();
  }
  for (const [type, pattern] of KEYWORDS) {
    if (pattern.test(message)) return type;
  }
  return 'other';
}

export function cleanMessage(message = '') {
  return String(message)
    .replace(/^[a-z]+(?:\([^)]*\))?!?:\s*/i, '')
    .trim() || 'Commit sans message';
}

export function hashString(value = '') {
  let hash = 2166136261;
  for (const char of String(value)) {
    hash ^= char.codePointAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function seededRandom(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalizeCommit(raw, index = 0) {
  const message = String(raw.message || raw.subject || 'Commit sans message').trim();
  const hash = String(raw.hash || raw.sha || '').trim();
  const shortHash = String(raw.shortHash || (hash ? hash.slice(0, 7) : `local-${index + 1}`));
  const date = raw.date ? new Date(raw.date) : null;
  const type = raw.type && TYPE_META[raw.type] ? raw.type : detectType(message);
  return {
    id: hash || `${shortHash}-${index}-${hashString(message)}`,
    hash,
    shortHash,
    message,
    title: cleanMessage(message),
    body: String(raw.body || '').trim(),
    author: String(raw.author || 'Auteur inconnu').trim(),
    email: String(raw.email || '').trim(),
    date: date && !Number.isNaN(date.getTime()) ? date.toISOString() : null,
    type,
    mood: TYPE_META[type].mood,
    files: Number(raw.files || 0),
    insertions: Number(raw.insertions || 0),
    deletions: Number(raw.deletions || 0),
    url: raw.url || ''
  };
}

export function normalizeCommits(commits = []) {
  return commits.map((commit, index) => normalizeCommit(commit, index));
}

/**
 * Accepte notamment :
 * - git log --oneline
 * - git log --pretty=format:"%h|%an|%ad|%s" --date=short
 * - une liste de messages Conventional Commits
 */
export function parseGitLog(text = '') {
  const lines = String(text).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const commits = [];

  for (const line of lines) {
    if (line.includes('|')) {
      const parts = line.split('|').map((part) => part.trim());
      if (parts.length >= 4) {
        commits.push({
          hash: parts[0],
          author: parts[1],
          date: parts[2],
          message: parts.slice(3).join(' | ')
        });
        continue;
      }
    }

    const oneline = line.match(/^([0-9a-f]{7,40})\s+(.+)$/i);
    if (oneline) {
      commits.push({ hash: oneline[1], message: oneline[2] });
      continue;
    }

    const dated = line.match(/^(\d{4}-\d{2}-\d{2})(?:[ T]\d{2}:\d{2}(?::\d{2})?)?\s*[-–—:]\s*(.+)$/);
    if (dated) {
      commits.push({ date: dated[1], message: dated[2] });
      continue;
    }

    commits.push({ message: line });
  }

  return normalizeCommits(commits);
}

function clamp(value, min = 0, max = 100) {
  return Math.max(min, Math.min(max, Math.round(value)));
}

function hslToHex(h, s, l) {
  s /= 100;
  l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return `#${[f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`;
}

export function buildPalette(commits = [], seed = 1) {
  const counts = countByType(commits);
  const dominant = Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([type]) => type);
  const random = seededRandom(seed + hashString(commits.map((c) => c.id).join('|')));
  const baseHue = Math.floor(random() * 360);
  const palette = [];

  for (const type of dominant.slice(0, 3)) {
    palette.push(TYPE_META[type].color);
    palette.push(TYPE_META[type].accent);
  }
  while (palette.length < 6) {
    palette.push(hslToHex((baseHue + palette.length * 47) % 360, 72, palette.length % 2 ? 78 : 46));
  }
  return [...new Set(palette)].slice(0, 6);
}

export function countByType(commits = []) {
  return commits.reduce((counts, commit) => {
    counts[commit.type] = (counts[commit.type] || 0) + 1;
    return counts;
  }, {});
}

export function analyzeCommits(input = [], seed = 1) {
  const commits = normalizeCommits(input);
  const total = commits.length;
  const counts = countByType(commits);
  const authors = [...new Set(commits.map((commit) => commit.author).filter(Boolean))];
  const dates = commits.map((commit) => commit.date).filter(Boolean).map((date) => new Date(date)).sort((a, b) => a - b);
  const insertions = commits.reduce((sum, commit) => sum + commit.insertions, 0);
  const deletions = commits.reduce((sum, commit) => sum + commit.deletions, 0);
  const files = commits.reduce((sum, commit) => sum + commit.files, 0);
  const ratio = (type) => total ? (counts[type] || 0) / total : 0;

  const distinctTypes = Object.keys(counts).length;
  const dominantType = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'other';
  const periodDays = dates.length > 1 ? Math.max(1, Math.ceil((dates.at(-1) - dates[0]) / 86400000) + 1) : 1;
  const commitsPerDay = total / periodDays;
  const nightCommits = commits.filter((commit) => {
    if (!commit.date) return false;
    const hour = new Date(commit.date).getHours();
    return hour >= 22 || hour < 6;
  }).length;
  const weekendCommits = commits.filter((commit) => {
    if (!commit.date) return false;
    return [0, 6].includes(new Date(commit.date).getDay());
  }).length;
  const exclamations = commits.filter((commit) => /!|🚀|✨|🔥/.test(commit.message)).length;
  const longMessages = commits.filter((commit) => commit.message.length >= 55).length;

  const scores = {
    energy: clamp(28 + commitsPerDay * 13 + ratio('feat') * 42 + ratio('perf') * 25 + exclamations * 2),
    focus: clamp(88 - distinctTypes * 6 - ratio('other') * 28 + ratio('test') * 18 + ratio('docs') * 8),
    chaos: clamp(12 + ratio('fix') * 48 + ratio('revert') * 55 + distinctTypes * 5 + (nightCommits / Math.max(1, total)) * 24),
    positivity: clamp(48 + ratio('feat') * 34 + ratio('style') * 18 + ratio('test') * 14 - ratio('fix') * 18 - ratio('revert') * 30 + exclamations * 2)
  };

  let headline = 'Un projet qui avance par petites touches';
  let summary = 'Le rythme est régulier, avec une identité encore en train de se dessiner.';
  if (ratio('feat') >= 0.42) {
    headline = 'Phase de création intense';
    summary = 'Les nouveautés dominent : le projet cherche surtout à élargir son territoire.';
  } else if (ratio('fix') >= 0.34) {
    headline = 'Mode réparation et stabilisation';
    summary = 'Les corrections prennent le dessus : priorité à la fiabilité et au retour au calme.';
  } else if (ratio('refactor') + ratio('chore') >= 0.38) {
    headline = 'Grand rangement technique';
    summary = 'La structure est retravaillée en profondeur pour préparer la suite.';
  } else if (ratio('style') >= 0.28) {
    headline = 'La finition devient le produit';
    summary = 'Le soin visuel et l’expérience utilisateur occupent le centre du tableau.';
  } else if (scores.chaos >= 68) {
    headline = 'Chaos créatif sous contrôle';
    summary = 'Beaucoup de directions, quelques urgences, mais une énergie réelle de construction.';
  } else if (ratio('test') + ratio('docs') >= 0.34) {
    headline = 'Confiance et clarté';
    summary = 'Tests et documentation donnent au projet une base lisible et rassurante.';
  }

  const hourCounts = Array.from({ length: 24 }, () => 0);
  for (const commit of commits) {
    if (commit.date) hourCounts[new Date(commit.date).getHours()] += 1;
  }
  const peakHour = hourCounts.indexOf(Math.max(...hourCounts));

  return {
    commits,
    total,
    counts,
    authors,
    dominantType,
    dominantMood: TYPE_META[dominantType].mood,
    palette: buildPalette(commits, seed),
    scores,
    headline,
    summary,
    insertions,
    deletions,
    files,
    period: {
      start: dates[0]?.toISOString() || null,
      end: dates.at(-1)?.toISOString() || null,
      days: periodDays,
      commitsPerDay: Number(commitsPerDay.toFixed(2))
    },
    rhythm: {
      peakHour: dates.length ? peakHour : null,
      nightPercent: total ? Math.round((nightCommits / total) * 100) : 0,
      weekendPercent: total ? Math.round((weekendCommits / total) * 100) : 0,
      longMessagePercent: total ? Math.round((longMessages / total) * 100) : 0
    }
  };
}

export function commitImpact(commit) {
  const changed = commit.insertions + commit.deletions;
  if (changed >= 800 || commit.files >= 25) return 'xl';
  if (changed >= 250 || commit.files >= 10) return 'large';
  if (changed >= 60 || commit.files >= 4) return 'medium';
  return 'small';
}

export function interpretationFor(commit) {
  const meta = TYPE_META[commit.type] || TYPE_META.other;
  const impact = commitImpact(commit);
  const impactText = {
    small: 'petite touche précise',
    medium: 'changement bien visible',
    large: 'gros morceau du projet',
    xl: 'moment charnière'
  }[impact];
  return `${meta.mood} — ${impactText}. Ce commit raconte un passage du projet où l’on a choisi de ${commit.title.charAt(0).toLowerCase()}${commit.title.slice(1)}.`;
}
