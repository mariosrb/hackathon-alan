// Contenus fixes de l'app (textes, parcours, réponses de Mo de démo).
// Les données vivantes (glycémie, prévision, repas, photo) viennent du backend : voir src/api/.
import moAvatar from './assets/mo-avatar.png';
import moWave from './assets/mo-wave.png';
import { t } from './lib/i18n';

// Images de Mo, embarquées dans l'app (pas de téléchargement au lancement)
export const IMG = { moAvatar, moWave };

export const USER = { firstName: 'Léa' };

export type Option = { id: string; label: string };

// Les 4 questions de l'onboarding, dans la langue de l'app (même forme dans les deux langues, mêmes id)
export function questions() {
  return {
    pese: {
      title: t('Qu’est-ce qui te pèse le plus en ce moment ?', 'What weighs on you most right now?'),
      multi: true,
      options: [
        { id: 'repas', label: t('Les repas', 'Meals') },
        { id: 'hypos', label: t('Les hypos, la nuit', 'Lows, at night') },
        { id: 'infos', label: t('Toutes ces infos', 'All this information') },
        { id: 'regard', label: t('Le regard des autres', 'What others think') },
        { id: 'materiel', label: t('Le matériel', 'The devices') },
        { id: 'demarches', label: t('Les démarches', 'The paperwork') },
      ],
    },
    repas: {
      title: t('Tes repas, c’est plutôt…', 'Your meals are mostly…'),
      multi: false,
      options: [
        { id: 'maison', label: t('Fait maison', 'Home-cooked') },
        { id: 'cantine', label: t('Cantine ou resto', 'Canteen or restaurant') },
        { id: 'varie', label: t('Ça varie beaucoup', 'It varies a lot') },
        { id: 'saute', label: t('Je saute des repas', 'I skip meals') },
      ],
    },
    quotidien: {
      title: t('Ton quotidien, en quelques mots ?', 'Your daily life, in a few words?'),
      multi: true,
      options: [
        { id: 'seul', label: t('Je vis seul·e', 'I live alone') },
        { id: 'sport', label: t('Du sport régulier', 'Regular sport') },
        { id: 'horaires', label: t('Horaires décalés', 'Irregular hours') },
        { id: 'alcool', label: t('Je bois de l’alcool de temps en temps', 'I drink alcohol now and then') },
        { id: 'conduis', label: t('Je conduis souvent', 'I drive often') },
        { id: 'rien', label: t('Rien de particulier', 'Nothing in particular') },
      ],
    },
    capteur: {
      title: t('Où en es-tu avec ton capteur de glucose ?', 'Where are you with your glucose sensor?'),
      multi: false,
      options: [
        { id: 'porte', label: t('J’en porte déjà un', 'I already wear one') },
        { id: 'prescrit', label: t('Prescrit, pas posé', 'Prescribed, not on yet') },
        { id: 'pasencore', label: t('Pas encore', 'Not yet') },
        { id: 'quoi', label: t('C’est quoi ?', 'What’s that?') },
      ],
    },
  };
}

export type QuestionKey = keyof ReturnType<typeof questions>;

// Réponses de Mo de secours (si le backend ou Claude ne répond pas), par id de question
export function moAnswers(): Record<string, string> {
  return {
    q210: t('Non, pas sur un pic court après un repas. Ce qui compte, c’est que tu redescendes dans ta zone en 2 à 3 h. D’après ta courbe, ce sera vers 15h. Je te préviens si ça ne redescend pas.',
      'No, not for a short peak after a meal. What matters is that you come back into your range within 2 to 3 hours. From your curve, that will be around 3 pm. I’ll let you know if it doesn’t come down.'),
    sport: t('Bonne idée ! Le sport fait baisser la glycémie, parfois plusieurs heures après. Prends une petite collation à portée de main et je surveille ta courbe pendant et après la séance.',
      'Good idea! Exercise lowers your glucose, sometimes several hours later. Keep a small snack at hand and I’ll watch your curve during and after the session.'),
    matin: t('C’est fréquent : au réveil, ton corps libère des hormones qui font monter le sucre. On appelle ça le « phénomène de l’aube ». Parles-en à ton médecin, il peut ajuster ton traitement.',
      'It’s common: when you wake up, your body releases hormones that raise your sugar. It’s called the “dawn phenomenon”. Talk to your doctor about it, they can adjust your treatment.'),
  };
}
export const moDefault = () =>
  t('Bonne question. Je regarde tes données et je te réponds simplement. (Ici, brancher le vrai modèle de Mo.)', 'Good question. I’m looking at your data and I’ll answer simply. (Plug in Mo’s real model here.)');
