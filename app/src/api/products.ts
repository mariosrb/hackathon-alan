// Scan tab: barcode -> green / yellow / red for blood glucose (backend: /products/{barcode}, module ../scan).
// The barcode itself is read by the camera on the phone; the backend only needs its digits.
import { enc, http, q } from './client';

export type ProductColor = 'vert' | 'jaune' | 'rouge' | 'gris';

export interface ProductNutrients {
  carbs_g: number | null;
  sugars_g: number | null;
  fiber_g: number | null;
  protein_g: number | null;
  fat_g: number | null;
  kcal: number | null;
}

export interface ScannedProduct {
  barcode: string;
  name: string;
  brand: string | null;
  quantity: string | null; // package size, "330 ml"
  image_url: string | null;
  nutriscore: string | null;
  rating: {
    color: ProductColor;
    label: string; // "Bon choix" | "À modérer" | "À éviter" | "Infos manquantes"
    headline: string; // Mo's sentence, shown under the colour
    reasons: string[]; // 1 to 3 short lines
    speed: 'rapide' | 'modérée' | 'lente' | null;
    hypo_tip: string | null; // only when glucose_mgdl < 70 was sent
  };
  portion: { amount: number; unit: 'g' | 'ml'; label: string; source: 'étiquette' | 'portion type' | 'choisie' };
  portion_options: { amount: number; label: string }[];
  per_portion: ProductNutrients;
  per_100: ProductNutrients;
  log_meal: { carbs_g: number; description: string } | null; // body to log it as eaten
  source: string;
  source_url: string;
}

export const products = {
  // portion: grams (or ml) eaten, default = the label's serving. glucose_mgdl: current glucose, for the hypo tip.
  scan: (barcode: string, opts: { portion?: number; glucose_mgdl?: number } = {}) => {
    const params: Record<string, number> = {};
    if (opts.portion) params.portion = opts.portion;
    if (opts.glucose_mgdl) params.glucose_mgdl = Math.round(opts.glucose_mgdl);
    return http.get<ScannedProduct>(`/products/${enc(barcode)}${Object.keys(params).length ? q(params) : ''}`, 15000);
  },
  // "Je le mange": logs the portion's carbs so the glucose forecast takes it into account
  logAsMeal: (userId: string, product: ScannedProduct) =>
    product.log_meal ? http.post(`/users/${enc(userId)}/meals`, product.log_meal) : Promise.resolve(null),
};
