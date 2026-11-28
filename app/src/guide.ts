// Contenu de « Mon guide » (ex-Parcours) : 12 fiches pour vivre avec un diabète de type 1.
// Rédigé à partir de sources médicales (Fédération Française des Diabétiques, HAS, AJD, ameli, ADA, ISPAD,
// consensus international sur le temps dans la cible) : chaque fiche cite les siennes. À faire relire par
// l'équipe médicale d'Alan avant toute mise en production.
export type GuideSection = { heading: string; text?: string; bullets?: string[] };
export type GuideTopic = { id: string; emoji: string; title: string; sub: string; minutes: number; sections: GuideSection[]; sources: { label: string; url: string }[] };
export type GuideGroup = { title: string; topics: GuideTopic[] };

export const GUIDE_NAME = 'Mon guide';

export const GUIDE: GuideGroup[] = [
  {
    title: 'Les bases',
    topics: [
      {
        id: 'hypo',
        emoji: '🍬',
        title: 'Corriger une hypo',
        sub: 'La règle des 15 : 15 g de sucre, 15 minutes',
        minutes: 2,
        sections: [
          {
            heading: 'C’est quoi ?',
            text: 'Une hypo, c’est quand ton glucose passe sous 70 mg/dL (0,70 g/L). Sous 54 mg/dL (0,54 g/L), elle est plus marquée : on agit tout de suite. Ça arrive à toutes les personnes sous insuline, ce n’est pas une faute.',
          },
          {
            heading: 'Les signes',
            bullets: [
              'Sueurs, tremblements, pâleur',
              'Grosse faim, faiblesse, vision floue',
              'Humeur qui change : irritabilité, tristesse ou euphorie',
            ],
            text: 'Ils varient d’une personne à l’autre. En cas de doute, une glycémie au doigt confirme.',
          },
          {
            heading: 'La règle des 15',
            bullets: [
              'Arrête ce que tu fais et assieds-toi (en voiture : gare-toi).',
              'Prends 15 g de sucre rapide : 3 morceaux de sucre, ou 15 cl de jus de fruits ou de soda non light, ou 1 cuillère à soupe de miel ou de confiture.',
              'Attends 15 minutes, puis recontrôle. Toujours sous 70 ? Recommence.',
            ],
          },
          {
            heading: 'Quand ça remonte',
            text: 'Si ton prochain repas est loin, une petite collation aide à tenir. Évite le chocolat pour te resucrer : son gras ralentit le sucre. Garde toujours du sucre sur toi.',
          },
          {
            heading: 'Si c’est sévère',
            text: 'Si la personne ne peut plus avaler ou perd connaissance : rien dans la bouche (risque d’étouffement). Un proche formé peut donner le glucagon, et on appelle le 15 ou le 112. Montre-le à ton entourage à l’avance.',
          },
        ],
        sources: [
          { label: 'Fédération Française des Diabétiques – Hypoglycémie', url: 'https://www.federationdesdiabetiques.org/diabete/glycemie/hypoglycemie' },
          { label: 'ADA – Standards of Care 2025, section 6 (niveaux d’hypoglycémie)', url: 'https://pubmed.ncbi.nlm.nih.gov/39651981/' },
          { label: 'ADA – Hypoglycemia (fiche patient, règle des 15)', url: 'https://professional.diabetes.org/sites/dpro/files/2025-05/hypoglycemia-patient-5-27-25.pdf' },
        ],
      },
      {
        id: 'hyper-cetones',
        emoji: '📈',
        title: 'Hyper et cétones',
        sub: 'Quand un glucose haut mérite qu’on agisse',
        minutes: 1,
        sections: [
          {
            heading: 'Une hyper, ça arrive',
            text: 'Au-dessus de 180 mg/dL (1,80 g/L), tu es au-dessus de ta cible. Un repas, du stress, une maladie, un oubli : ça arrive à tout le monde. On corrige selon ce que ton médecin t’a indiqué, sans culpabiliser.',
          },
          {
            heading: 'Les signes',
            bullets: [
              'Soif, envie d’uriner souvent',
              'Fatigue, bouche sèche',
              'Crampes, perte de poids si ça dure',
            ],
          },
          {
            heading: 'Au-dessus de 250 : les cétones',
            text: 'Si tu dépasses 250 mg/dL (2,50 g/L) sans explication, ou si tu es malade, mesure tes cétones, de préférence dans le sang. Avec une pompe, vérifie aussi que l’insuline passe bien (cathéter, réservoir).',
          },
          {
            heading: 'Lire tes cétones (sang)',
            bullets: [
              'Moins de 0,6 mmol/L : normal.',
              'De 0,6 à 1,5 : applique ton plan de correction, bois de l’eau, recontrôle dans 1 à 2 h.',
              'Plus de 1,5 : appelle ton équipe soignante.',
              '3 ou plus : c’est une urgence.',
            ],
          },
          {
            heading: 'Appelle le 15 si',
            bullets: [
              'Nausées, vomissements ou mal au ventre',
              'Respiration rapide, haleine qui sent l’acétone',
              'Grosse fatigue ou confusion',
              'Cétones à 3 mmol/L ou plus',
            ],
          },
        ],
        sources: [
          { label: 'Santé.fr – Acidocétose diabétique', url: 'https://www.sante.fr/acidocetose-diabetique' },
          { label: 'ISPAD 2022 – Sick day management (cétones, seuils)', url: 'https://ispad.org/asset/6551D05A-156C-4772-A32A6D663FCFC2D4' },
          { label: 'AJD – L’activité physique (contrôle des cétones au-dessus de 250 mg/dL)', url: 'https://www.ajd-diabete.fr/vivre-avec-un-diabete-de-type-1/prise-en-charge-du-diabete-de-type-1/lactivite-physique/' },
        ],
      },
      {
        id: 'fleches',
        emoji: '🧭',
        title: 'Lire les flèches du capteur',
        sub: 'Savoir où va ton glucose, pas seulement où il est',
        minutes: 2,
        sections: [
          {
            heading: 'Le chiffre et la flèche',
            text: 'Le chiffre dit où tu es. La flèche dit où tu vas, et à quelle vitesse. C’est souvent elle qui t’aide le plus à anticiper.',
          },
          {
            heading: 'Sur un FreeStyle Libre',
            bullets: [
              '→ Stable : moins de 1 mg/dL par minute.',
              '↗ ou ↘ : 1 à 2 mg/dL par minute, soit environ 15 à 30 mg/dL en 15 min.',
              '↑ ou ↓ : plus de 2 mg/dL par minute, soit plus de 30 mg/dL en 15 min.',
            ],
          },
          {
            heading: 'Sur un Dexcom',
            bullets: [
              '→ Stable, ↗ ↘ de 1 à 2 mg/dL par minute.',
              '↑ ou ↓ : 2 à 3 mg/dL par minute.',
              '⇈ ou ⇊ : plus de 3 mg/dL par minute, soit plus de 90 mg/dL en 30 min.',
            ],
          },
          {
            heading: 'Les bons réflexes',
            bullets: [
              '120 mg/dL avec ↓ : une hypo peut arriver vite, garde ton sucre à portée.',
              'Après un repas, une flèche qui monte est normale.',
              'Avant de conduire, de faire du sport ou de dormir, regarde la flèche, pas que le chiffre.',
              'Si tes sensations ne collent pas avec l’écran, contrôle au doigt.',
            ],
          },
          {
            heading: 'Pour aller plus loin',
            text: 'Certaines équipes apprennent à ajuster les doses selon la flèche. Ne le fais que si ton médecin te l’a expliqué.',
          },
        ],
        sources: [
          { label: 'Abbott – Que signifient les flèches de tendance (FreeStyle Libre)', url: 'https://www.freestyle.abbott/en-ph/support/what-is-a-trend-arrow-and-what-does-it-tell-users.html' },
          { label: 'Clinical Diabetes – Tableau des flèches Dexcom et Libre (PMC7755046)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7755046/table/T3' },
          { label: 'Dexcom – Trend arrows and treatment decisions', url: 'https://www.dexcom.com/all-access/dexcom-cgm-explained/trend-arrow-and-treatment-decisions' },
        ],
      },
      {
        id: 'temps-cible',
        emoji: '🎯',
        title: 'Ton temps dans la cible',
        sub: '70–180 mg/dL : le repère clé de ton capteur',
        minutes: 1,
        sections: [
          {
            heading: 'C’est quoi ?',
            text: 'C’est la part du temps où ton glucose est entre 70 et 180 mg/dL (0,70 à 1,80 g/L). Ton appli le calcule, idéalement sur les 14 derniers jours.',
          },
          {
            heading: 'Les repères internationaux',
            bullets: [
              'Plus de 70 % du temps dans la cible (environ 17 h par jour)',
              'Moins de 4 % sous 70 mg/dL (moins d’1 h par jour)',
              'Moins de 1 % sous 54 mg/dL (moins de 15 min par jour)',
              'Moins de 25 % au-dessus de 180, dont moins de 5 % au-dessus de 250',
            ],
          },
          {
            heading: 'Chaque progrès compte',
            text: 'Gagner 5 % de temps dans la cible, c’est déjà un vrai bénéfice pour ta santé. Ce sont des objectifs, pas une note : ton médecin peut les adapter à toi.',
          },
          {
            heading: 'Et l’HbA1c ?',
            text: 'C’est ta moyenne sur environ 3 mois, mesurée par une prise de sang. 70 % de temps dans la cible correspond à peu près à une HbA1c de 7 %. Ton objectif à toi, c’est ton médecin qui le fixe avec toi.',
          },
        ],
        sources: [
          { label: 'Battelino et al. – International Consensus on Time in Range, Diabetes Care 2019', url: 'https://diabetesjournals.org/care/article/42/8/1593/36184/Clinical-Targets-for-Continuous-Glucose-Monitoring' },
          { label: 'ADA – Standards of Care 2025, section 6 (objectifs glycémiques)', url: 'https://pubmed.ncbi.nlm.nih.gov/39651981/' },
          { label: 'ISPAD 2022 – Glycemic targets', url: 'https://ispad.org/asset/EE44BDC2-3FD6-4D7B-9A4B9F719F4CFA25' },
        ],
      },
    ],
  },
  {
    title: 'Au quotidien',
    topics: [
      {
        id: 'glucides',
        emoji: '🍝',
        title: 'Compter les glucides',
        sub: 'Savoir ce qui fait monter ton glucose, et quand',
        minutes: 2,
        sections: [
          {
            heading: 'Où sont les glucides ?',
            bullets: [
              'Féculents : pain, pâtes, riz, pommes de terre, céréales, légumes secs',
              'Fruits, lait et yaourts',
              'Sucreries, gâteaux, boissons sucrées et jus',
            ],
            text: 'Viande, poisson, œufs et matières grasses en contiennent très peu.',
          },
          {
            heading: 'Lire une étiquette',
            text: 'Regarde la ligne « Glucides », pas seulement « dont sucres ». Elle est donnée pour 100 g : adapte à ta portion. Exemple : des pâtes à 70 g de glucides pour 100 g, une portion de 80 g crue = environ 56 g.',
          },
          {
            heading: 'La vitesse compte aussi',
            text: 'L’index glycémique dit à quelle vitesse un aliment fait monter le glucose. Les fibres, les légumes et les protéines ralentissent la montée. Des pâtes al dente montent moins vite que des pâtes trop cuites.',
          },
          {
            heading: 'Les repas gras',
            text: 'Pizza, raclette, burger : le gras peut retarder la montée de plusieurs heures. Une hausse 3 à 5 h après, ce n’est pas ta faute, c’est le repas. Parles-en avec ton équipe pour savoir comment t’adapter.',
          },
          {
            heading: 'Petit à petit',
            text: 'Personne ne compte parfaitement. Ton capteur te montre comment ton corps réagit. Ton équipe ou un diététicien peut t’apprendre à relier tes glucides à ton insuline.',
          },
        ],
        sources: [
          { label: 'Fédération Française des Diabétiques – L’index glycémique', url: 'https://planalimentaire.federationdesdiabetiques.org/familles-aliment/lindex-glycemique/' },
          { label: 'AJD – L’alimentation', url: 'https://www.ajd-diabete.fr/vivre-avec-un-diabete-de-type-1/prise-en-charge-du-diabete-de-type-1/lalimentation/' },
          { label: 'ISPAD 2022 – Nutritional management (graisses et protéines)', url: 'https://ispad.org/asset/D089A57E-7EF2-4466-A07D1F62D2F47120' },
        ],
      },
      {
        id: 'sport',
        emoji: '🏃',
        title: 'Le sport, sereinement',
        sub: 'Bouger sans te faire surprendre par une hypo',
        minutes: 1,
        sections: [
          {
            heading: 'Bonne nouvelle',
            text: 'Presque tous les sports sont possibles. L’effort fait souvent baisser le glucose, pendant et dans les heures qui suivent. Il suffit d’anticiper.',
          },
          {
            heading: 'Avant de commencer',
            bullets: [
              'Sous 90 mg/dL : prends 10 à 20 g de glucides et attends que ça remonte.',
              'Entre 90 et 125 : 10 à 20 g de glucides avant un effort d’endurance.',
              'Entre 125 et 250 : c’est parti.',
              'Au-dessus de 250 sans explication : mesure d’abord tes cétones.',
            ],
          },
          {
            heading: 'Pas de sport si',
            text: 'Tes cétones sont à 1,5 mmol/L ou plus. Entre 0,6 et 1,5, corrige d’abord selon ton plan. Le sport ne remplace pas l’insuline.',
          },
          {
            heading: 'Pendant et après',
            bullets: [
              'Du sucre et de l’eau toujours à portée.',
              'Une compétition ou un effort très intense peut faire monter le glucose (adrénaline) : c’est normal.',
              'L’hypo peut arriver jusqu’à 24 h après, surtout la nuit. Contrôle au coucher : sous 120 mg/dL, une collation est souvent conseillée.',
            ],
          },
          {
            heading: 'Adapter l’insuline',
            text: 'Réduire une dose avant ou après l’effort peut aider. Demande à ton médecin un plan adapté à ton sport.',
          },
        ],
        sources: [
          { label: 'AJD – L’activité physique', url: 'https://www.ajd-diabete.fr/vivre-avec-un-diabete-de-type-1/prise-en-charge-du-diabete-de-type-1/lactivite-physique/' },
          { label: 'ISPAD 2018 – Exercise in children and adolescents with diabetes (Adolfsson et al.)', url: 'https://ispad.org/asset/93D0208C-5A00-47B8-B9CB436460BAEF0C' },
          { label: 'Ameli – Diabète de l’enfant et de l’ado : la vie au quotidien', url: 'https://www.ameli.fr/assure/sante/themes/diabete-type-1-enfant-adolescent/vie-quotidienne' },
        ],
      },
      {
        id: 'soirees-alcool',
        emoji: '🥂',
        title: 'Soirées et alcool',
        sub: 'Profiter de la soirée et passer une nuit tranquille',
        minutes: 2,
        sections: [
          {
            heading: 'Ce que fait l’alcool',
            text: 'Ton foie s’occupe d’abord d’éliminer l’alcool et libère moins de sucre. Le risque d’hypo augmente, parfois des heures après : jusqu’à 24 h, souvent pendant la nuit.',
          },
          {
            heading: 'Pendant la soirée',
            bullets: [
              'Mange des glucides avant et pendant, évite de boire à jeun.',
              'Regarde ton glucose avant, pendant et après.',
              'Alterne avec de l’eau.',
              'Danser, c’est du sport : ça fait baisser aussi.',
            ],
          },
          {
            heading: 'Préviens quelqu’un',
            text: 'Une hypo peut ressembler à de l’ivresse. Qu’au moins une personne sache que tu as un diabète, où est ton sucre, et qu’il faut appeler le 15 si tu ne réponds plus. Le glucagon marche moins bien après de l’alcool.',
          },
          {
            heading: 'Avant de dormir',
            bullets: [
              'Contrôle ton glucose et prends une collation si besoin.',
              'Garde ton alarme basse activée et ton téléphone près de toi.',
              'Le matin, ne saute pas le petit-déjeuner.',
              'Et bien sûr, pas de volant.',
            ],
          },
          {
            heading: 'Les repères',
            text: 'Pour tout le monde : pas plus de 2 verres par jour, pas tous les jours, et 10 par semaine maximum. Un verre = 25 cl de bière à 5 %, 12,5 cl de vin ou 3 cl d’alcool fort.',
          },
        ],
        sources: [
          { label: 'Fédération Française des Diabétiques – Diabète et alcool', url: 'https://www.federationdesdiabetiques.org/federation/actualites/alcool-et-diabete' },
          { label: 'CHU Sainte-Justine – Diabète et alcool (dépliant)', url: 'https://www.chusj.org/getmedia/0f2e55a6-9019-481f-82a1-42c79652d30a/depliant_diabete_Alcool.pdf.aspx?ext=.pdf' },
          { label: 'Ameli – Diabète de l’enfant et de l’ado : la vie au quotidien', url: 'https://www.ameli.fr/assure/sante/themes/diabete-type-1-enfant-adolescent/vie-quotidienne' },
        ],
      },
      {
        id: 'malade',
        emoji: '🤒',
        title: 'Les jours où tu es malade',
        sub: 'Rhume, fièvre, gastro : ce qui change',
        minutes: 1,
        sections: [
          {
            heading: 'Pourquoi ça bouge',
            text: 'Fièvre et infections font souvent monter le glucose. Une gastro peut au contraire le faire baisser. Dans les deux cas, on surveille de plus près.',
          },
          {
            heading: 'La règle d’or',
            text: 'N’arrête jamais complètement ton insuline, même si tu manges peu. Les doses peuvent changer : suis ce que ton médecin t’a indiqué.',
          },
          {
            heading: 'Surveille plus souvent',
            bullets: [
              'Ton glucose toutes les 1 à 2 h.',
              'Tes cétones (sang) toutes les 2 à 4 h, et dès que tu dépasses 250 mg/dL.',
              'Bois souvent, par petites gorgées : boissons sucrées si tu es sous 250 mg/dL, eau au-dessus.',
            ],
          },
          {
            heading: 'Avec une pompe',
            text: 'Si l’insuline ne passe plus, les cétones montent en quelques heures. Au moindre doute, change cathéter et réservoir, et suis ton plan de secours.',
          },
          {
            heading: 'Appelle vite si',
            bullets: [
              'Tu vomis depuis plus de 2 h ou tu n’arrives pas à boire.',
              'Tes cétones restent au-dessus de 1,5 mmol/L malgré la correction.',
              'Ton glucose ne remonte pas au-dessus de 70 mg/dL.',
              'Grosse fatigue, confusion ou respiration rapide : appelle le 15 ou le 112.',
            ],
          },
        ],
        sources: [
          { label: 'ISPAD 2022 – Sick day management (Phelan et al.)', url: 'https://ispad.org/asset/6551D05A-156C-4772-A32A6D663FCFC2D4' },
          { label: 'Santé.fr – Acidocétose diabétique', url: 'https://www.sante.fr/acidocetose-diabetique' },
        ],
      },
    ],
  },
  {
    title: 'Ta vie',
    topics: [
      {
        id: 'voyage',
        emoji: '✈️',
        title: 'Voyager l’esprit léger',
        sub: 'Avion, chaleur, décalage horaire : la check-list',
        minutes: 1,
        sections: [
          {
            heading: 'Avant de partir',
            bullets: [
              'Fais le point avec ton médecin, surtout s’il y a un décalage horaire : il t’aidera à caler tes horaires d’insuline.',
              'Ordonnance à ton nom et certificat médical en français et en anglais.',
              'Carte Vitale, ou carte européenne d’assurance maladie en Europe, et une assurance voyage qui couvre le diabète.',
            ],
          },
          {
            heading: 'Dans ton sac',
            bullets: [
              'Insuline, capteurs, stylos et aiguilles pour tout le séjour, plus une réserve.',
              'Sucre, collations, glucagon, lecteur de secours et bandelettes.',
              'Répartis le matériel dans deux sacs, au cas où l’un se perd.',
            ],
          },
          {
            heading: 'À l’aéroport',
            text: 'L’insuline voyage en cabine, jamais en soute : le froid peut l’abîmer. Tu as le droit de l’emporter, présente-la avec ton ordonnance au contrôle. Avec une pompe, signale-la à l’agent.',
          },
          {
            heading: 'Chaleur et froid',
            text: 'Ta réserve d’insuline se garde au frigo (2 à 8 °C), jamais au congélateur. Le stylo entamé reste à température ambiante, selon sa notice. Au-delà de 30 °C dehors, prends une trousse isotherme.',
          },
        ],
        sources: [
          { label: 'Fédération Française des Diabétiques – Voyager avec un diabète', url: 'https://www.federationdesdiabetiques.org/export-pdf/930' },
          { label: 'Fédération Française des Diabétiques – Le transport de l’insuline', url: 'https://www.federationdesdiabetiques.org/export-pdf/928' },
          { label: 'DGAC – Guide Diabète et aéroport', url: 'https://www.ecologie.gouv.fr/sites/default/files/documents/guide_diabete_aeroport.pdf' },
        ],
      },
      {
        id: 'conduire',
        emoji: '🚗',
        title: 'Conduire en sécurité',
        sub: 'Le bon réflexe avant de partir, et le permis',
        minutes: 1,
        sections: [
          {
            heading: 'Avant de prendre le volant',
            bullets: [
              'Regarde ton glucose et ta flèche.',
              'Bas, ou en train de descendre vite ? Resucre-toi avant de partir.',
              'Beaucoup d’équipes conseillent d’être au moins à 90 mg/dL (0,90 g/L) pour démarrer.',
              'Sur un long trajet, contrôle toutes les 2 h.',
            ],
          },
          {
            heading: 'Si l’hypo arrive en route',
            text: 'Gare-toi dès que possible, coupe le moteur et applique la règle des 15. Une fois ton glucose au-dessus de 90, attends encore 30 à 45 minutes : les réflexes reviennent après le chiffre.',
          },
          {
            heading: 'Dans la voiture',
            text: 'Du sucre dans la boîte à gants, ton lecteur à portée de main. Et pas d’alcool avant de conduire.',
          },
          {
            heading: 'Ce que dit le permis',
            text: 'Sous insuline, la loi prévoit une visite chez un médecin agréé par la préfecture. Ton permis est alors valable de 6 mois à 5 ans, puis se renouvelle. C’est une formalité, pas une sanction. Après une hypo sévère (avec l’aide de quelqu’un), parles-en à ton médecin avant de reconduire.',
          },
        ],
        sources: [
          { label: 'Fédération Française des Diabétiques – FAQ Permis de conduire', url: 'https://www.federationdesdiabetiques.org/information/aspects-juridiques-sociaux/foire-aux-questions-permis-de-conduire' },
          { label: 'Fédération Française des Diabétiques – Infographie Diabète et permis', url: 'https://www.federationdesdiabetiques.org/public/content/1/doc/Infographie%20permis%20de%20conduire%202026%20VDEF.pdf' },
          { label: 'Fédération Française des Diabétiques – Hypoglycémie (au volant)', url: 'https://www.federationdesdiabetiques.org/diabete/glycemie/hypoglycemie' },
          { label: 'HUG – Conduisez votre véhicule sans risque', url: 'https://www.hug.ch/vivre-avec-diabete/conduisez-votre-vehicule-sans-risque' },
        ],
      },
      {
        id: 'moral',
        emoji: '💬',
        title: 'Le moral et la charge mentale',
        sub: 'Beaucoup à porter ? Tu n’as pas à le faire en solo',
        minutes: 2,
        sections: [
          {
            heading: 'C’est normal d’en avoir marre',
            text: 'Penser au diabète plusieurs fois par jour, c’est fatigant. Lassitude, colère, peur des hypos : c’est très fréquent. Ça porte un nom, la détresse liée au diabète, et on peut être aidé.',
          },
          {
            heading: 'Un chiffre n’est pas une note',
            text: 'Un glucose haut ou bas, c’est une information, pas un échec. Regarde la tendance sur plusieurs jours plutôt que chaque valeur. Le stress (un examen, une compétition) peut aussi faire monter ton glucose.',
          },
          {
            heading: 'En parler autour de toi',
            text: 'Tu choisis à qui tu le dis, et quand. Une ou deux personnes de confiance qui savent t’aider en cas d’hypo, c’est déjà beaucoup.',
          },
          {
            heading: 'Où trouver de l’aide',
            bullets: [
              'Ton médecin ou ton diabétologue : parles-en à ta prochaine visite.',
              'Mon soutien psy : 12 séances par an chez un psychologue partenaire, sans ordonnance, prises en charge par l’Assurance Maladie et ta complémentaire.',
              'Écoute Solidaire (Fédération Française des Diabétiques) : 01 84 79 21 56, tous les jours de 10 h à 20 h, avec des bénévoles qui vivent avec un diabète.',
            ],
          },
          {
            heading: 'Si ça va vraiment mal',
            text: 'Si tu as des idées noires, appelle le 3114, gratuit, 24 h/24. En cas de danger immédiat, le 15 ou le 112.',
          },
        ],
        sources: [
          { label: 'Fédération Française des Diabétiques – Détresse liée au diabète', url: 'https://www.federationdesdiabetiques.org/diabete/le-diabete-et-la-sante-mentale/detresse-liee-au-diabete-comprendre-et-agir-pour-mieux-vivre' },
          { label: 'Ameli – Mon soutien psy', url: 'https://www.ameli.fr/assure/actualites/sante-mentale-mon-soutien-psy-pour-un-accompagnement-psychologique-accessible-tous' },
          { label: 'AJD – L’activité physique (stress et adrénaline)', url: 'https://www.ajd-diabete.fr/vivre-avec-un-diabete-de-type-1/prise-en-charge-du-diabete-de-type-1/lactivite-physique/' },
          { label: '3114 – Numéro national de prévention du suicide', url: 'https://3114.fr' },
        ],
      },
      {
        id: 'droits',
        emoji: '🛡️',
        title: 'Tes droits : 100 % et capteurs',
        sub: 'ALD, remboursements, école, travail : l’essentiel',
        minutes: 2,
        sections: [
          {
            heading: 'Le diabète est une ALD',
            text: 'Le diabète fait partie des affections de longue durée. Ton médecin traitant remplit un protocole de soins : tes soins liés au diabète sont alors pris en charge à 100 % sur la base des tarifs de la Sécu, sans avance de frais.',
          },
          {
            heading: 'Ce qu’il faut savoir',
            bullets: [
              'Couvert : insuline, stylos, pompe, bandelettes, consultations liées au diabète.',
              'Pas couvert à 100 % : les dépassements d’honoraires et les soins sans lien avec le diabète. Les franchises restent dues.',
              'Le protocole se renouvelle (jusqu’à 10 ans) : pense à mettre à jour ta carte Vitale.',
            ],
          },
          {
            heading: 'Les capteurs',
            text: 'Les capteurs comme le FreeStyle Libre sont remboursés sur ordonnance si tu es sous pompe ou au moins 3 injections par jour. Les règles varient selon le modèle et changent souvent : ton diabétologue sait lequel te convient.',
          },
          {
            heading: 'École et travail',
            bullets: [
              'À l’école : un PAI (projet d’accueil individualisé) organise resucrage, insuline, cantine et sorties.',
              'Au travail : aucune obligation de le dire à ton employeur ou à tes collègues.',
              'Le médecin du travail est tenu au secret et peut proposer des aménagements.',
            ],
          },
          {
            heading: 'Une question ?',
            text: 'Le service Diabète & Droits de la Fédération Française des Diabétiques répond de façon anonyme et confidentielle : 01 40 09 24 25 (mardi 8 h–12 h 30, jeudi 13 h 30–18 h).',
          },
        ],
        sources: [
          { label: 'Fédération Française des Diabétiques – L’affection de longue durée (ALD)', url: 'https://www.federationdesdiabetiques.org/information/aspects-juridiques-sociaux/l-affection-de-longue-duree' },
          { label: 'Fédération Française des Diabétiques – ALD : remboursements et reste à charge', url: 'https://www.federationdesdiabetiques.org/information/aspects-juridiques-sociaux/remboursement-affection-longue-duree' },
          { label: 'Fédération Française des Diabétiques – FreeStyle Libre Select remboursé (indications)', url: 'https://www.federationdesdiabetiques.org/export-pdf/13854' },
          { label: 'Service-public.fr – Prise en charge d’une ALD', url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F34068' },
          { label: 'Ameli – Diabète et vie professionnelle', url: 'https://www.ameli.fr/assure/sante/themes/diabete-adulte/diabete-vivre-quotidien/vie-pratique/diabete-vie-professionnelle' },
          { label: 'Ameli – Diabète de l’enfant et de l’ado : la vie au quotidien (PAI)', url: 'https://www.ameli.fr/assure/sante/themes/diabete-type-1-enfant-adolescent/vie-quotidienne' },
        ],
      },
    ],
  },
];
