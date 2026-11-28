# Chiffres et graphiques pour la présentation

Tout vient des scripts du repo (aucun chiffre tapé à la main sans source). Graphiques en PNG 16:9
dans `charts/`, données brutes dans `data/`. Régénérer les graphiques :
`backend/.venv/bin/python presentation/make_charts.py`.

## Les données

- **234 enregistrements, environ 220 personnes, environ 4 000 jours de capteur** : 66 DT1,
  120 DT2, 24 prédiabète, 23 sans diabète (5 datasets publics), plus les 90 jours de Dexcom de
  notre ami (reconstruits depuis son PDF Clarity, moyenne 159,5 contre 159 mg/dL dans le rapport).
  → `data/datasets.csv`
- Le dataset Thryve (1 000 personnes, montres) ne contient pas de glycémie : Thryve sert aux
  connecteurs et au contexte sommeil/activité.

## Les chiffres clés

Erreur typique (RMSE) en mg/dL, médiane par personne, testée sur les 30 % les plus récents des
données de chaque personne. → `data/forecast_metrics.csv`

| Diabète de type 1 | 30 min | 60 min |
|---|---|---|
| Sans modèle (la glycémie ne bouge pas) | 21,7 | 35,8 |
| **Nouvel utilisateur, 1er jour** (modèle entraîné sans son dataset) | **18,4** | **31,8** |
| **Avec l'historique de la personne** | **16,5** | **29,0** |
| Erreur relative (MARD), avec historique | 8,9 % | 16,2 % |
| Prévisions en zones A+B de la grille de Clarke | 98,4 % | 95,7 % |

- Erreur 19 à 35 % plus faible que sans modèle selon l'horizon (15 à 120 min).
- DT2 : 10,4 mg/dL à 30 min (contre 15,7 sans modèle).
- Bande d'incertitude « 80 % » : 79 % des valeurs réelles tombent dedans chez les DT1.
  → `data/band_calibration.csv`
- Repère : la littérature (OhioT1DM, avec insuline et repas) atteint environ 18 mg/dL à 30 min.

**Alertes d'hypo** (risque de passer sous 70 dans l'heure > 50 %), DT1. → `data/alert_metrics.csv`

| | Hypos annoncées ≥ 5 min avant | Avance médiane | Alertes justes | Alertes par jour |
|---|---|---|---|---|
| Avec historique (680 épisodes) | 91 % | 20 min | 57 % | 2,1 |
| Nouvel utilisateur, 1er jour | 88 % | 15 min | 52 % | 2,3 |
| Notre ami | 89 % | 20 min | 45 % | 3,1 |

- AUROC 0,93 chez les DT1, 0,91 chez l'ami.
- Pics au-dessus de 250 (DT1) : 89 % annoncés, 25 min d'avance médiane, 57 % d'alertes justes.
- Une alerte « juste » = la glycémie passe vraiment sous 70 dans l'heure qui suit.

**Signaux précoces** → `data/signals.csv`

| | Soirée > 250 si 17 h > 180 | si 17 h < 140 | Hypo dans l'heure si baisse ≥ 3 mg/dL/min | en temps normal |
|---|---|---|---|---|
| Notre ami (90 jours) | 83 % | 22 % | 30 % | 7 % |
| DT1 (2 274 jours) | 43 % | 10 % | 23 % | 8 % |
| DT2 (1 313 jours) | 38 % | 3 % | 10 % | 3 % |

Chez notre ami, sur 30 jours, l'appli trouve seule son créneau à risque (19 h-21 h) et le moment
où le voir venir (17 h) : selon la période de 30 jours, 56 à 74 % des soirées dépassent 250 quand il
est au-dessus de 180 à 17 h.

**Ce qui réduit l'erreur** (prévision à 60 min) → `data/ablation.csv`

- Sans insuline (DT2, prédiabète) : la photo du repas fait baisser l'erreur de 12 %, tout
  ensemble de 15 %.
- DT1 : le repas aide peu (−1 %), car l'insuline du repas compense ; le profil de la personne : −4 %.
- La montre (pas, FC) n'améliore pas la prévision à 30-60 min (15,2 → 15,1 sur HUPA-UCM). Elle sert
  au contexte de la journée.
- Chronos-2 (modèle de fondation d'Amazon, sans entraînement) : 18,3 contre 17,3 pour notre modèle ;
  les combiner n'apporte rien.

## Les graphiques

| Fichier | Message |
|---|---|
| `charts/1_alerte_hypo_exemple.png` | Exemple réel : Mo donne 90 % de risque d'hypo, l'hypo arrive 60 min plus tard |
| `charts/2_erreur_par_horizon.png` | Erreur 19 à 35 % plus faible que sans modèle, nouvel utilisateur inclus |
| `charts/3_signaux_precoces.png` | Le signal de 17 h et la descente rapide, chez l'ami, les DT1 et les DT2 |
| `charts/4_ce_qui_reduit_l_erreur.png` | La photo du repas compte surtout sans insuline |
| `charts/5_profil_ami.png` | Profil horaire de l'ami sur 90 jours : la soirée est le moment à risque |

## Démo live conseillée

1. `POST /demo/replay` scénario `hypo` (DT1 public) à vitesse 60 : Mo prévient environ 20 min
   avant l'hypo, puis passe en urgence.
2. Scénario `evening` sur les données de l'ami (`history_days: 30`) : à 18 h, Mo annonce le
   créneau à risque de 20 h-22 h (61 % des soirées sur ses 30 jours précédents), puis le pic.
3. Si le capteur Libre de l'équipe est branché : `/users/me/status` en direct.

## À dire honnêtement

- Pas un dispositif médical : aucune dose, l'alarme du capteur reste la référence.
- Les chiffres « notre ami » portent sur une seule personne, sans insuline ni repas notés.
- Le tracé de l'ami vient du PDF Clarity (environ 9 % des points interpolés) ; l'export CSV
  donnera des chiffres plus propres.
- Sources : HUPA-UCM, AZT1D, Shanghai T1DM/T2DM (CC BY 4.0), BIG IDEAs (ODC-By), CGMacros
  (CC BY-NC-SA 4.0).
