// « Pour adoucir le pic » : des conseils choisis pour CE repas (aliments, glucides, gras, fibres, heure,
// glycémie de départ), et qui changent d'un repas à l'autre. Règles fixes, pas d'IA ; jamais de dose
// d'insuline. Repères : Fédération Française des Diabétiques, ADA Standards of Care (ordre des aliments,
// activité après le repas, boissons sucrées, repas gras).
import type { MealDraft } from '../api';
import { sumKnown } from './meals';
import { t } from './i18n';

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
const VEG = /salade|salad|légume|vegetable|veggie|crudit|tomato|zucchini|courgette|broccoli|green bean|spinach|carrot|pepper|cucumber|cabbage|ratatouille|soup|tomate|brocoli|haricot vert|épinard|carotte|poivron|concombre|chou|soupe/;
const DRINK = /soda|coca|cola|limonade|lemonade|jus|juice|sirop|syrup|ice tea|iced tea|thé glacé|smoothie|boisson|drink/;
const DESSERT = /gâteau|cake|dessert|glace|ice cream|tarte|pie|crêpe|pancake|biscuit|cookie|brownie|muffin|donut|doughnut|beignet|bonbon|candy|sweets|chocolat|chocolate|tiramisu|mousse/;
const STARCH = /pâte|pasta|spaghetti|penne|riz|rice|pain|bread|baguette|pomme de terre|potato|frite|fries|purée|mash|semoule|couscous|wrap|tortilla|pizza|burger|naan|nouille|noodle|ramen/;
const FATTY = /pizza|burger|raclette|frite|fries|fromage|cheese|tartiflette|kebab|friture|frit|fried|karaage|nugget|chips|carbonara|crème|cream/;

const rules = (): { tip: Tip; score: (c: Ctx) => number }[] => [
  { tip: { id: 'leger', emoji: '✅', text: t('Repas léger en glucides : ta courbe devrait rester calme. Bien joué.', 'Light on carbs: your curve should stay calm. Nicely done.') },
    score: (c) => (c.carbs < 20 ? 6 : 0) },
  { tip: { id: 'depart-haut', emoji: '📈', text: t('Tu commences le repas déjà un peu haut. Une marche après et de l’eau t’aideront à redescendre ; je surveille avec toi.', 'You’re starting this meal a bit high. A walk afterwards and some water will help you come back down; I’m keeping an eye on it with you.') },
    score: (c) => (c.glucose !== null && c.glucose > 180 ? 5 : 0) },
  { tip: { id: 'boisson', emoji: '💧', text: t('Le sucre liquide passe très vite dans le sang : avec de l’eau ou une boisson zéro, le pic sera bien plus doux.', 'Liquid sugar hits your blood very fast: with water or a zero-sugar drink, the peak will be much gentler.') },
    score: (c) => (has(c, DRINK) && !has(c, /zéro|zero|light|eau|water|diet/) ? 5 : 0) },
  { tip: { id: 'gras-tard', emoji: '⏰', text: t('Repas riche en gras : la montée peut arriver plus tard, 3 à 5 h après. Ce n’est pas un raté, je garde un œil sur ta courbe jusque-là.', 'A rich, fatty meal: the rise can come later, 3 to 5 hours after. It’s not a miss, I’ll keep watching your curve until then.') },
    score: (c) => ((c.fat ?? 0) >= 30 || has(c, FATTY) ? 4.5 : 0) },
  { tip: { id: 'fruit-entier', emoji: '🍎', text: t('Le fruit entier fait monter moins vite que le jus : ses fibres freinent le sucre.', 'Whole fruit raises glucose more slowly than juice: its fibre slows down the sugar.') },
    score: (c) => (has(c, /jus|juice/) ? 3.5 : 0) },
  { tip: { id: 'dessert-plus-tard', emoji: '🍰', text: t('Le dessert peut attendre un peu, ou se partager : deux petites montées valent mieux qu’une grosse.', 'Dessert can wait a little, or be shared: two small rises are better than one big one.') },
    score: (c) => (has(c, DESSERT) ? 3.5 : 0) },
  { tip: { id: 'legumes-dabord', emoji: '🥗', text: t('Commence par les légumes, puis les protéines, et garde les féculents pour la fin : dans cet ordre, la montée est plus douce.', 'Start with the vegetables, then the protein, and keep the starchy foods for last: in that order, the rise is gentler.') },
    score: (c) => (has(c, VEG) && c.carbs >= 20 ? 3.5 : 0) },
  { tip: { id: 'legumes-ajouter', emoji: '🥦', text: t('La prochaine fois, ajoute une salade ou des légumes en entrée : leurs fibres ralentissent l’arrivée du sucre.', 'Next time, add a salad or some vegetables as a starter: their fibre slows down the sugar.') },
    score: (c) => (!has(c, VEG) && c.carbs >= 40 ? 3 : 0) },
  { tip: { id: 'marche', emoji: '🚶', text: t('10 à 15 minutes de marche dans l’heure qui suit aident ton corps à utiliser ce sucre.', 'A 10 to 15 minute walk within the hour after eating helps your body use this sugar.') },
    score: (c) => (c.carbs >= 20 ? 2.5 : 0) },
  { tip: { id: 'balade-soir', emoji: '🌙', text: t('Une petite balade après le dîner aide aussi à passer une nuit plus stable.', 'A short stroll after dinner also helps you have a steadier night.') },
    score: (c) => (c.hour >= 18 && c.carbs >= 20 ? 3 : 0) },
  { tip: { id: 'proteines-matin', emoji: '🍳', text: t('Le matin, le corps réagit souvent plus fort au sucre : un œuf, du fromage blanc ou un skyr avec ton petit-déj aident à lisser la courbe.', 'In the morning, your body often reacts more strongly to sugar: an egg, cottage cheese or skyr with your breakfast helps smooth the curve.') },
    score: (c) => (c.hour >= 4 && c.hour < 11 && c.carbs >= 30 ? 3.5 : 0) },
  { tip: { id: 'proteines', emoji: '🥚', text: t('Ajoute une source de protéines (œuf, yaourt, poulet, poisson, légumineuses) : elles ralentissent la montée.', 'Add a source of protein (egg, yogurt, chicken, fish, legumes): it slows the rise.') },
    score: (c) => (c.protein !== null && c.protein < 12 && c.carbs >= 40 ? 3 : 0) },
  { tip: { id: 'fibres', emoji: '🫘', text: t('Un peu plus de fibres (légumineuses, légumes, fruit entier) et le pic s’étale au lieu de grimper d’un coup.', 'A bit more fibre (legumes, vegetables, whole fruit) and the peak spreads out instead of shooting up.') },
    score: (c) => (c.fiber !== null && c.fiber < 5 && c.carbs >= 40 ? 2.5 : 0) },
  { tip: { id: 'complet', emoji: '🌾', text: t('Essaie la version complète du riz, des pâtes ou du pain : même goût ou presque, montée plus douce.', 'Try the whole-grain version of rice, pasta or bread: almost the same taste, a gentler rise.') },
    score: (c) => (has(c, /riz|rice|pâte|pasta|spaghetti|penne|pain|bread|baguette|nouille|noodle/) ? 2.5 : 0) },
  { tip: { id: 'al-dente', emoji: '🍝', text: t('Des pâtes al dente font monter moins vite que des pâtes très cuites.', 'Al dente pasta raises glucose more slowly than very soft pasta.') },
    score: (c) => (has(c, /pâte|pasta|spaghetti|penne|tagliatelle|macaroni|fusilli/) ? 3 : 0) },
  { tip: { id: 'pain-en-plus', emoji: '🥖', text: t('Le pain s’ajoute vite aux autres féculents : avec des pâtes, du riz ou des pommes de terre, une tranche suffit.', 'Bread adds up fast on top of other starchy foods: with pasta, rice or potatoes, one slice is enough.') },
    score: (c) => (has(c, /pain|bread|baguette/) && has(c, /pâte|pasta|riz|rice|pomme de terre|potato|frite|fries|purée|mash/) ? 3 : 0) },
  { tip: { id: 'resservir', emoji: '🍽️', text: t('Belle assiette ! Si tu as encore faim, attends un quart d’heure avant de te resservir en féculents.', 'What a plate! If you’re still hungry, wait fifteen minutes before having more starchy food.') },
    score: (c) => (c.carbs >= 90 ? 3 : 0) },
  { tip: { id: 'moment-insuline', emoji: '💉', text: t('Pour un gros repas, le moment de ton injection compte. Demande à ton médecin quand la faire pour ce genre d’assiette.', 'For a big meal, the timing of your injection matters. Ask your doctor when to take it for this kind of plate.') },
    score: (c) => (c.carbs >= 70 ? 2 : 0) },
  { tip: { id: 'lentement', emoji: '🕰️', text: t('Prends ton temps : un repas mangé en 20 minutes ou plus fait monter plus progressivement.', 'Take your time: a meal eaten over 20 minutes or more raises glucose more gradually.') },
    score: (c) => (c.carbs >= 30 ? 1.5 : 0) },
  { tip: { id: 'eau', emoji: '🥤', text: t('Bois de l’eau pendant et après le repas : ça aide ton corps quand la glycémie monte.', 'Drink water during and after the meal: it helps your body when your glucose goes up.') },
    score: (c) => (c.peak !== null && c.peak > 180 ? 2 : 0) },
  { tip: { id: 'riz-froid', emoji: '🍚', text: t('Le riz, les pâtes ou les pommes de terre refroidis puis réchauffés font un peu moins monter : pratique pour les restes.', 'Rice, pasta or potatoes that have been cooled and then reheated raise glucose a little less: handy for leftovers.') },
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
  return rules().map((r) => ({ tip: r.tip, s: r.score(ctx) }))
    .filter((x) => x.s > 0)
    // varier d'un repas à l'autre ; un conseil important pour CE repas (soda, gras, départ haut) reste prioritaire
    .map((x) => ({ ...x, s: x.s + rand() * 1.5 - (recent.includes(x.tip.id) && x.s < 4.5 ? 2.5 : 0) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, count)
    .map((x) => x.tip);
}
