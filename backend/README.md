# Glyco API

Backend de l'appli : il lit la glycémie du capteur Libre, prévoit les 2 prochaines heures, repère les
signaux précoces, rédige les messages de Mo, reçoit les repas confirmés depuis la photo (module
`../meal`) et prépare le rapport pour le médecin.

```
Capteur Libre ──BT──> appli Libre du porteur ──> cloud Abbott ──> API LibreLinkUp
                                                                     │ toutes les 60 s
                                                                     ▼
                     ┌──────────────── Glyco API (FastAPI) ────────────────┐
                     │ SQLite : mesures, repas, notifications               │
                     │ 20 modèles de gradient boosting (prévision, alertes) │
                     │ règles de Mo (messages, budget, cooldown)            │
                     └──────────────────────────────────────────────────────┘
                                         │  GET /users/me/status
                                         ▼
                                       Front
```

## Démarrer

```bash
cd backend
uv sync --extra dev                       # Python 3.12, installé par uv si besoin
uv run uvicorn glyco.api:app --reload     # http://localhost:8000/docs
```

Sans capteur configuré, l'API tourne quand même : lance une démo (plus bas) pour avoir des données.

La photo de repas passe par le Claude Agent SDK, qui utilise la connexion Claude Code de la machine :
lancer `claude` une fois et se connecter, aucune clé API n'est nécessaire. `GET /health` indique
`meal_photo.claude_cli_found`.

## Brancher le capteur Libre (LibreLinkUp)

1. Le porteur du capteur invite un compte « suiveur » depuis son appli Libre.
2. Sur le téléphone du suiveur, accepter l'invitation et les conditions dans l'appli LibreLinkUp.
3. Mettre `LLU_EMAIL` / `LLU_PASSWORD` (et `LLU_REGION`) dans un de ces fichiers, lus dans cet ordre :
   `backend/.env`, `backend/.env.local`, `.env` puis `.env.local` à la racine (celui de Mario,
   utilisé par `scripts/libre/fetch.sh`). Tous sont ignorés par git. Modèle : `.env.example`.
4. Relancer l'API : elle interroge LibreLinkUp toutes les 60 s. La personne est `me` :
   `GET /users/me/status`.

Juste après la pose d'un capteur, LibreLinkUp n'a pas encore d'historique : la prévision démarre
après 1 h de mesures (une par minute). Erreurs fréquentes : `status 4` = conditions pas acceptées
dans LibreLinkUp ; `status 920` = monter `LLU_VERSION` ; aucune personne suivie = invitation pas
acceptée. `POST /sync` force une lecture et renvoie l'erreur exacte.

## Mode démo (rejouer de vraies données)

Pour la présentation, ou si LibreLinkUp tombe : un enregistrement est rejoué comme s'il arrivait en
direct, `speed` fois plus vite (60 = une minute par seconde), en gardant l'heure de la journée.

```bash
# DT1 public (HUPA-UCM) : démarre 45 min avant une vraie hypo -> alerte de Mo ~20 min avant
curl -X POST localhost:8000/demo/replay -H 'content-type: application/json' \
  -d '{"user_id":"demo","source":"hupa_t1d","scenario":"hypo","speed":60}'

# Même personne, 50 min avant un pic au-dessus de 250
curl -X POST localhost:8000/demo/replay -H 'content-type: application/json' \
  -d '{"user_id":"demo","source":"hupa_t1d","scenario":"high","speed":60}'

# Notre ami (données privées, local seulement) : 16 h 40 un jour déjà haut,
# avec 30 jours d'historique pour que Mo connaisse son créneau à risque
curl -X POST localhost:8000/demo/replay -H 'content-type: application/json' \
  -d '{"user_id":"ami","source":"friend","scenario":"evening","speed":60,"history_days":30}'

curl localhost:8000/users/demo/status       # puis la même route toutes les quelques secondes
curl -X DELETE localhost:8000/demo/replay/demo
```

`scenario_found: false` dans la réponse veut dire que le scénario n'existe pas dans
l'enregistrement : la démo part alors du milieu.

## Routes

| Route | Usage |
|---|---|
| `GET /users/{id}/status` | **Tout l'écran d'accueil en un appel** : mesure, tendance, courbe prévue avec bande, risques, message de Mo, signaux, notifications, suggestions médecin |
| `GET /users/{id}/glucose?hours=12` | Historique des mesures (pour la courbe passée) |
| `GET /users/{id}/forecast` | Prévision seule |
| `POST /users/{id}/meals` | Noter un repas à la main, sans photo `{"carbs_g": 60, "insulin_u": 4, "description": "pâtes"}` ; renvoie la prévision mise à jour |
| `POST /meals/analyze` … `POST /users/{id}/meals/{meal_id}/confirm` | Photo de repas → corrections → confirmation : voir la section suivante |
| `GET /users/{id}/meals?hours=24` | Repas pris en compte par la prévision (`ts`, `carbs`, `insulin`, `source` : `photo`, `voice`, `manual` ou `replay`, `details` : le repas complet de `meal/`) |
| `GET /users/{id}/events?hours=24` | Notifications que Mo a envoyées |
| `GET /users/{id}/report?days=14` | Rapport médecin : statistiques AGP, temps dans les cibles, profil horaire, épisodes, créneau à risque |
| `POST /users/{id}/readings` | Pousser des mesures d'une autre source (manuel, Thryve plus tard) |
| `POST /users` | Créer une personne `{"id":"u1","name":"…","diabetes_type":"T1D"}` |
| `POST /sync` | Lire LibreLinkUp tout de suite |
| `POST /demo/replay`, `DELETE /demo/replay/{id}` | Démo |
| `GET /health`, `GET /model` | État, et fiche du modèle avec toutes ses métriques |

Les heures renvoyées par les routes `/users/...` sont en heure locale (`Europe/Paris`), sans
fuseau : `2026-11-28T16:40:00`. Les routes `/meals/...` renvoient des heures avec fuseau.

### Repas : de la photo à la prévision (écrans 10 et 11)

Les routes `/meals/...` viennent du module `../meal` (contrat détaillé, champs d'affichage et cas
particuliers : [`meal/README.md`](../meal/README.md)). Chaque appel renvoie l'objet `Meal` complet :
remplacer l'état de l'écran par la réponse. Le brouillon reste côté serveur jusqu'à la confirmation.

| Étape | Appel | Réponse |
|---|---|---|
| 1. Photo (écran 10) | `POST /meals/analyze` (multipart, champ `photo`, JPEG/PNG/WebP, 15 Mo max) | `Meal` brouillon : `id`, `dish_name`, `items[]` (nom, grammes, étiquette `tag` en % sur la photo, `editor` pour le sélecteur), `totals.carbs_display`, `mo.message`. Compter 6 à 11 s |
| 1 bis. À la voix, sans photo | `POST /meals/describe` `{"transcript": "…"}` | Même `Meal`, `photo: null` |
| 2. Corriger une quantité | `PATCH /meals/{meal_id}/items/{item_id}` `{"grams": 250}` | `Meal` recalculé, sans rappeler Claude |
| 2. Retirer un aliment | `DELETE /meals/{meal_id}/items/{item_id}` | `Meal` |
| 2. « J'ai oublié un truc » | `POST /meals/{meal_id}/voice` `{"transcript": "j'ai aussi bu un coca"}` | `Meal`, phrase de Mo dans `mo.message` |
| Relire un brouillon | `GET /meals/{meal_id}` | `Meal` |
| 3. « Oui, c'est ça » | `POST /users/{user_id}/meals/{meal_id}/confirm` `{"eaten_at": "…", "insulin_u": 4}` (les deux facultatifs, corps facultatif) | `{"meal": <Meal confirmé>, "forecast": <prévision mise à jour>}` |
| 4. Écran d'accueil | `GET /users/{user_id}/status` | La courbe tient compte du repas |

La confirmation :
- enregistre `totals.carbs_g`, l'heure du repas et l'insuline éventuelle dans la table `meals`, que
  la prévision lit (les glucides et l'insuline des 4 dernières heures sont des entrées du modèle) ;
- prend comme heure du repas `eaten_at` s'il est fourni (avec fuseau, ou heure locale sans fuseau),
  sinon maintenant ; pendant une démo rejouée, « maintenant » est l'heure simulée, pour que le repas
  tombe au bon endroit de la courbe ;
- répond `404` si la personne ou le repas est inconnu, `409` si le repas est déjà confirmé (il
  compterait deux fois), `422` si `insulin_u` est hors de 0 à 100.

Il n'y a pas de route `POST /meals/{meal_id}/confirm` : sans utilisateur, elle n'alimenterait pas la
prévision. `GET /meals/events` (repas confirmés, format `meal/`) reste disponible.

### Exemple de `GET /users/{id}/status` (abrégé, valeurs illustratives)

```json
{
  "now": "2026-11-28T14:34:00",
  "forecast": {
    "status": "ok",
    "current": {"time": "2026-11-28T14:33:40", "glucose_mgdl": 114},
    "trend": {"rate_mgdl_per_min": -2.3, "arrow": "↓", "label": "en baisse rapide"},
    "curve": [
      {"minutes": 0, "time": "…", "median": 114, "low": 114, "high": 114},
      {"minutes": 15, "median": 92, "low": 80, "high": 101},
      {"minutes": 30, "median": 80, "low": 62, "high": 99},
      {"minutes": 60, "median": 74, "low": 50, "high": 110},
      {"minutes": 120, "median": 95, "low": 58, "high": 160}
    ],
    "risk": {"hypo_within_60min": 0.5, "above_250_within_60min": 0.0},
    "inputs": {"meals_known": true, "personal_profile": true, "yesterday_known": true}
  },
  "mo": {"severity": "warning", "title": "Hypo possible dans l'heure",
         "message": "Ta glycémie descend (2,3 mg/dL par minute) et pourrait passer sous 70 dans l'heure (risque estimé 50 %). Rien d'urgent : garde 15 g de sucre à portée de main et on regarde à nouveau dans 15 minutes."},
  "active_signals": [{"kind": "hypo_risk", "severity": "warning", "…": "…"}],
  "doctor_suggestions": [],
  "notifications_24h": [{"ts": "…", "kind": "hypo_risk", "message": "…"}],
  "sensor": {"trend_arrow": "↘", "glucose_mgdl": 114}
}
```

`forecast.status` vaut aussi `no_data`, `insufficient_data` (moins d'une heure de mesures) ou
`stale` (dernière mesure de plus de 20 min) : afficher alors `forecast.message`.
`mo.severity` : `ok`, `info`, `warning`, `urgent`.

### Côté front

- Appeler `/users/me/status` toutes les 30 à 60 s (toutes les 2 à 5 s en démo accélérée).
- Courbe : `/glucose?hours=6` en trait plein, `forecast.curve` en pointillé avec la bande
  `low`-`high` (80 % des valeurs réelles y tombent), zone cible 70-180 en fond.
- En haut : `mo.title` + `mo.message`. Une notification push quand `notifications_24h` gagne une entrée.
- Repas : `POST /meals/analyze`, corrections sur le brouillon, puis
  `POST /users/me/meals/{meal_id}/confirm` ; afficher la `forecast` de la réponse tout de suite,
  sans attendre le prochain `/status`.

## Les modèles

`models/glyco_models.joblib` (20 modèles scikit-learn, 19 Mo) et `models/metadata.json` (fiche
complète). Entraînés sur environ 220 personnes (DT1, DT2, prédiabète, sans diabète : HUPA-UCM,
AZT1D, Shanghai, BIG IDEAs, CGMacros) et les 90 jours de notre ami.

- **Entrées** : 3 h de glycémie, pentes, heure, glycémie de la veille, profil habituel de la
  personne, glucides et insuline des 4 dernières heures. Ce qui manque est laissé vide et les
  modèles savent faire sans.
- **Sorties** : glycémie à 15, 30, 45, 60, 90 et 120 min, bande 80 % calibrée, probabilité d'hypo
  et de pic au-dessus de 250 dans l'heure.
- **Précision (DT1, 30 min)** : 16,5 mg/dL avec l'historique de la personne, 18,4 mg/dL pour un
  nouvel utilisateur le premier jour, contre 21,7 sans modèle. Détails dans `../presentation/`.

Réentraîner (environ 7 min) :

```bash
../ml/download_datasets.sh                                   # données publiques, ~1,4 Go
pip install -r ../ml/requirements.txt && python ../ml/datasets.py
uv run --extra train python train.py                         # modèles + chiffres de ../presentation/data
```

## Tests

```bash
uv run --extra dev pytest -q    # 26 tests : variables sans fuite du futur, prévision, règles de Mo, API,
                                # LibreLinkUp simulé, démo, parcours photo → confirmation → prévision
```

## Déploiement (Qovery ou autre)

`Dockerfile` prêt (port 8000, base SQLite dans `/data`), à construire depuis la racine du repo pour
embarquer `meal/` : `docker build -f backend/Dockerfile -t glyco-api .`. Non testé ici faute de démon
Docker. Les données privées de l'ami ne sont pas dans l'image : en ligne, seule la démo `hupa_t1d`
est disponible. Dans un conteneur il n'y a pas de connexion Claude Code : pour la photo, définir
`MEAL_LLM=api` et `ANTHROPIC_API_KEY`.

## Limites

- Outil d'information, pas un dispositif médical : jamais de dose d'insuline, l'alarme du capteur
  reste la référence.
- LibreLinkUp est une API non officielle d'Abbott : parfait pour une démo, pas pour la production.
- Thryve reçoit les données Libre avec 15 à 30 min de retard : utile pour l'historique et le contexte
  (sommeil, activité), pas pour l'alerte en direct.
- La photo de repas demande une machine connectée à Claude Code (commande `claude`).
- Le modèle ne réagit pas toujours au repas comme on l'attend. Pris isolément, 83 g de glucides
  font monter la prévision à 60 min d'environ 27 mg/dL. Mais l'insuline seule la fait légèrement
  monter, car dans les données d'entraînement un bolus accompagne presque toujours un repas ; et
  avec d'autres repas déjà notés, ajouter repas et insuline peut faire baisser la courbe. Chez les
  DT1, les repas n'améliorent la précision que de 1 à 2 % (voir `../presentation/`).

`demo_data/hupa_t1d.csv` : HUPA-UCM Diabetes Dataset (Hidalgo et al., Mendeley Data,
doi:10.17632/3hbcscwz44.1), licence CC BY 4.0.
