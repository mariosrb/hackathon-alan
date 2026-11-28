// Choisir quelle fiche du guide proposer (onglet Mon guide et carte « À lire aujourd'hui »).
import { GUIDE, type GuideTopic } from '../guide';
import { GUIDE_EN } from '../guide.en';
import { lang } from './i18n';

// Réponse à « Qu'est-ce qui te pèse le plus ? » → la fiche à lire en premier
const FIRST_FOR: Record<string, string> = { repas: 'glucides', hypos: 'hypo', infos: 'temps-cible', regard: 'moral', materiel: 'fleches', demarches: 'droits' };

export const guide = () => (lang() === 'en' ? GUIDE_EN : GUIDE);
export const ALL_TOPICS = (): GuideTopic[] => guide().flatMap((g) => g.topics);
export const topicById = (id: string | undefined) => ALL_TOPICS().find((t) => t.id === id);

// La fiche du jour : la première non lue, en commençant par celle qui répond à ce qui pèse le plus
export function suggestedTopic(pese: string[], read: string[]): GuideTopic {
  const first = pese.map((p) => FIRST_FOR[p]).find((id) => id && !read.includes(id));
  const all = ALL_TOPICS();
  return topicById(first) ?? all.find((t) => !read.includes(t.id)) ?? all[0];
}
