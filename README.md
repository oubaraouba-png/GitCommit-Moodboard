# GitCommit Moodboard

**GitCommit Moodboard** transforme un historique Git en planche d’inspiration : cartes visuelles par commit, palette automatique, humeur dominante, rythme de travail, filtres, épingles et exports PNG/JSON.

Version **1.0.1** — application locale, zéro dépendance, aucune clé API.

## Lancer sous Windows avec PowerShell

Après avoir décompressé l’archive :

```powershell
cd $env:USERPROFILE\Downloads\gitcommit-moodboard
Test-Path .\package.json
npm start
```

Puis ouvre :

```text
http://127.0.0.1:4000
```

Aucun `npm install` n’est nécessaire. Node.js 18 ou plus récent suffit. Git doit être installé pour analyser un dépôt local.

## Trois façons d’importer

### 1. Dépôt local

Colle le chemin du dossier de ton projet, par exemple :

```text
C:\Users\utilisateur\Documents\mon-projet
```

L’application exécute uniquement des lectures `git log` et `git branch`. Elle ne modifie pas le dépôt et le serveur écoute seulement sur `127.0.0.1`.

### 2. Coller un log

Dans ton projet :

```powershell
git log --oneline -80
```

Copie le résultat dans l’onglet **Coller un log**.

Format enrichi accepté :

```powershell
git log -80 --date=short --pretty=format:"%h|%an|%ad|%s"
```

### 3. GitHub public

Écris un dépôt au format `propriétaire/dépôt`. L’import utilise l’API publique GitHub sans clé ; seuls les dépôts publics sont lisibles et GitHub peut limiter les demandes répétées.

## Fonctionnalités

- Détection des types Conventional Commits : `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
- Détection de secours par mots-clés français et anglais.
- Portrait du projet : phase de création, stabilisation, rangement technique, finition, chaos créatif…
- Scores d’énergie, focus, chaos et positivité.
- Palette de six couleurs copiable.
- Cartes dont la hauteur dépend de l’impact du commit.
- Recherche, filtres par type, tris et commits épinglés.
- Bouton **Noms masqués** : les auteurs deviennent « Utilisateur », « Auteur 2 », etc., y compris dans les exports PNG et JSON.
- Détail d’un commit avec interprétation, auteur, date, fichiers et lignes.
- Composition aléatoire reproductible avec le bouton **Mélanger**.
- Export PNG 1600 × 1100 et export JSON complet.
- Dernière planche et épingles conservées dans le navigateur.

## Publier sur GitHub sans nom personnel dans le code

Les exemples du projet utilisent uniquement **Utilisateur** et le chemin générique `C:\Users\utilisateur\Documents\mon-projet`.

Attention : GitHub affiche aussi l’auteur enregistré dans chaque commit. Avant le premier commit d’un nouveau dépôt, configure une identité générique dans ce dépôt :

```powershell
git config user.name "utilisateur"
git config user.email "ID+utilisateur@users.noreply.github.com"
```

Remplace l’adresse par l’adresse `noreply` fournie dans les réglages e-mail de ton compte GitHub. Cette configuration ne réécrit pas les anciens commits : si un dépôt contient déjà ton nom dans son historique, il faut créer un dépôt neuf ou réécrire l’historique avant de le publier. Le nom du compte GitHub propriétaire du dépôt reste visible sur GitHub.

## Tester

```powershell
npm test
```

## Structure

```text
gitcommit-moodboard/
├── package.json
├── server.js
├── public/
│   ├── index.html
│   ├── css/
│   │   └── styles.css
│   └── js/
│       ├── app.js
│       ├── core.js
│       └── demo-data.js
└── tests/
    └── core.test.js
```

## Limites connues

- L’import GitHub sans clé est limité aux dépôts publics et aux quotas anonymes de GitHub.
- Les lignes ajoutées/supprimées sont connues pour un dépôt local, mais pas pour un simple `git log --oneline` collé ni pour l’import GitHub de base.
- L’analyse d’humeur est une interprétation créative fondée sur les types, dates et volumes de commits, pas une mesure psychologique.
