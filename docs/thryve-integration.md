# Thryve × FreeStyle Libre — intégration (handoff back-end)

Statut : **draft** — à compléter avec les vraies réponses API dès que les clés Thryve sont actives.

## Flux

```
Capteur Libre ──BT/NFC──> app LibreLink ──> cloud LibreView ──(Thryve poll ≤15 min)──> Thryve ──webhook/poll──> back-end
```

- Source Thryve : **FreeStyleLibre (LibreView)**, `dataSourceId = 46`, type Bulk.
- Latence attendue : **15–30 min** (LibreView upload + poll Thryve). Pas d'alerte hypo temps réel possible via Thryve.

## Auth (toutes les requêtes)

| Header | Valeur |
|---|---|
| `Authorization` | `Basic base64(THRYVE_USER:THRYVE_PASSWORD)` |
| `AppAuthorization` | `Basic base64(THRYVE_AUTH_ID:THRYVE_AUTH_SECRET)` |

Base URL : `https://api.thryve.de` (staging : à confirmer). Secrets → env vars / secrets Qovery, jamais dans le repo.

## Endpoints

| Étape | Requête | Retour |
|---|---|---|
| Créer/récupérer user | `POST /v5/accessToken` (form : `partnerUserID`) | `endUserId` (string) |
| URL widget connexion | `POST /widget/v6/connection` (JSON : `endUserId`, `locale`) | `data.url` (expire vite, iframe) |
| Données intraday | `POST /v5/dynamicEpochValues` (form : `authenticationToken`, `startTimestampUnix`, `endTimestampUnix` en ms, `dataSources=46`, `valueTypes=<GLUCOSE_ID>`) | JSON epoch values |

`GLUCOSE_ID` : **TODO** — à confirmer (Thryve ou découverte via `fetch-epoch.sh` sans filtre).

## Webhooks (dashboard Thryve → Webhooks)

- Événement : `notification.data.epoch.createupdate` (payload contient `dataSourceId`, `dataTypeIds`).
- Répondre **200/204 en < 2 s** (mettre en file puis traiter), 3 retries, désactivation si échecs répétés.
- Sur réception avec `dataSourceId = 46` → appeler `dynamicEpochValues` sur la fenêtre récente.
- Fallback : polling toutes les 5 min.

## Exemple de réponse

TODO — coller ici une réponse réelle de `scripts/thryve/out/epoch-*.json` (anonymisée).

## Scripts de test

`scripts/thryve/` : `create-user.sh`, `widget-url.sh`, `fetch-epoch.sh [heures] [valueTypes]`. Config dans `.env` (voir `.env.example`).
