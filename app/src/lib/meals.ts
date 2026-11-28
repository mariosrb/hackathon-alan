// Petits utilitaires d'affichage des repas.
const EMOJI: Record<string, string> = {
  'Petit-déj': '🥐', Déjeuner: '🍝', Goûter: '🍪', Dîner: '🍲', Collation: '🍎',
  Breakfast: '🥐', Lunch: '🍝', 'Afternoon snack': '🍪', Dinner: '🍲', Snack: '🍎',
};

export const mealEmoji = (label: string) => EMOJI[label] ?? '🍽️';

export const grams = (v: number | null | undefined) => (v === null || v === undefined ? '—' : `${Math.round(v)} g`);

// Total d'un nutriment sur les aliments connus. meal/ met le total à null dès qu'un aliment n'a pas de valeur
// (ex. une sauce estimée) ; ici on additionne ce qu'on connaît et on le signale par « ≈ ».
type Nutrient = 'fat_g' | 'protein_g' | 'fiber_g' | 'kcal';
export function sumKnown(items: { nutrients?: Partial<Record<Nutrient, number | null>> | null }[], key: Nutrient) {
  const values = items.map((i) => i.nutrients?.[key]).filter((v): v is number => typeof v === 'number');
  if (!values.length) return { value: null, partial: false };
  return { value: values.reduce((a, b) => a + b, 0), partial: values.length < items.length };
}

export const approxGrams = (s: { value: number | null; partial: boolean }) => (s.value === null ? '—' : `${s.partial ? '≈ ' : ''}${Math.round(s.value)} g`);

// Un vrai repas a des glucides ; une ligne avec seulement de l'insuline (bolus de correction) n'en est pas un.
export const isMeal = (m: { carbs: number | null }) => (m.carbs ?? 0) > 0;
