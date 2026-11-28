# Scan de produits

On scanne le code-barres d'un produit, Mo répond par une couleur pour la glycémie :

| Couleur | Libellé | Sens |
|---|---|---|
| 🟢 `vert` | Bon choix | Peu d'effet sur la glycémie |
| 🟡 `jaune` | À modérer | Ça va, mais il faut compter ses glucides ou garder une petite portion |
| 🔴 `rouge` | À éviter | Sucres rapides : la glycémie risque de monter vite |
| ⚪ `gris` | Infos manquantes | L'étiquette n'indique pas les glucides ; proposer la photo de repas |

Chaque couleur vient avec **la phrase de Mo et ses raisons** (« 36 g de glucides pour 1 canette », « 11 g de sucres pour 100 ml : le sucre liquide passe très vite dans le sang »), les glucides de la portion, et un bouton possible « Je le mange » qui envoie ces glucides à la prévision de glycémie.

## D'où viennent les données

[Open Food Facts](https://fr.openfoodfacts.org) : base ouverte et gratuite, plus de 3 millions de produits, dont la plupart de ceux vendus en France, avec les valeurs de l'étiquette (glucides, sucres, fibres, protéines, lipides) et la portion indiquée. Pas de clé ni de compte. Licence ODbL : citer « Open Food Facts » à l'écran (champ `source`).

**Ce qui existe déjà :** Yuka et Open Food Facts notent les produits avec le Nutri-Score, pensé pour la santé générale, pas pour la glycémie. Un soda zéro y est mal noté alors qu'il ne fait pas monter la glycémie, et un jus d'orange 100 % y est bien noté alors qu'il la fait monter très vite. Les applis de comptage de glucides (mySugr, Carb Manager…) donnent des grammes, sans verdict simple. Notre couleur est calculée **pour la glycémie** et **sur la portion réellement mangée**. Le Nutri-Score reste renvoyé (`nutriscore`) pour qui veut l'afficher.

## Les règles de couleur

Pas d'IA ici : des règles fixes, instantanées, toujours identiques pour un même produit, et dont chaque couleur s'explique. Elles sont dans `rating.py` (seuils en tête de fichier).

Ce qui fait monter la glycémie, c'est la quantité de glucides mangée, et la vitesse à laquelle elle passe dans le sang. Les règles regardent donc la **portion**, la part de sucre du produit, et traitent à part les boissons sucrées.

| Couleur | Dès que |
|---|---|
| rouge | boisson à 5 g de sucres ou plus pour 100 ml, ou produit à 30 g de sucres ou plus pour 100 g, ou 25 g de sucres ou plus dans la portion |
| jaune | 15 g de glucides ou plus dans la portion, ou 8 g de sucres ou plus dans la portion, ou 15 g de sucres ou plus pour 100 g, ou boisson à 2,5 g de sucres ou plus pour 100 ml |
| vert | en dessous de tout ça |
| gris | glucides inconnus |

En plus de la couleur :

- **Vitesse** (`speed`) : `rapide` pour une boisson sucrée ou un produit surtout fait de sucre et peu gras ; `lente` s'il est riche en fibres (6 g pour 100 g ou plus) ou en lipides et protéines ; sinon `modérée`.
- **Conseil hypo** (`hypo_tip`) : si l'appli envoie la glycémie actuelle et qu'elle est sous 70 mg/dL, un produit sucré devient utile. Mo dit quelle quantité apporte les 15 g de sucre recommandés pour se resucrer (« 140 ml de ce produit… »), ou déconseille un produit trop gras, qui ralentit le sucre.
- **Jamais de dose d'insuline.** Les glucides de la portion sont donnés pour que la personne compte, comme d'habitude.

Résultats sur de vrais produits (testés le 28/11/2026) :

| Produit | Portion | Couleur |
|---|---|---|
| Coca-Cola | 330 ml, 36 g de glucides | rouge, rapide |
| Coca-Cola Zero, eau gazeuse | 330 ml / 250 ml, 0 g | vert |
| Jus d'orange 100 % sans pulpe | 150 ml, 14 g | rouge, rapide |
| Nutella | 1 cuillère (15 g), 9 g | rouge (56 g de sucres pour 100 g) |
| Biscuit Prince | 20 g, 14 g | rouge (32 g de sucres pour 100 g) |
| Chocolat noir Excellence | 12 g, 4 g | rouge, mais « monte plus doucement » (fibres, gras) |
| Barre Pitch | 39 g, 20 g | jaune |
| Penne (pâtes sèches) | 80 g crus, 58 g | jaune : « pense à compter ses glucides » |
| Pain de mie complet | 1 tranche (25 g), 11 g | vert ; 4 tranches : jaune |
| Skyr nature | 140 g, 6 g | vert |

## Lancer

Le scan est déjà monté dans le backend (`backend/glyco/routes/scan.py`) : rien à faire de plus que lancer le backend.

```bash
cd backend && uv run uvicorn glyco.api:app --reload
curl "localhost:8000/products/5449000000996"                  # Coca-Cola
curl "localhost:8000/products/5449000000996?glucose_mgdl=60"  # avec conseil hypo
curl "localhost:8000/products/3228857000166?portion=100"      # 4 tranches au lieu d'une

uvicorn scan.server:app --port 8002     # seul, depuis la racine du repo
python -m pytest scan/test_scan.py      # tests hors ligne
```

Dépendances : `fastapi` et `pydantic`, déjà dans le backend. Open Food Facts est appelé avec la bibliothèque standard.

## Côté front

Client prêt à l'emploi : `app/src/api/products.ts`, exporté par `app/src/api/index.ts`.

```ts
import { products } from './api';

const p = await products.scan('5449000000996', { glucose_mgdl: status.forecast.current?.glucose_mgdl });
p.rating.color;   // 'rouge'
await products.scan(p.barcode, { portion: 500 });   // la personne choisit une autre portion
await products.logAsMeal('me', p);                  // « Je le mange » : la prévision en tient compte
```

### L'écran

| Élément | Champ |
|---|---|
| Pastille de couleur et libellé | `rating.color` (`vert`, `jaune`, `rouge`, `gris`), `rating.label` |
| Phrase de Mo | `rating.headline` |
| Raisons (1 à 3 lignes) | `rating.reasons` |
| Conseil hypo, à mettre en avant | `rating.hypo_tip` (sinon `null`) |
| Produit | `name`, `brand`, `quantity`, `image_url` |
| Portion et sélecteur | `portion.label`, et `portion_options` (`amount` à renvoyer dans `?portion=`) |
| Glucides de la portion | `per_portion.carbs_g` (et `sugars_g`, `fiber_g`…) |
| Bouton « Je le mange » | `log_meal`, à envoyer tel quel à `POST /users/{id}/meals` (c'est ce que fait `logAsMeal`) |
| Mention de la source | `source` et lien `source_url` |

Erreurs (`detail` est une phrase à afficher) : `404` produit inconnu (« Tu peux le prendre en photo à la place » : proposer l'écran photo de repas), `422` code-barres invalide, `502` Open Food Facts injoignable ou saturé.

### Lire le code-barres avec la caméra

L'appli est une app iOS Capacitor : le plus fiable est le plugin natif **`@capacitor-mlkit/barcode-scanning`** (ML Kit de Google). Formats à activer : EAN-13, EAN-8, UPC-A, UPC-E. Ajouter `NSCameraUsageDescription` dans `ios/App/App/Info.plist`. Vérifier la version compatible avec Capacitor 8 avant d'installer.

Dans le navigateur, pendant le développement : Safari ne gère pas l'API `BarcodeDetector`. Utiliser `@zxing/browser`, ou prévoir un champ pour taper le code à la main, ce qui suffit pour la démo. Le backend n'a besoin que des chiffres du code (8 à 14).

## Limites

- Les valeurs sont celles saisies dans Open Food Facts par des contributeurs : quelques produits ont des erreurs ou des trous (couleur `gris`).
- Open Food Facts limite à 100 lectures de produit par minute. Le backend garde les produits déjà vus en mémoire et réessaie deux fois en cas de saturation.
- Les seuils sont pensés pour le diabète de type 1 et restent indicatifs : outil d'information, pas un avis médical.
