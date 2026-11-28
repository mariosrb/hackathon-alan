# Alan · Mon diabète — prototype cliquable

Web app mobile (React + TypeScript + Vite) qui reproduit les maquettes Paper validées.
Sur ordi elle s'affiche dans un cadre d'iPhone, sur téléphone elle prend tout l'écran.

## Lancer

```bash
cd app
npm install
npm run dev
```

Puis ouvrir l'URL affichée (ex. http://localhost:5173). Sur téléphone (même Wi-Fi) : utiliser l'URL « Network ».

## Parcours de la démo

Today d'Alan → **Mon diabète** → « Je viens de l'apprendre » → Mo rassure → 4 questions → choisir son capteur → connexion → « C'est connecté » → **hub** (onglets Aujourd'hui · Parcours · 📷 · Repas · Mo).
Le bouton 📷 au centre ouvre l'appareil photo (sur téléphone) → Mo confirme le repas → résultat glucides + pic prévu.

## Où brancher les vraies données

Tout ce qui est « faux » est dans **`src/data.ts`** :

| Donnée | Constante | À remplacer par |
|---|---|---|
| Glycémie en direct | `LIVE` | flux du capteur (Thryve / LibreView / Dexcom) |
| Aliments détectés sur la photo | `DETECTED_FOODS` | réponse du modèle de vision |
| Repas du jour | `MEALS_TODAY` | historique |
| Parcours d'apprentissage | `PARCOURS` | contenu médical Alan |
| Réponses de Mo | `MO_ANSWERS` / `MO_DEFAULT` | appel au LLM |

Pour en faire une app iOS : voir **[`PORTAGE-IOS.md`](PORTAGE-IOS.md)**.

L'état de l'app (réponses de l'onboarding, repas, chat…) est dans `src/store.ts`, la navigation dans `src/App.tsx`, un fichier par écran dans `src/screens/`.
