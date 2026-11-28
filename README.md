# hackathon-alan · Mo, l'assistant des jeunes diabétiques

Appli qui lit la glycémie d'un capteur, **prévoit les 2 prochaines heures**, prévient avant une hypo ou un pic, compte les glucides d'un repas pris en photo et prépare un rapport pour le médecin. Mo est l'assistant qui parle à la personne.

Le chat de Mo est branché : voir [Le chat de Mo](#le-chat-de-mo). La suite du README explique comment marche le backend et quelles données le chat lit.

## Les briques

| Dossier | Rôle | Doc |
|---|---|---|
| `app/` | L'app : web app et **app iOS** (Capacitor), branchée sur le backend | [app/README.md](app/README.md) |
| `backend/` | API FastAPI « Glyco » : capteur, prévision, alertes de Mo, repas, rapport médecin | [backend/README.md](backend/README.md) |
| `meal/` | Photo de repas → aliments, grammes, glucides (table CIQUAL de l'ANSES), monté dans le backend | [meal/README.md](meal/README.md) |
| `scan/` | Code-barres → vert / jaune / rouge pour la glycémie (Open Food Facts), monté dans le backend : `GET /products/{barcode}` | [scan/README.md](scan/README.md) |
| `app/` | Prototype cliquable « Mon diabète » (React + Vite), écran de chat avec Mo | [app/README.md](app/README.md) |
| `ml/` | Entraînement et expériences des modèles de prévision | |
| `presentation/` | Graphiques et chiffres du pitch | [presentation/README.md](presentation/README.md) |

```
Capteur Libre ─► appli Libre ─► cloud Abbott ─► LibreLinkUp ─┐ toutes les 60 s
                                                             ▼
         ┌──────────────────── backend (http://localhost:8000) ────────────────────┐
         │ SQLite : mesures, repas, notifications de Mo                             │
         │ modèles de prévision (15 à 120 min + risque d'hypo / de pic)             │
         │ règles de Mo : quand prévenir, quoi dire, quand orienter vers le médecin │
         └──────────────────────────────────────────────────────────────────────────┘
                 ▲ HTTP / JSON                         ▲ HTTP / JSON
               Front (app/)                     Chat de Mo (POST /users/{id}/chat)
```

Le chatbot **n'accède jamais à la base ni aux modèles directement** : il appelle l'API HTTP, comme le front. Toutes les données ci-dessous sont des `GET` en JSON, sans authentification (hackathon).

## Lancer le backend

```bash
cd backend
uv sync --extra dev
uv run uvicorn glyco.api:app --reload      # http://localhost:8000, doc interactive sur /docs
```

Sans capteur, lancer une démo qui rejoue de vraies données (une personne DT1, une minute par seconde, avec une hypo au bout de ~45 min de démo) :

```bash
curl -X POST localhost:8000/demo/replay -H 'content-type: application/json' \
  -d '{"user_id":"demo","source":"hupa_t1d","scenario":"hypo","speed":60}'
```

L'utilisateur s'appelle alors `demo`. Avec le vrai capteur Libre configuré (voir `backend/README.md`), c'est `me`. `GET /users` liste les personnes disponibles.

## Lancer l'app (web ou iPhone)

Backend lancé avec `--host 0.0.0.0` pour que l'iPhone le joigne en Wi‑Fi, puis :

```bash
cd app && npm install
npm run dev     # web app : http://localhost:5173
npm run ios     # app iOS : build avec l'IP du Mac, ouvre Xcode → ▶︎ Run (simulateur ou iPhone)
```

Détails (signature Xcode, changer d'adresse de serveur) : [app/README.md](app/README.md).

## Les données accessibles au chatbot

Tous les chemins commencent par `http://localhost:8000`. `{id}` = `me`, `demo`, etc.

| Question de la personne | Route | Ce qu'elle renvoie |
|---|---|---|
| « Ça va comment ? », « Ça va descendre ? » | `GET /users/{id}/status` | **Tout l'état actuel en un appel** : dernière glycémie, tendance, prévision 0-120 min avec bande, risques dans l'heure, message actuel de Mo, signaux actifs, notifications des 24 h |
| « C'était comment cette nuit / ce matin ? » | `GET /users/{id}/glucose?hours=12` | Mesures des dernières heures |
| « Et dans 1 h ? » | `GET /users/{id}/forecast` | La prévision seule (même format que `status.forecast`) |
| « Mon déjeuner a fait monter ? » | `GET /users/{id}/meals?hours=24` | Repas notés, avec la glycémie au moment du repas et le pic réel |
| « Pourquoi tu m'as prévenu ? » | `GET /users/{id}/events?hours=24` | Notifications déjà envoyées par Mo |
| « Je vois mon médecin demain » | `GET /users/{id}/report?days=14` | Rapport médecin : temps dans la cible, moyenne, épisodes, profil horaire |
| Qui est la personne ? | `GET /users` | Nom, type de diabète, source des données |
| « Ton modèle est fiable ? » | `GET /model` | Fiche du modèle : données d'entraînement et précision mesurée |

Et en écriture, seulement après accord explicite de la personne :

| Action | Route | Corps |
|---|---|---|
| Noter un repas décrit dans le chat | `POST /users/{id}/meals` | `{"carbs_g": 70, "insulin_u": 4, "description": "assiette de pâtes"}` (`insulin_u` facultatif). Renvoie `{"meal": …, "forecast": …}` : la prévision recalculée |
| Laisser Mo estimer les glucides d'un repas raconté | `POST /meals/describe` `{"transcript": "une assiette de pâtes bolo et un coca"}` puis `POST /users/{id}/meals/{meal_id}/confirm` | Le premier renvoie aliments, grammes et glucides à faire valider ; le second enregistre et renvoie la prévision. Détails : `meal/README.md` |

### Les heures

Les routes `/users/...` donnent l'heure **locale** (Europe/Paris) **sans fuseau** : `2026-11-28T14:25:00`. Pendant une démo, l'heure est simulée : prendre `status.now` comme « maintenant », pas l'horloge de la machine.

### `GET /users/{id}/status` (réponse réelle, abrégée)

```json
{
  "user": {"id": "demo", "name": "Démo (hupa_t1d)", "diabetes_type": "T1D", "source": "replay", "logs_meals": 1},
  "now": "2026-11-28T14:26:45",
  "timezone": "Europe/Paris",
  "forecast": {
    "status": "ok",
    "current": {"time": "2026-11-28T14:25:00", "glucose_mgdl": 144},
    "trend": {"rate_mgdl_per_min": 2.67, "arrow": "↑", "label": "en hausse rapide"},
    "curve": [
      {"minutes": 0,  "time": "2026-11-28T14:25:00", "median": 144, "low": 144, "high": 144},
      {"minutes": 15, "time": "2026-11-28T14:40:00", "median": 160, "low": 149, "high": 176}
    ],
    "risk": {"hypo_within_60min": 0.004, "above_250_within_60min": 0.011},
    "inputs": {"meals_known": true, "personal_profile": true, "yesterday_known": true}
  },
  "mo": {"severity": "ok", "title": "Je surveille", "kind": "summary",
         "message": "Ta glycémie monte assez vite (144 mg/dL). Pas d'alerte pour l'instant : je surveille l'heure qui vient."},
  "active_signals": [],
  "doctor_suggestions": [],
  "notifications_24h": [
    {"id": 4, "ts": "2026-11-28T13:55:59", "kind": "very_low", "severity": "urgent", "title": "Glycémie très basse",
     "message": "Ta glycémie est à 48 mg/dL. Prends tout de suite 15 g de sucre rapide…", "payload": {"glucose": 48}}
  ],
  "sensor": null,
  "replay": {"speed": 60.0, "finished": false}
}
```

À savoir pour bien l'utiliser :

- `forecast.curve` contient les points à 0, 15, 30, 45, 60, 90 et 120 min. `median` est la valeur prévue ; `low`-`high` est une bande où tombent 80 % des valeurs réelles. **Toujours parler en probabilités** (« probablement autour de 160 »), jamais « tu seras à 160 ».
- `forecast.risk` : probabilités de 0 à 1. `hypo_within_60min` = passer sous 70 mg/dL dans l'heure ; `above_250_within_60min` = dépasser 250.
- `forecast.status` peut valoir `no_data`, `insufficient_data` (moins d'une heure de mesures) ou `stale` (dernière mesure de plus de 20 min) : il n'y a alors pas de prévision, `forecast.message` explique pourquoi.
- `mo` est le message que l'écran d'accueil affiche déjà. Le chatbot doit rester cohérent avec lui.
- `severity` : `ok`, `info`, `warning`, `urgent`, et `doctor` pour ce qu'il faut voir avec le médecin.
- `kind` des notifications et des signaux :

| `kind` | Gravité | Sens |
|---|---|---|
| `very_low` | urgent | Glycémie sous 54 mg/dL |
| `low` | urgent | Glycémie sous 70 mg/dL |
| `hypo_risk` | warning | Hypo probable dans l'heure (prévision) |
| `rapid_fall` | info | Baisse rapide |
| `high_coming` | warning | Pic au-dessus de 250 probable dans l'heure |
| `high_persistent` | doctor | Au-dessus de 250 depuis 4 h |
| `risk_window` | info | Le créneau habituel à risque de la personne approche (ex. soirée) |
| `doctor_severe_lows`, `doctor_low_tir` | doctor | Hypos sévères répétées, ou trop peu de temps dans la cible : à voir avec le médecin |

### Les autres réponses (abrégées)

`GET /users/{id}/glucose?hours=1`
```json
{"now": "2026-11-28T14:27:36", "readings": [{"time": "2026-11-28T13:30:00", "glucose_mgdl": 61}, {"time": "2026-11-28T13:35:00", "glucose_mgdl": 48}]}
```

`GET /users/{id}/meals?hours=24` : une liste
```json
[{"id": 14, "ts": "2026-11-27T16:45:00", "label": "Goûter", "carbs": 50.0, "insulin": 8.5,
  "description": null, "source": "replay", "details": null,
  "glucose_at_meal_mgdl": 254, "peak_mgdl": 299, "peak_time": "2026-11-27T17:15:00",
  "predicted_peak_mgdl": null, "predicted_peak_time": null, "status": "ok"}]
```
`source` vaut `photo`, `voice`, `manual` ou `replay`. Pour un repas pris en photo, `details` contient le repas complet de `meal/` (aliments, grammes, glucides par aliment).

`GET /users/{id}/events?hours=24` : la même forme que `notifications_24h` ci-dessus.

`GET /users/{id}/report?days=14`
```json
{
  "status": "ok",
  "period": {"start": "2026-11-25T12:35:00", "end": "2026-11-28T14:25:00", "days": 14, "days_with_data": 4, "sensor_coverage_pct": 22.0},
  "summary": {"mean_mgdl": 184, "sd_mgdl": 71, "cv_pct": 38.3, "gmi_pct": 7.7,
              "time_in_ranges_pct": {"very_low": 1.9, "low": 1.1, "in_range": 47.7, "high": 30.7, "very_high": 18.6},
              "targets": {"in_range_pct": ">70", "low_pct": "<4", "very_low_pct": "<1", "cv_pct": "<=36"}},
  "hourly_profile": [{"hour": 0, "p5": 111, "p25": 122, "median": 192, "p75": 276, "p95": 285}],
  "daily": [{"date": "2026-11-25", "mean_mgdl": 202, "in_range_pct": 52.6}],
  "events": {"lows_below_70": 2, "severe_lows_below_54": 2, "highs_above_250_30min": 8,
             "low_episodes": [{"start": "2026-11-26T14:40:00", "end": "2026-11-26T16:05:00", "minutes": 90, "extreme_mgdl": 45}],
             "high_episodes": [{"start": "2026-11-25T15:00:00", "end": "2026-11-25T16:45:00", "minutes": 110, "extreme_mgdl": 355}]},
  "best_day": {"date": "2026-11-26", "in_range_pct": 53.8},
  "personal_pattern": null,
  "mo_notifications": [],
  "disclaimer": "Rapport informatif généré à partir des mesures du capteur. Il ne remplace pas l'avis d'un professionnel de santé."
}
```
`in_range` = 70 à 180 mg/dL, `high` = 180 à 250, `very_high` = au-dessus de 250, `low` = 54 à 70, `very_low` = sous 54. `gmi_pct` estime l'hémoglobine glyquée (HbA1c). `personal_pattern` décrit le créneau à risque habituel quand il y a assez d'historique.

Erreurs : `404` personne ou repas inconnu, `409` repas déjà confirmé, `422` corps invalide, `502` capteur ou analyse de repas indisponible. Le champ `detail` est une phrase en français.

## Le chat de Mo

L'onglet Mo de l'app (`app/src/screens/hub/Mo.tsx`) envoie la conversation à `POST /users/{id}/chat` ; le backend répond avec Claude, qui lit les vraies données (état actuel collé à chaque message + outils `get_glucose`, `get_meals`, `get_notifications`, `get_report`, `log_meal`). Si le backend ne répond pas, l'app reprend ses réponses écrites à l'avance : la démo ne casse pas.

- Code : `backend/glyco/chat.py` (boucle d'outils), `backend/glyco/routes/chat.py` (route), prompt de Mo dans `backend/glyco/prompts/mo_chat.md` (à modifier pour changer son ton ou ses règles).
- Accès à Claude, dans `.env` à la racine : passerelle Qovery `ANTHROPIC_BASE_URL` + `ANTHROPIC_AUTH_TOKEN` (Coding key en local, App key une fois déployé) et `MO_MODEL=claude-sonnet`. Ou une clé Anthropic `ANTHROPIC_API_KEY`.
- Front : l'appel passe par `app/src/api/chat.ts`, avec la même adresse de serveur que le reste de l'app (`/api` en web, l'IP du Mac dans l'app iOS) et la personne connectée (`me` avec le vrai capteur, `demo` en démo).

```bash
curl -X POST localhost:8000/users/me/chat -H 'content-type: application/json' \
  -d '{"messages":[{"from":"me","text":"ça va comment ?"}]}'
# {"reply": "…", "bubbles": ["Bonjour Léa 😌", "Tu es à 95 mg/dL, en légère hausse, et tout va bien.", "…", "Comment tu te sens ?"], "tools_used": []}
```

## Brancher le chatbot : la méthode conseillée

Donner au modèle de langage un **outil par route** ci-dessus (tool use / function calling, ou un serveur MCP). Chaque outil fait un appel HTTP et renvoie le JSON tel quel au modèle. Une liste qui suffit pour commencer :

| Outil | Appel | Paramètres |
|---|---|---|
| `get_status` | `GET /users/{id}/status` | aucun |
| `get_glucose` | `GET /users/{id}/glucose` | `hours` (défaut 12) |
| `get_meals` | `GET /users/{id}/meals` | `hours` (défaut 24) |
| `get_notifications` | `GET /users/{id}/events` | `hours` (défaut 24) |
| `get_report` | `GET /users/{id}/report` | `days` (défaut 14) |
| `log_meal` | `POST /users/{id}/meals` | `carbs_g`, `description`, `insulin_u` facultatif |

L'`{id}` de la personne est fixé par l'appli, pas choisi par le modèle. Exemple d'outil en Python :

```python
import httpx

API, USER = "http://localhost:8000", "me"

def get_status() -> dict:
    return httpx.get(f"{API}/users/{USER}/status", timeout=30).json()

def log_meal(carbs_g: float, description: str, insulin_u: float | None = None) -> dict:
    r = httpx.post(f"{API}/users/{USER}/meals", timeout=30,
                   json={"carbs_g": carbs_g, "description": description, "insulin_u": insulin_u})
    return r.json()
```

Pour un chat très simple sans outils, on peut aussi appeler `GET /users/{id}/status` avant chaque réponse et coller le JSON dans le prompt : c'est assez pour « ça va descendre ? », pas pour parler des repas ou des dernières semaines.

### Règles que Mo doit garder dans le chat

Ce sont les règles de l'appli entière : le chat ne doit pas les contredire.

- Toujours lire les chiffres via l'API avant d'en parler ; ne jamais inventer une valeur.
- « Maintenant » = `status.now`, pas l'horloge du serveur (indispensable pendant la démo).
- Parler en probabilités : la prévision est une estimation avec une bande d'incertitude.
- **Jamais de dose d'insuline**, jamais de changement de traitement : renvoyer vers le médecin.
- L'alarme du capteur reste la référence ; ne jamais dire de l'ignorer.
- Urgence (sous 54 mg/dL, malaise) : consigne claire tout de suite (15 g de sucre rapide, prévenir quelqu'un, le 15 si ça ne va pas).
- Rester cohérent avec `status.mo` et les notifications déjà envoyées.
- Réponses courtes, tutoiement, ton rassurant : on s'adresse souvent à quelqu'un qui vient d'être diagnostiqué.
- Écrire (`log_meal`, confirmation d'un repas) seulement après un « oui » de la personne.
- Le backend s'exécute en local pour le hackathon : les données de santé ne doivent pas partir vers un autre service que le modèle de langage utilisé.

## Contraintes du hackathon

- Pas d'authentification sur l'API : elle doit rester en local ou derrière un réseau de confiance.
- `GLYCO_CORS_ORIGINS=*` par défaut : un front web peut appeler l'API directement.
- La photo et la description vocale de repas passent par le Claude Agent SDK de la machine qui fait tourner le backend (lancer `claude` une fois pour se connecter), ou par une clé API avec `MEAL_LLM=api`.
- Outil d'information, pas un dispositif médical.
