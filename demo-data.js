const now = Date.now();
const daysAgo = (days, hour = 14) => {
  const date = new Date(now - days * 86400000);
  date.setHours(hour, 18, 0, 0);
  return date.toISOString();
};

export const DEMO_COMMITS = [
  { hash: 'a91f4c2e8b', author: 'Utilisateur', date: daysAgo(0, 16), message: 'feat(board): ajoute les cartes épinglées au moodboard', body: 'Les commits importants restent visibles pendant le tri.', files: 6, insertions: 284, deletions: 41 },
  { hash: 'b72d91aa10', author: 'Utilisateur', date: daysAgo(0, 11), message: 'style: transforme les commits en affiches colorées', files: 4, insertions: 196, deletions: 58 },
  { hash: 'c018fe77d2', author: 'Nova', date: daysAgo(1, 23), message: 'fix: corrige le débordement des titres très longs', files: 2, insertions: 34, deletions: 19 },
  { hash: 'd44a02bc91', author: 'Utilisateur', date: daysAgo(1, 18), message: 'feat(export): génération PNG de la planche finale', files: 5, insertions: 342, deletions: 27 },
  { hash: 'e5b8c9130f', author: 'Alex', date: daysAgo(2, 15), message: 'docs: explique comment analyser un dépôt local', files: 2, insertions: 118, deletions: 12 },
  { hash: 'f19a77d340', author: 'Utilisateur', date: daysAgo(3, 21), message: 'refactor: sépare le parseur Git du moteur d’analyse', files: 8, insertions: 411, deletions: 386 },
  { hash: '09ac31e6b8', author: 'Sam', date: daysAgo(4, 10), message: 'test: couvre les formats git log les plus courants', files: 3, insertions: 176, deletions: 8 },
  { hash: '18bd44f902', author: 'Utilisateur', date: daysAgo(5, 17), message: 'feat: palette automatique selon les types de commits', files: 4, insertions: 229, deletions: 63 },
  { hash: '27ce90a1d5', author: 'Nova', date: daysAgo(6, 9), message: 'perf: rend le filtrage instantané sur 500 commits', files: 3, insertions: 91, deletions: 74 },
  { hash: '36df18b7c4', author: 'Utilisateur', date: daysAgo(7, 20), message: 'fix: évite les doublons après un second import', files: 2, insertions: 47, deletions: 22 },
  { hash: '45e02ac913', author: 'Alex', date: daysAgo(8, 14), message: 'style(mobile): grille plus respirante sur petit écran', files: 3, insertions: 88, deletions: 51 },
  { hash: '54f19bd826', author: 'Utilisateur', date: daysAgo(9, 16), message: 'feat(github): importe un dépôt public sans clé API', files: 5, insertions: 267, deletions: 39 },
  { hash: '63a28ce935', author: 'Sam', date: daysAgo(11, 12), message: 'chore: nettoie les exemples et les noms de fichiers', files: 7, insertions: 64, deletions: 97 },
  { hash: '72b39dfa44', author: 'Utilisateur', date: daysAgo(13, 22), message: 'feat: détecte l’humeur dominante du projet', files: 6, insertions: 318, deletions: 82 },
  { hash: '81c40aeb53', author: 'Nova', date: daysAgo(15, 15), message: 'docs: ajoute les commandes PowerShell de lancement', files: 1, insertions: 73, deletions: 4 },
  { hash: '90d51bfc62', author: 'Utilisateur', date: daysAgo(18, 19), message: 'initial commit: première planche GitCommit Moodboard', files: 12, insertions: 924, deletions: 0 }
];
