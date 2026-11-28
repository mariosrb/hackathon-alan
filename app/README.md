# Alan · Mon diabète : l'app (web + iOS)

App React + TypeScript + Vite, branchée sur le backend `backend/` (glycémie, prévision, alertes de Mo, photo de repas).
Le même code donne :

- une **web app** : sur ordi, l'app s'affiche dans un iPhone dessiné, avec à droite un panneau pour changer de source de données ;
- une **vraie app iOS** : Capacitor emballe le build web dans un projet Xcode (`ios/`), compilé en app native.

Le backend tourne sur le Mac. L'app iOS l'appelle en Wi‑Fi : le Mac et l'iPhone doivent être sur le même réseau.

## 1. Lancer le backend (sur le Mac)

```bash
cd backend
uv sync --extra dev
uv run uvicorn glyco.api:app --host 0.0.0.0 --port 8000   # 0.0.0.0 : joignable par l'iPhone
```

- **Vrai capteur Libre** : les identifiants LibreLinkUp sont dans `.env.local` à la racine du dépôt (jamais commité).
- **Photo de repas** : le Mac doit être connecté à Claude Code (`claude` lancé une fois et connecté).

## 2a. Web app

```bash
cd app
npm install
npm run dev            # http://localhost:5173 ; /api est redirigé vers le backend
```

Autre backend : `GLYCO_BACKEND=http://autre-mac:8000 npm run dev`.

## 2b. App iOS

Prérequis : Xcode. CocoaPods n'est pas nécessaire, les dépendances passent par Swift Package Manager.

```bash
cd app
npm install
npm run ios            # build avec l'IP Wi‑Fi du Mac, copie dans ios/, ouvre Xcode
```

Dans Xcode :

1. Choisir un simulateur, ou l'iPhone branché en USB.
2. Pour un vrai iPhone : `App` → *Signing & Capabilities* → *Team* = ton compte Apple (un compte gratuit suffit pour installer sur ton propre téléphone).
3. ▶︎ Run. Au premier lancement sur l'iPhone, il faut :
   - faire confiance au développeur : *Réglages → Général → VPN et gestion de l'appareil* ;
   - accepter « réseau local » quand iOS le demande.

Autres commandes :

| Commande | Effet |
|---|---|
| `npm run ios:sync` | Rebuild + copie dans `ios/` (après chaque changement du front) |
| `npm run ios:sim` | Rebuild + lance dans un simulateur |
| `GLYCO_SERVER=http://192.168.1.20:8000 npm run ios` | Forcer l'adresse du backend |

L'adresse du backend est figée au build (`VITE_API_URL`, l'IP Wi‑Fi du Mac par défaut). Si le Mac change de réseau, deux solutions :

- relancer `npm run ios:sync` ;
- dans l'app, sur l'écran d'erreur de connexion, toucher « Serveur : … · changer ».

Ce que le projet iOS autorise déjà (`ios/App/App/Info.plist`) :

- le HTTP vers le Mac (ATS) et l'accès au réseau local ;
- l'appareil photo, la photothèque et le micro ;
- un affichage en portrait uniquement.

La vraie barre d'état d'iOS remplace celle dessinée dans les maquettes.

## Parcours de la démo

Today d'Alan → **Mon diabète** → « Je viens de l'apprendre » → Mo rassure → 4 questions → choix du capteur → **connexion réelle au backend** (vrai Libre si configuré, sinon démo) → « C'est connecté » avec tes vraies dernières heures → **hub** :

- **Aujourd'hui** : glycémie en direct, tendance, prévision à 2 h avec sa bande d'incertitude, message de Mo, alerte hypo ou pic, suggestion d'en parler au médecin.
- **📷** : photo du repas, analysée par Claude. On peut corriger les quantités ou dire un oubli à la voix. On voit ensuite les glucides et le pic prévu avec ce repas.
- **Repas** : repas des 3 derniers jours, pic prévu comparé au pic réel.
- **Mo** : discussion (le module chat est construit à part, voir le README à la racine).

Sur ordi, le panneau de droite bascule entre le vrai capteur et les scénarios de démo (hypo dans 45 min, pic à venir, données Dexcom).

## Organisation du code

| Dossier | Contenu |
|---|---|
| `src/api/` | Un module par fonctionnalité du backend (`glyco.ts`, `meals.ts`), les types (`types.ts`) et le client HTTP (`client.ts`). Pour ajouter une fonctionnalité : `api/<feature>.ts` + ses types + export dans `api/index.ts`. |
| `src/screens/` | Un fichier par écran ; le hub est dans `screens/hub/`. |
| `src/components/` | `GlucoseChart` (courbe + prévision), `QtySheet` (quantité d'un aliment), `BackendPanel` (panneau de démo, sur ordi). |
| `src/hooks/usePolling.ts` | Rafraîchit une donnée à intervalle régulier (4 s en démo, 20 s en vrai). |
| `src/lib/` | Petits utilitaires : heures, phrases qui expliquent la courbe, repas, dictée, plateforme. |
| `src/session.ts` | Connexion du capteur, utilisateur courant. |
| `src/store.ts` | État de l'app et navigation. |
| `src/data.ts` | Ce qui reste statique : textes de l'onboarding, parcours d'apprentissage, réponses de Mo en attendant le module chat. |
| `ios/` | Projet Xcode généré par Capacitor (`capacitor.config.ts`). |

Vérifier les types : `npx tsc --noEmit -p .`
