# Portage iOS — guide pour reprendre ce prototype

> **Mise à jour.** Une app iOS existe déjà : le même code React, emballé par Capacitor (`app/ios/`, `npm run ios`) et branché sur le vrai backend. Voir [README.md](README.md). Ce guide reste valable si vous voulez une version Swift/SwiftUI réécrite à l'identique.

Ce dossier `app/` est la **référence visuelle et fonctionnelle validée** de la fonctionnalité « Mon diabète » dans l'app Alan.
Le but : la refaire en app iOS native (Swift/SwiftUI ou React Native, au choix) **à l'identique**.

## Sources de vérité
1. **Cette web app** : lancer `npm install && npm run dev` dans `app/`, tout le parcours est cliquable.
2. **Les maquettes Paper** (fichier « Allan hackathon », page « Mon diabète · onboarding ») : les écrans ont été codés à partir de leur export JSX. Chaque écran du code reprend les valeurs exactes (px, couleurs, rayons, ombres).

Format : iPhone **390 × 844 pt** (taille des maquettes). Toutes les valeurs en px du code = des points iOS.

## Écrans et parcours (`src/store.ts` → type `Screen`)
| # | Écran | Fichier | Va vers |
|---|---|---|---|
| 0 | Today d'Alan + ligne « Mon diabète » | `screens/Today.tsx` | 1 (ou le hub si l'onboarding est fait) |
| 1 | Depuis quand vis-tu avec ton diabète ? | `screens/Depuis.tsx` | 2 si « Je viens de l'apprendre » |
| 2 | Mo apparaît et rassure | `screens/MoHello.tsx` | 3 |
| 3–6 | 4 questions (pèse / repas / quotidien / capteur) | `screens/Question.tsx` (un seul composant, textes dans `data.ts` → `QUESTIONS`) | 7 |
| 7 | Choisir son capteur (Libre / Dexcom) | `screens/CapteurChoix.tsx` | 8 |
| 8 | Connexion en cours (auto 2,6 s) | `screens/CapteurConnexion.tsx` | 9 |
| 9 | C'est connecté, la matinée expliquée | `screens/CapteurOk.tsx` | hub |
| 10 | Appareil photo | `screens/Photo.tsx` | 11 |
| 11 | Mo confirme le repas (quantités éditables, ajout à la voix) | `screens/PhotoConfirm.tsx` | 12 |
| 12 | Résultat : glucides + pic prévu + conseils | `screens/PhotoResultat.tsx` | hub (onglet Aujourd'hui) |
| 13–16 | Hub « Mon diabète » : onglets Aujourd'hui · Parcours · 📷 · Repas · Mo | `screens/Hub.tsx` + `screens/hub/*` | — |

La barre d'onglets du hub (`hub/TabBar.tsx`) : 4 onglets + un **bouton photo central surélevé** qui ouvre l'appareil photo (écran 10).

## Design
- Police : **Nunito Sans** (400 → 800).
- Couleurs : violet Alan `#5B5BF0`, violet clair `#EEEEFE` / `#F1F1FE`, texte `#2B2B3A`, texte secondaire `#55586F` / `#6B6E85` / `#7A7D96`, cartes `#FAFAFE` + bordure `#EEF0F7`, vert `#4CB86A`, pêche (montée) `#FFF1E6` / `#C2621F`, dégradé d'en-tête `#FBE3CC → #FFFFFF`.
- Rayons : cartes 20–24, boutons 18, options de quiz 22, pilules 999.
- Bouton principal : 346 × 56, rayon 18, violet, texte blanc 17/600.
- Mo : images officielles d'Alan, URLs dans `data.ts` → `IMG.moAvatar` (avatar rond), `IMG.moWave` (marmotte qui salue).

## Animations (`src/styles.css`, valeurs reprises d'OpenBot)
- Changement d'écran : glisse de 18 pt depuis la droite + fondu, 350 ms, `cubic-bezier(0.23, 1, 0.32, 1)`.
- Appui : tout ce qui se touche se réduit à 97 %, 160 ms.
- Arrivées : montée de 12 pt + flou 3 px → net, 500 ms, décalage 60 ms par élément.
- Mo (écran 2) : monte de 60 pt avec un ressort `cubic-bezier(0.34, 1.45, 0.64, 1)`, 700 ms.
- Courbes de glycémie : le trait se dessine de gauche à droite, 1,2 s.
- Connexion capteur : 5 points qui pulsent en vague (1,2 s en boucle), barre qui se remplit en 2,4 s.

## Données à brancher (`src/data.ts`)
Tout ce qui est en dur est là : glycémie live (`LIVE`), aliments détectés (`DETECTED_FOODS`), repas (`MEALS_TODAY`), parcours (`PARCOURS`), réponses de Mo (`MO_ANSWERS`). L'état de l'app (réponses d'onboarding, repas, chat, alertes) est décrit dans `src/store.ts` → `AppState`.

## Règles produit à garder
- Mo **ne donne jamais de dose d'insuline**. On montre les glucides « à utiliser avec le protocole de ton médecin ».
- Toute courbe est **expliquée** par Mo en une phrase (jamais un graphique seul) et accompagnée d'une action.
- Les nouveaux diabétiques uniquement (le cas « depuis un moment » n'est pas fait).
