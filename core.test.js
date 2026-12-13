import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeCommits, detectType, parseGitLog } from '../public/js/core.js';

test('détecte les types Conventional Commits et les mots-clés français', () => {
  assert.equal(detectType('feat(board): ajoute les épingles'), 'feat');
  assert.equal(detectType('fix: corrige le menu'), 'fix');
  assert.equal(detectType('Ajoute une page de profil'), 'feat');
  assert.equal(detectType('Nettoie la structure du projet'), 'refactor');
});

test('parse git log --oneline', () => {
  const commits = parseGitLog('a91f4c2 feat: ajoute la planche\nb72d91a fix: corrige le menu');
  assert.equal(commits.length, 2);
  assert.equal(commits[0].shortHash, 'a91f4c2');
  assert.equal(commits[0].type, 'feat');
  assert.equal(commits[1].type, 'fix');
});

test('parse le format avec auteur et date', () => {
  const commits = parseGitLog('a91f4c2|Utilisateur|2026-12-13|docs: explique le lancement');
  assert.equal(commits[0].author, 'Utilisateur');
  assert.equal(commits[0].date.slice(0, 10), '2026-12-13');
  assert.equal(commits[0].type, 'docs');
});

test('analyse l’humeur, la palette et les scores', () => {
  const analysis = analyzeCommits([
    { hash: 'aaaaaaa', author: 'Utilisateur', date: '2026-12-12T10:00:00Z', message: 'feat: première nouveauté', insertions: 200, deletions: 10, files: 4 },
    { hash: 'bbbbbbb', author: 'Utilisateur', date: '2026-12-13T11:00:00Z', message: 'feat: deuxième nouveauté', insertions: 150, deletions: 20, files: 3 },
    { hash: 'ccccccc', author: 'Nova', date: '2026-12-13T12:00:00Z', message: 'style: finition visuelle', insertions: 80, deletions: 30, files: 2 }
  ], 3);
  assert.equal(analysis.total, 3);
  assert.equal(analysis.dominantType, 'feat');
  assert.equal(analysis.palette.length, 6);
  assert.ok(analysis.scores.energy > 50);
  assert.equal(analysis.insertions, 430);
});

test('reste stable avec une liste vide', () => {
  const analysis = analyzeCommits([]);
  assert.equal(analysis.total, 0);
  assert.equal(analysis.palette.length, 6);
  assert.equal(analysis.dominantMood, 'Exploration');
});
