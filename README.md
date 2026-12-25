# TechnoHub — Technologie Cycle 4 & Annales DNB

Portail pédagogique monofichier pour l'enseignement de Technologie Cycle 4 (Programme BO 2024) et la préparation au DNB. Il rassemble des fiches de connaissances, des ressources des académies de Toulouse et Bordeaux (PDF et capsules vidéo), des activités pédagogiques, et des annales DNB avec fiches liées par mots-clés.

## Structure du dépôt

```
technohub/
├── index.html    # Structure HTML (navigateur, vues, modales)
├── styles.css    # Styles et variables CSS (thème sombre/clair)
├── app.js        # Logique applicative (chargement JSON, rendu, filtres, modales)
├── .gitignore    # Fichiers et dossiers ignorés par Git
├── LICENSE       # Licence MIT
└── README.md     # Ce fichier
```

## Fonctionnalités

- **Fiches de connaissances** classées par grand domaine BO 2024 : OST, SFC, CCRI
- **Ressources Académie de Toulouse** : fiches PDF et capsules vidéo
- **Ressources Académie de Bordeaux** : fiches PDF Nuage01 et capsules PodEduc
- **Activités pédagogiques** avec liens externes (Genially, Digipad, LearningApps, etc.)
- **Annales DNB** : sujets, annexes, corrigés, barèmes
- **Liaison fiches ↔ DNB** via mots-clés et connaissances
- **Lecteur vidéo universel** : MP4, PodEduc, PeerTube/Tube, YouTube, Vimeo, Google Drive
- **Thème sombre/clair** avec persistance
- **Recherche et filtres** (thème, année, session, type de document)
- **Diagnostic** avec `?debug=1` dans l'URL

## Chargement des données

Le portail charge les données depuis plusieurs sources avec bascule automatique :

1. GitHub Raw (`raw.githubusercontent.com/profdetech/technohub-data/main/data.json`)
2. CDN jsDelivr
3. Google Apps Script (secours)

Une feuille de calcul Google Sheets alimente le fichier `data.json` hébergé dans le dépôt séparé `profdetech/technohub-data`.

## Installation

Aucune installation requise. Ouvrez simplement `index.html` dans un navigateur moderne, ou déployez sur GitHub Pages / tout hébergement statique.

```bash
# Cloner le dépôt
git clone https://github.com/profdetech/technohub.git
cd technohub

# Ouvrir dans le navigateur
start index.html   # Windows
open index.html    # macOS
xdg-open index.html # Linux
```

## Licence

Ce projet est sous licence [MIT](LICENSE).

## Contact

Signaler un lien, proposer une ressource ou collaborer : [https://www.profdetech.fr/technohub/contact](https://www.profdetech.fr/technohub/contact)