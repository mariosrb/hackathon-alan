# Photo du repas

On prend son assiette en photo, Mo liste les aliments avec leur grammage, la personne corrige au toucher ou à la voix, puis confirme. Les glucides de chaque aliment viennent de la table officielle **CIQUAL 2020 de l'ANSES** quand on la trouve, sinon de l'estimation de Claude (et c'est indiqué).

```
photo ──► Claude (vision) : aliments, grammes, position sur la photo, glucides estimés
      ──► table CIQUAL : vraies valeurs nutritionnelles pour 100 g
      ──► calcul : grammes × valeurs / 100  ──► écran 11
```

Changer une quantité ne rappelle pas Claude : tout est recalculé localement.

## Lancer

```bash
pip install -r meal/requirements.txt
claude            # une fois : être connecté à Claude Code (le SDK utilise cette connexion)
uvicorn meal.server:app --port 8001     # doc interactive : http://localhost:8001/docs
python -m meal photo.jpg                # essayer une photo en ligne de commande
python -m pytest meal/test_meal.py      # tests hors ligne
```

Le serveur principal peut aussi monter les routes : `app.include_router(meal.api.router)`.

| Variable | Défaut | Rôle |
|---|---|---|
| `MEAL_LLM` | `agent_sdk` | `agent_sdk` : Claude Agent SDK avec la connexion Claude Code locale, sans clé. `api` : API Anthropic avec `ANTHROPIC_API_KEY`, pour un serveur déployé |
| `MEAL_MODEL` | `claude-opus-5-5` | Modèle |
| `MEAL_PHOTO_EFFORT` / `MEAL_VOICE_EFFORT` | `medium` / `low` | Effort de réflexion (vitesse contre précision) |
| `MEAL_LOG` | `data/private/meals.jsonl` | Repas confirmés (ignoré par git) |

Temps mesurés : **8 à 11 s** pour une photo, **5 à 7 s** pour une phrase.

## Écran par écran

### Écran 10 · Photo du repas

| Élément | Appel | Notes |
|---|---|---|
| Déclencheur photo, bouton « Galerie » | `POST /meals/analyze` (multipart, champ `photo`) | JPEG, PNG ou WebP, 15 Mo max. La rotation EXIF du téléphone est corrigée. Prévoir un état de chargement de ~10 s (« Mo regarde ton assiette… »). |
| Bouton « À la voix » | `POST /meals/describe` `{"transcript": "..."}` | Repas décrit sans photo. Renvoie le même objet `Meal`, avec `photo: null` et des `tag: null`. |

La dictée vocale se fait sur le téléphone (Web Speech API, `SFSpeechRecognizer` sur iOS, `SpeechRecognizer` sur Android, en `fr-FR`) : l'API reçoit le texte.

### Écran 11 · Mo confirme le repas

| Élément | Champ de la réponse |
|---|---|
| Titre / nom du plat | `dish_name` (« Penne bolognaise ») |
| Étiquettes sur la photo | `items[].tag` : `label`, `x`, `y` en **% de la largeur et de la hauteur**, depuis le coin haut gauche. CSS : `position: absolute; left: x%; top: y%; transform: translate(-50%, -50%)`. Les étiquettes sont déjà écartées pour ne pas se chevaucher. |
| Bulle de Mo | `mo.message` (« Voilà ce que je vois. Tu confirmes ? », ou « Je ne suis pas sûr pour …, tu confirmes ? » quand un aliment est incertain) |
| Liste | `items[].name` + pastille `items[].grams_display` (« ~ 220 g » tant que c'est estimé, « 250 g » une fois corrigé) |
| « Touche une quantité pour la modifier » | `edit_hint`. Le sélecteur utilise `items[].editor` (`min`, `max`, `step`), puis `PATCH /meals/{id}/items/{item_id}` `{"grams": 250}` |
| Retirer un aliment (glisser) | `DELETE /meals/{id}/items/{item_id}` |
| « J'ai oublié un truc, je le dis » | `POST /meals/{id}/voice` `{"transcript": "j'ai aussi bu un coca"}`. Gère aussi « en fait c'était du riz » et « j'en ai mangé que la moitié ». La phrase de Mo revient dans `mo.message`. |
| « Oui, c'est ça » | `POST /meals/{id}/confirm` `{"eaten_at": "2026-11-28T12:30:00+01:00"}` (facultatif, par défaut maintenant) |

Chaque appel renvoie l'objet `Meal` complet et à jour : il suffit de remplacer l'état de l'écran par la réponse.

**Affichages possibles en plus** (pas sur la maquette) : `totals.carbs_display` (« ≈ 65 g de glucides ») et `totals.carbs_range` ; un badge de source par aliment avec `items[].source.label` (« Table CIQUAL 2020 (ANSES) » ou « Estimation de Mo ») ; `items[].confidence` (`haute`, `moyenne`, `faible`) pour mettre en avant ce qu'il faut vérifier.

**Cas particuliers**

- `is_meal: false` : pas de nourriture sur la photo. `mo.message` invite à reprendre la photo.
- `is_meal: true` et `items` vide : la nourriture est cachée (barquette fermée, sandwich emballé). Mo demande d'ouvrir ou de dire ce qu'il y a dedans : mettre le bouton voix en avant.
- Erreurs : `404` repas introuvable, `413` photo trop lourde, `415` fichier illisible, `502` Claude n'a pas pu répondre (le `detail` est une phrase à afficher).

### Exemple de réponse réelle (photo de penne de la maquette, 8 s)

```json
{
  "id": "m_844793cea7",
  "status": "draft",
  "is_meal": true,
  "dish_name": "Penne bolognaise",
  "photo": {"width": 517, "height": 735},
  "items": [
    {
      "id": "i1",
      "name": "Penne cuites",
      "tag": {"label": "Penne", "x": 40.0, "y": 40.0},
      "grams": 230,
      "grams_range": [160, 300],
      "grams_display": "~ 230 g",
      "user_set": false,
      "confidence": "moyenne",
      "origin": "photo",
      "per_100g": {"carbs_g": 25.0, "sugars_g": 0.6, "fiber_g": 1.9, "protein_g": 3.99, "fat_g": 0.55, "kcal": 126.0},
      "nutrients": {"carbs_g": 57.5, "sugars_g": 1.4, "fiber_g": 4.4, "protein_g": 9.2, "fat_g": 1.3, "kcal": 289.8},
      "source": {"type": "ciqual", "label": "Table CIQUAL 2020 (ANSES)", "ciqual_code": "9811",
                 "ciqual_name": "Pâtes sèches standard, cuites, non salées"},
      "editor": {"min": 0, "max": 690, "step": 10}
    },
    {"id": "i2", "name": "Sauce bolognaise", "tag": {"label": "Bolognaise", "x": 64.0, "y": 51.0}, "grams_display": "~ 100 g", "...": "..."},
    {"id": "i3", "name": "Parmesan râpé", "tag": {"label": "Parmesan", "x": 58.0, "y": 71.0}, "grams_display": "~ 5 g", "...": "..."}
  ],
  "totals": {"carbs_g": 64.8, "carbs_range": [44.0, 86.0], "carbs_display": "≈ 65 g de glucides", "nutrients": {"...": "..."}},
  "mo": {"message": "Voilà ce que je vois. Tu confirmes ?"},
  "edit_hint": "Touche une quantité pour la modifier"
}
```

Un total de nutriment vaut `null` dès qu'un aliment n'a pas la valeur : une somme partielle aurait l'air complète. Les glucides sont toujours connus.

## Pour la prévision de glycémie

`GET /meals/events?since=2026-11-28T00:00:00Z` renvoie les repas confirmés : `timestamp`, `carbs_g`, `fiber_g`, `protein_g`, `fat_g`. C'est l'entrée « glucides du repas » du modèle de prévision (variables `carbs_30` à `carbs_240` dans `ml/experiments.py`), qui réduit l'erreur à 60 min de 12 % chez les personnes sans insuline.

## Précision mesurée

`python -m meal.eval_cgmacros 16` compare le total de glucides estimé sur 16 photos du dataset CGMacros (déjeuners et dîners, un par participant) avec ce que les participants ont noté :

- **Sur les 16 :** écart médian de 21 g, écart moyen de 30 g, pour 70 g notés en moyenne.
- **Sur les 13 photos où la note correspond à la photo :** écart médian de 15 g, écart moyen de 19 g. Les 3 autres sont un gâteau noté 11 g, une barquette fermée et un pot de tapioca noté 148 g.
- **Pour comparer :** l'application SNAQ, spécialisée dans le comptage par photo, fait 13 g d'erreur moyenne dans une étude publiée.

D'où le choix de l'interface : la photo donne un **point de départ** que la personne confirme ou corrige. Mo affiche des « ~ » et ne propose jamais de dose d'insuline.

## Fichiers

| Fichier | Rôle |
|---|---|
| `api.py`, `server.py` | Routes FastAPI, serveur autonome |
| `service.py` | Construction de la liste, recalculs, étiquettes, stockage, messages de Mo |
| `vision.py` | Appels à Claude (consignes de photo et de voix, Agent SDK ou API) |
| `nutrition.py` | Recherche dans CIQUAL, contrôle de cohérence avec l'estimation de Claude |
| `models.py` | Schémas : sorties de Claude et réponses de l'API |
| `data/ciqual_2020.csv` | 3 104 aliments CIQUAL avec glucides, sucres, fibres, protéines, lipides, kcal pour 100 g |
| `build_ciqual.py` | Régénère le CSV depuis le fichier Excel officiel |
| `eval_cgmacros.py`, `test_meal.py` | Mesure de précision, tests hors ligne |

Table CIQUAL 2020, ANSES, [Licence Ouverte / Etalab](https://www.data.gouv.fr/datasets/5369a15fa3a729239d2065b7). Le site de l'ANSES était en maintenance le 28/11/2026 : le fichier Excel officiel (juillet 2020) a été récupéré depuis une copie sur GitHub.
