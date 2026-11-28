// « Pour adoucir le pic » : des conseils choisis pour CE repas (aliments, glucides, gras, fibres, heure,
// glycémie de départ), et qui changent d'un repas à l'autre. Règles fixes, pas d'IA ; jamais de dose
// d'insuline. Repères : Fédération Française des Diabétiques, ADA Standards of Care (ordre des aliments,
// activité après le repas, boissons sucrées, repas gras).
import type { MealDraft } from '../api';
import { sumKnown } from './meals';

export type Tip = { id: string; emoji: string; text: string };

type Ctx = {
  words: string; // nom du plat + aliments, en minuscules
  carbs: number;
  fat: number | null;
  fiber: number | null;
  protein: number | null;
  hour: number;
  glucose: number | null; // glycémie au moment du repas
  peak: number | null; // pic prévu
};

const has = (c: Ctx, re: RegExp) => re.test(c.words);
const VEG = /salade|légume|crudit|tomate|courgette|brocoli|haricot vert|épinard|carotte|poivron|concombre|chou|ratatouille|soupe/;
const DRINK = /soda|coca|cola|limonade|jus|sirop|ice tea|thé glacé|smoothie|boisson/;
const DESSERT = /gâteau|dessert|glace|tarte|crêpe|biscuit|cookie|brownie|muffin|donut|beignet|bonbon|chocolat|tiramisu|mousse/;
const STARCH = /pâte|spaghetti|penne|riz|pain|baguette|pomme de terre|frite|purée|semoule|wrap|tortilla|pizza|burger|naan|nouille|ramen/;
const FATTY = /pizza|burger|raclette|frite|fromage|tartiflette|kebab|friture|frit|karaage|nugget|chips|carbonara|crème/;

const RULES: { tip: Tip; score: (c: Ctx) => number }[] = [
  { tip: { id: 'leger', emoji: '✅', text: 'Repas léger en glucides : ta courbe devrait rester calme. Bien joué.' },
    score: (c) => (c.carbs < 20 ? 6 : 0) },
  { tip: { id: 'depart-haut', emoji: '📈', text: 'Tu commences le repas déjà un peu haut. Une marche après et de l’eau t’aideront à redescendre ; je surveille avec toi.' },
    score: (c) => (c.glucose !== null && c.glucose > 180 ? 5 : 0) },
  { tip: { id: 'boisson', emoji: '💧', text: 'Le sucre liquide passe très vite dans le sang : avec de l’eau ou une boisson zéro, le pic sera bien plus doux.' },
    score: (c) => (has(c, DRINK) && !has(c, /zéro|zero|light|eau/) ? 5 : 0) },
  { tip: { id: 'gras-tard', emoji: '⏰', text: 'Repas riche en gras : la montée peut arriver plus tard, 3 à 5 h après. Ce n’est pas un raté, je garde un œil sur ta courbe jusque-là.' },
    score: (c) => ((c.fat ?? 0) >= 30 || has(c, FATTY) ? 4.5 : 0) },
  { tip: { id: 'fruit-entier', emoji: '🍎', text: 'Le fruit entier fait monter moins vite que le jus : ses fibres freinent le sucre.' },
    score: (c) => (has(c, /jus/) ? 3.5 : 0) },
  { tip: { id: 'dessert-plus-tard', emoji: '🍰', text: 'Le dessert peut attendre un peu, ou se partager : deux petites montées valent mieux qu’une grosse.' },
    score: (c) => (has(c, DESSERT) ? 3.5 : 0) },
  { tip: { id: 'legumes-dabord', emoji: '🥗', text: 'Commence par les légumes, puis les protéines, et garde les féculents pour la fin : dans cet ordre, la montée est plus douce.' },
    score: (c) => (has(c, VEG) && c.carbs >= 20 ? 3.5 : 0) },
  { tip: { id: 'legumes-ajouter', emoji: '🥦', text: 'La prochaine fois, ajoute une salade ou des légumes en entrée : leurs fibres ralentissent l’arrivée du sucre.' },
    score: (c) => (!has(c, VEG) && c.carbs >= 40 ? 3 : 0) },
  { tip: { id: 'marche', emoji: '🚶', text: '10 à 15 minutes de marche dans l’heure qui suit aident ton corps à utiliser ce sucre.' },
    score: (c) => (c.carbs >= 20 ? 2.5 : 0) },
  { tip: { id: 'balade-soir', emoji: '🌙', text: 'Une petite balade après le dîner aide aussi à passer une nuit plus stable.' },
    score: (c) => (c.hour >= 18 && c.carbs >= 20 ? 3 : 0) },
  { tip: { id: 'proteines-matin', emoji: '🍳', text: 'Le matin, le corps réagit souvent plus fort au sucre : un œuf, du fromage blanc ou un skyr avec ton petit-déj aident à lisser la courbe.' },
    score: (c) => (c.hour >= 4 && c.hour < 11 && c.carbs >= 30 ? 3.5 : 0) },
  { tip: { id: 'proteines', emoji: '🥚', text: 'Ajoute une source de protéines (œuf, yaourt, poulet, poisson, légumineuses) : elles ralentissent la montée.' },
    score: (c) => (c.protein !== null && c.protein < 12 && c.carbs >= 40 ? 3 : 0) },
  { tip: { id: 'fibres', emoji: '🫘', text: 'Un peu plus de fibres (légumineuses, légumes, fruit entier) et le pic s’étale au lieu de grimper d’un coup.' },
    score: (c) => (c.fiber !== null && c.fiber < 5 && c.carbs >= 40 ? 2.5 : 0) },
  { tip: { id: 'complet', emoji: '🌾', text: 'Essaie la version complète du riz, des pâtes ou du pain : même goût ou presque, montée plus douce.' },
    score: (c) => (has(c, /riz|pâte|spaghetti|penne|pain|baguette|nouille/) ? 2.5 : 0) },
  { tip: { id: 'al-dente', emoji: '🍝', text: 'Des pâtes al dente font monter moins vite que des pâtes très cuites.' },
    score: (c) => (has(c, /pâte|spaghetti|penne|tagliatelle|macaroni|fusilli/) ? 3 : 0) },
  { tip: { id: 'pain-en-plus', emoji: '🥖', text: 'Le pain s’ajoute vite aux autres féculents : avec des pâtes, du riz ou des pommes de terre, une tranche suffit.' },
    score: (c) => (has(c, /pain|baguette/) && has(c, /pâte|riz|pomme de terre|frite|purée/) ? 3 : 0) },
  { tip: { id: 'resservir', emoji: '🍽️', text: 'Belle assiette ! Si tu as encore faim, attends un quart d’heure avant de te resservir en féculents.' },
    score: (c) => (c.carbs >= 90 ? 3 : 0) },
  { tip: { id: 'moment-insuline', emoji: '💉', text: 'Pour un gros repas, le moment de ton injection compte. Demande à ton médecin quand la faire pour ce genre d’assiette.' },
    score: (c) => (c.carbs >= 70 ? 2 : 0) },
  { tip: { id: 'lentement', emoji: '🕰️', text: 'Prends ton temps : un repas mangé en 20 minutes ou plus fait monter plus progressivement.' },
    score: (c) => (c.carbs >= 30 ? 1.5 : 0) },
  { tip: { id: 'eau', emoji: '🥤', text: 'Bois de l’eau pendant et après le repas : ça aide ton corps quand la glycémie monte.' },
    score: (c) => (c.peak !== null && c.peak > 180 ? 2 : 0) },
  { tip: { id: 'riz-froid', emoji: '🍚', text: 'Le riz, les pâtes ou les pommes de terre refroidis puis réchauffés font un peu moins monter : pratique pour les restes.' },
    score: (c) => (has(c, STARCH) ? 1.5 : 0) },
];

// Petit hasard stable : le même repas garde les mêmes conseils, deux repas différents en ont d'autres.
function seeded(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h >>>= 0) % 1000) / 1000;
  };
}

export function mealTips(meal: MealDraft, glucose: number | null, peak: number | null, recent: string[], count = 3): Tip[] {
  const items = meal.items ?? [];
  const eaten = meal.eaten_at ? new Date(meal.eaten_at) : new Date();
  const ctx: Ctx = {
    words: [meal.dish_name, ...items.map((i) => i.name)].join(' · ').toLowerCase(),
    carbs: meal.totals.carbs_g ?? 0,
    fat: sumKnown(items, 'fat_g').value,
    fiber: sumKnown(items, 'fiber_g').value,
    protein: sumKnown(items, 'protein_g').value,
    hour: eaten.getHours(),
    glucose,
    peak,
  };
  const rand = seeded(meal.id);
  return RULES.map((r) => ({ tip: r.tip, s: r.score(ctx) }))
    .filter((x) => x.s > 0)
    // varier d'un repas à l'autre ; un conseil important pour CE repas (soda, gras, départ haut) reste prioritaire
    .map((x) => ({ ...x, s: x.s + rand() * 1.5 - (recent.includes(x.tip.id) && x.s < 4.5 ? 2.5 : 0) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, count)
    .map((x) => x.tip);
}
