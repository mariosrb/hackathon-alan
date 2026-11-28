# FreeStyle Libre 3 → LibreLinkUp — intégration (handoff back-end)

Statut : **validé en réel** le 2026-11-28 (105 mg/dL lu via API). Source principale de la démo. Thryve = optionnel (voir `thryve-integration.md`).

## Flux

```
Capteur Libre 3 ──BT──> app FreeStyle Libre 3 ──(~1 min)──> cloud LibreView ──> API LibreLinkUp ──poll 60 s──> back-end
```

Compte utilisé = **compte suiveur** LibreLinkUp (invité depuis l'app Libre 3 du porteur), pas le compte du porteur.

## Auth

1. `POST https://api-fr.libreview.io/llu/auth/login` — body JSON `{email, password}`
   - Headers : `Content-Type: application/json`, `product: llu.android`, `version: 4.16.0`
   - Si `data.redirect == true` → refaire sur `api-{data.region}.libreview.io` (pour nous : `fr`)
   - Garder `data.authTicket.token` (Bearer, durée limitée → re-login si 401) et `data.user.id`
2. Requêtes suivantes : mêmes headers + `Authorization: Bearer <token>` + `Account-Id: sha256(user.id)` (hex)

## Endpoints

| Requête | Usage |
|---|---|
| `GET /llu/connections` | liste des patients suivis → `data[0].patientId` |
| `GET /llu/connections/{patientId}/graph` | mesure actuelle + historique ~12 h |

## Format réponse `/graph` (réel, anonymisé)

```json
{
  "status": 0,
  "data": {
    "connection": {
      "targetLow": 70,
      "targetHigh": 180,
      "glucoseMeasurement": {
        "Timestamp": "11/28/2026 1:40:29 PM",
        "FactoryTimestamp": "11/28/2026 12:40:29 PM",
        "ValueInMgPerDl": 105,
        "TrendArrow": 3,
        "MeasurementColor": 1,
        "isHigh": false,
        "isLow": false
      }
    },
    "graphData": [ { "Timestamp": "...", "ValueInMgPerDl": 0 } ]
  }
}
```

- `Timestamp` = heure locale du téléphone ; `FactoryTimestamp` = UTC. Format `M/D/YYYY h:mm:ss AM/PM`.
- `TrendArrow` : 1 ↓↓ chute rapide · 2 ↓ · 3 → stable · 4 ↑ · 5 ↑↑ montée rapide.
- `MeasurementColor` : 1 dans la cible · 2 hors cible (haut/bas modéré) · 3 critique (à confirmer sur données réelles).
- `graphData` : vide juste après la pose du capteur, se remplit au fil des heures (1 point / 15 min env.).

## Erreurs connues

| Réponse | Cause |
|---|---|
| `status: 4` | conditions non acceptées dans l'app LibreLinkUp |
| `status: 920` | version client trop ancienne → monter `version` |
| `data: []` sur `/connections` | invitation pas acceptée |
| 429 | trop de requêtes → rester à 1 req/min |

## Recommandations back-end

- Poll toutes les 60 s, cache du token, re-login sur 401.
- Dédupliquer sur `FactoryTimestamp`.
- API non officielle Abbott : OK démo hackathon, pas production. Secrets en env vars / secrets Qovery.

Script de référence : `scripts/libre/fetch.sh` (`--watch` pour poll continu).
