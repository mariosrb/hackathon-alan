// Toutes les données de la maquette sont ici.
// Pour brancher le vrai modèle / Thryve / le capteur : remplacer ces valeurs par des appels API.

export const IMG = {
  moAvatar:
    'https://6vvt7k9n.twic.pics/v1/quality=85/image:website-assets/alan-alan-website:cec152229c43cb1e5e20e8613db2345081bbd47c/mo-avatar-7e1cfa642ad9cc2b.png',
  moWave:
    'https://6vvt7k9n.twic.pics/v1/quality=85/image:website-assets/alan-alan-website:cec152229c43cb1e5e20e8613db2345081bbd47c/marmot_smile-b8cf033f2973804b.png',
  pasta: 'https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?w=800&q=80',
};

export const USER = { firstName: 'Léa' };

export type Option = { id: string; label: string };

export const QUESTIONS = {
  pese: {
    title: 'Qu’est-ce qui te pèse le plus en ce moment ?',
    multi: true,
    options: [
      { id: 'repas', label: 'Les repas' },
      { id: 'hypos', label: 'Les hypos, la nuit' },
      { id: 'infos', label: 'Toutes ces infos' },
      { id: 'regard', label: 'Le regard des autres' },
      { id: 'materiel', label: 'Le matériel' },
      { id: 'demarches', label: 'Les démarches' },
    ],
  },
  repas: {
    title: 'Tes repas, c’est plutôt…',
    multi: false,
    options: [
      { id: 'maison', label: 'Fait maison' },
      { id: 'cantine', label: 'Cantine ou resto' },
      { id: 'varie', label: 'Ça varie beaucoup' },
      { id: 'saute', label: 'Je saute des repas' },
    ],
  },
  quotidien: {
    title: 'Ton quotidien, en quelques mots ?',
    multi: true,
    options: [
      { id: 'seul', label: 'Je vis seul·e' },
      { id: 'sport', label: 'Du sport régulier' },
      { id: 'horaires', label: 'Horaires décalés' },
      { id: 'alcool', label: 'Je bois de l’alcool de temps en temps' },
      { id: 'conduis', label: 'Je conduis souvent' },
      { id: 'rien', label: 'Rien de particulier' },
    ],
  },
  capteur: {
    title: 'Où en es-tu avec ton capteur de glucose ?',
    multi: false,
    options: [
      { id: 'porte', label: 'J’en porte déjà un' },
      { id: 'prescrit', label: 'Prescrit, pas posé' },
      { id: 'pasencore', label: 'Pas encore' },
      { id: 'quoi', label: 'C’est quoi ?' },
    ],
  },
} as const;

export type QuestionKey = keyof typeof QUESTIONS;

// Glycémie "en direct" (mg/dL) — à remplacer par le flux du capteur
export const LIVE = { value: 168, trend: 'up' as const, trendLabel: 'Monte doucement' };

export type Meal = {
  id: string;
  label: string;
  time: string;
  detail: string;
  carbs: number;
  photo?: string;
  emoji?: string;
  predicted: string;
  real?: string;
  status: 'ok' | 'en-cours';
};

export const MEALS_TODAY: Meal[] = [
  {
    id: 'pdj',
    label: 'Petit-déj',
    time: '8h',
    detail: 'Croissant, café au lait',
    carbs: 45,
    emoji: '🥐',
    predicted: 'pic moyen',
    real: '185, moyen',
    status: 'ok',
  },
];

// Ce que Mo "voit" sur la photo — à remplacer par la réponse du modèle de vision
export const DETECTED_FOODS = [
  { id: 'penne', name: 'Penne cuites', qty: 220, unit: 'g' },
  { id: 'bolo', name: 'Sauce bolognaise', qty: 120, unit: 'g' },
  { id: 'parm', name: 'Parmesan', qty: 10, unit: 'g' },
];

export const PARCOURS = [
  {
    week: 1,
    title: 'Les essentiels',
    steps: [
      { title: 'Mon diabète en 2 minutes', sub: 'Pourquoi ce n’est pas ta faute', done: true },
      { title: 'Estimer mes glucides', sub: 'Avec la photo, sans peser', done: true },
      { title: 'Lire les flèches de mon capteur', sub: '2 min · avec ta vraie courbe de ce matin', done: false, current: true },
      { title: 'Reconnaître une hypo et réagir', sub: 'La règle des 15 g · 3 min', done: false },
    ],
  },
  {
    week: 2,
    title: 'Ma vie de tous les jours',
    steps: [
      { title: 'Le sport sans stress', sub: '3 min', done: false },
      { title: 'L’alcool et la nuit', sub: '3 min', done: false },
      { title: 'Le dire au travail', sub: '2 min', done: false },
      { title: 'Dormir serein', sub: '2 min', done: false },
    ],
  },
  {
    week: 3,
    title: 'Les démarches, Alan s’en occupe',
    steps: [
      { title: 'Ma prise en charge à 100 %', sub: 'On remplit le dossier avec toi', done: false },
      { title: 'Trouver mon endocrinologue', sub: 'Près de chez toi, remboursé', done: false },
      { title: 'Mon permis de conduire', sub: 'Ce qui change, ce qu’il faut faire', done: false },
    ],
  },
];

// Réponses de Mo (à remplacer par un vrai LLM)
export const MO_ANSWERS: Record<string, string> = {
  'C’est grave si je monte à 210 ?':
    'Non, pas sur un pic court après un repas. Ce qui compte, c’est que tu redescendes dans ta zone en 2 à 3 h. D’après ta courbe, ce sera vers 15h. Je te préviens si ça ne redescend pas.',
  'Et si je fais du sport ce soir ?':
    'Bonne idée ! Le sport fait baisser la glycémie, parfois plusieurs heures après. Prends une petite collation à portée de main et je surveille ta courbe pendant et après la séance.',
  'Pourquoi je monte le matin ?':
    'C’est fréquent : au réveil, ton corps libère des hormones qui font monter le sucre. On appelle ça le « phénomène de l’aube ». Parles-en à ton médecin, il peut ajuster ton traitement.',
};
export const MO_DEFAULT =
  'Bonne question. Je regarde tes données et je te réponds simplement. (Ici, brancher le vrai modèle de Mo.)';
