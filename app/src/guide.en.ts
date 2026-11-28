// English version of “Mon guide” (see ./guide.ts): the same 12 topics for living with type 1 diabetes,
// with the same ids, emojis, durations and sources, in the same order. Written from medical sources
// (Fédération Française des Diabétiques, HAS, AJD, ameli, ADA, ISPAD, international consensus on time
// in range). To be reviewed by Alan’s medical team before any production release.
import type { GuideGroup } from './guide';

export const GUIDE_NAME_EN = 'My guide';

export const GUIDE_EN: GuideGroup[] = [
  {
    title: 'The basics',
    topics: [
      {
        id: 'hypo',
        emoji: '🍬',
        title: 'Treating a hypo',
        sub: 'The 15-15 rule: 15 g of sugar, 15 minutes',
        minutes: 2,
        sections: [
          {
            heading: 'What is it?',
            text: 'A hypo is when your glucose drops below 70 mg/dL (0.70 g/L). Below 54 mg/dL (0.54 g/L), it’s more pronounced: act right away. It happens to everyone on insulin. It’s not your fault.',
          },
          {
            heading: 'The signs',
            bullets: [
              'Sweating, shaking, looking pale',
              'Strong hunger, weakness, blurred vision',
              'Mood changes: irritability, sadness or euphoria',
            ],
            text: 'They vary from person to person. If in doubt, a finger-prick test will confirm it.',
          },
          {
            heading: 'The 15-15 rule',
            bullets: [
              'Stop what you’re doing and sit down (if you’re driving, pull over).',
              'Take 15 g of fast-acting sugar: 3 sugar cubes, or 150 ml of fruit juice or regular (not diet) soda, or 1 tablespoon of honey or jam.',
              'Wait 15 minutes, then check again. Still below 70? Do it again.',
            ],
          },
          {
            heading: 'Once it’s back up',
            text: 'If your next meal is a while away, a small snack helps keep you steady. Avoid chocolate to bring your sugar up: its fat slows the sugar down. Always keep some sugar on you.',
          },
          {
            heading: 'If it’s severe',
            text: 'If the person can no longer swallow or passes out: nothing in their mouth (risk of choking). Someone close who has been trained can give glucagon, and you call 15 (SAMU) or 112. Show the people around you how, ahead of time.',
          },
        ],
        sources: [
          { label: 'Fédération Française des Diabétiques – Hypoglycémie', url: 'https://www.federationdesdiabetiques.org/diabete/glycemie/hypoglycemie' },
          { label: 'ADA – Standards of Care 2025, section 6 (hypoglycemia levels)', url: 'https://pubmed.ncbi.nlm.nih.gov/39651981/' },
          { label: 'ADA – Hypoglycemia (patient handout, 15-15 rule)', url: 'https://professional.diabetes.org/sites/dpro/files/2025-05/hypoglycemia-patient-5-27-25.pdf' },
        ],
      },
      {
        id: 'hyper-cetones',
        emoji: '📈',
        title: 'Highs and ketones',
        sub: 'When high glucose means it’s time to act',
        minutes: 1,
        sections: [
          {
            heading: 'Highs happen',
            text: 'Above 180 mg/dL (1.80 g/L), you’re above your target range. A meal, stress, being sick, forgetting something: it happens to everyone. You correct it the way your doctor showed you, with no guilt.',
          },
          {
            heading: 'The signs',
            bullets: [
              'Thirst, needing to pee often',
              'Tiredness, dry mouth',
              'Cramps, weight loss if it goes on',
            ],
          },
          {
            heading: 'Above 250: ketones',
            text: 'If you’re above 250 mg/dL (2.50 g/L) for no clear reason, or if you’re sick, check your ketones, ideally with a blood test. With a pump, also check that the insulin is getting through (infusion set, reservoir).',
          },
          {
            heading: 'Reading your ketones (blood)',
            bullets: [
              'Below 0.6 mmol/L: normal.',
              'From 0.6 to 1.5: follow your correction plan, drink water, check again in 1 to 2 h.',
              'Above 1.5: call your care team.',
              '3 or more: it’s an emergency.',
            ],
          },
          {
            heading: 'Call 15 (SAMU) if',
            bullets: [
              'Nausea, vomiting or stomach pain',
              'Fast breathing, breath that smells of acetone',
              'Extreme tiredness or confusion',
              'Ketones at 3 mmol/L or more',
            ],
          },
        ],
        sources: [
          { label: 'Santé.fr – Acidocétose diabétique', url: 'https://www.sante.fr/acidocetose-diabetique' },
          { label: 'ISPAD 2022 – Sick day management (ketones, thresholds)', url: 'https://ispad.org/asset/6551D05A-156C-4772-A32A6D663FCFC2D4' },
          { label: 'AJD – L’activité physique (contrôle des cétones au-dessus de 250 mg/dL)', url: 'https://www.ajd-diabete.fr/vivre-avec-un-diabete-de-type-1/prise-en-charge-du-diabete-de-type-1/lactivite-physique/' },
        ],
      },
      {
        id: 'fleches',
        emoji: '🧭',
        title: 'Reading your sensor’s arrows',
        sub: 'Know where your glucose is heading, not just where it is',
        minutes: 2,
        sections: [
          {
            heading: 'The number and the arrow',
            text: 'The number tells you where you are. The arrow tells you where you’re heading, and how fast. It’s often the arrow that helps you most to plan ahead.',
          },
          {
            heading: 'On a FreeStyle Libre',
            bullets: [
              '→ Stable: less than 1 mg/dL per minute.',
              '↗ or ↘: 1 to 2 mg/dL per minute, so about 15 to 30 mg/dL in 15 min.',
              '↑ or ↓: more than 2 mg/dL per minute, so more than 30 mg/dL in 15 min.',
            ],
          },
          {
            heading: 'On a Dexcom',
            bullets: [
              '→ Stable, ↗ ↘ from 1 to 2 mg/dL per minute.',
              '↑ or ↓: 2 to 3 mg/dL per minute.',
              '⇈ or ⇊: more than 3 mg/dL per minute, so more than 90 mg/dL in 30 min.',
            ],
          },
          {
            heading: 'Good habits',
            bullets: [
              '120 mg/dL with ↓: a hypo can come quickly, keep your sugar close.',
              'After a meal, a rising arrow is normal.',
              'Before driving, exercising or going to sleep, look at the arrow, not just the number.',
              'If how you feel doesn’t match the screen, do a finger-prick check.',
            ],
          },
          {
            heading: 'Going further',
            text: 'Some care teams teach how to adjust doses based on the arrow. Only do it if your doctor has explained it to you.',
          },
        ],
        sources: [
          { label: 'Abbott – What is a trend arrow? (FreeStyle Libre)', url: 'https://www.freestyle.abbott/en-ph/support/what-is-a-trend-arrow-and-what-does-it-tell-users.html' },
          { label: 'Clinical Diabetes – Dexcom and Libre trend arrow table (PMC7755046)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7755046/table/T3' },
          { label: 'Dexcom – Trend arrows and treatment decisions', url: 'https://www.dexcom.com/all-access/dexcom-cgm-explained/trend-arrow-and-treatment-decisions' },
        ],
      },
      {
        id: 'temps-cible',
        emoji: '🎯',
        title: 'Your time in range',
        sub: '70–180 mg/dL: your sensor’s key benchmark',
        minutes: 1,
        sections: [
          {
            heading: 'What is it?',
            text: 'It’s the share of time your glucose stays between 70 and 180 mg/dL (0.70 to 1.80 g/L). Your app works it out, ideally over the last 14 days.',
          },
          {
            heading: 'The international targets',
            bullets: [
              'More than 70% of the time in range (about 17 h a day)',
              'Less than 4% below 70 mg/dL (under 1 h a day)',
              'Less than 1% below 54 mg/dL (under 15 min a day)',
              'Less than 25% above 180, including less than 5% above 250',
            ],
          },
          {
            heading: 'Every bit of progress counts',
            text: 'Gaining 5% more time in range is already a real benefit for your health. These are goals, not a grade: your doctor can adjust them for you.',
          },
          {
            heading: 'And HbA1c?',
            text: 'It’s your average over about 3 months, measured with a blood test. 70% time in range roughly matches an HbA1c of 7%. Your own target is something your doctor sets together with you.',
          },
        ],
        sources: [
          { label: 'Battelino et al. – International Consensus on Time in Range, Diabetes Care 2019', url: 'https://diabetesjournals.org/care/article/42/8/1593/36184/Clinical-Targets-for-Continuous-Glucose-Monitoring' },
          { label: 'ADA – Standards of Care 2025, section 6 (glycemic targets)', url: 'https://pubmed.ncbi.nlm.nih.gov/39651981/' },
          { label: 'ISPAD 2022 – Glycemic targets', url: 'https://ispad.org/asset/EE44BDC2-3FD6-4D7B-9A4B9F719F4CFA25' },
        ],
      },
    ],
  },
  {
    title: 'Day to day',
    topics: [
      {
        id: 'glucides',
        emoji: '🍝',
        title: 'Counting carbs',
        sub: 'Know what raises your glucose, and when',
        minutes: 2,
        sections: [
          {
            heading: 'Where are the carbs?',
            bullets: [
              'Starchy foods: bread, pasta, rice, potatoes, cereals, beans and lentils',
              'Fruit, milk and yogurt',
              'Candy, cakes, sugary drinks and juice',
            ],
            text: 'Meat, fish, eggs and fats contain very little.',
          },
          {
            heading: 'Reading a label',
            text: 'Look at the “Carbohydrate” line, not just “of which sugars”. It’s given per 100 g: adjust it to your portion. Example: for pasta with 70 g of carbs per 100 g, an 80 g portion (uncooked) = about 56 g.',
          },
          {
            heading: 'Speed matters too',
            text: 'The glycemic index tells you how fast a food raises your glucose. Fiber, vegetables and protein slow the rise. Al dente pasta raises it more slowly than overcooked pasta.',
          },
          {
            heading: 'Fatty meals',
            text: 'Pizza, raclette, burgers: fat can delay the rise by several hours. A rise 3 to 5 h later isn’t your fault, it’s the meal. Talk to your care team to find out how to adapt.',
          },
          {
            heading: 'Step by step',
            text: 'Nobody counts perfectly. Your sensor shows you how your body reacts. Your care team or a dietitian can teach you how to link your carbs to your insulin.',
          },
        ],
        sources: [
          { label: 'Fédération Française des Diabétiques – L’index glycémique', url: 'https://planalimentaire.federationdesdiabetiques.org/familles-aliment/lindex-glycemique/' },
          { label: 'AJD – L’alimentation', url: 'https://www.ajd-diabete.fr/vivre-avec-un-diabete-de-type-1/prise-en-charge-du-diabete-de-type-1/lalimentation/' },
          { label: 'ISPAD 2022 – Nutritional management (fat and protein)', url: 'https://ispad.org/asset/D089A57E-7EF2-4466-A07D1F62D2F47120' },
        ],
      },
      {
        id: 'sport',
        emoji: '🏃',
        title: 'Exercise with confidence',
        sub: 'Move without getting caught out by a hypo',
        minutes: 1,
        sections: [
          {
            heading: 'Good news',
            text: 'Almost every sport is possible. Exercise often lowers your glucose, both during and in the hours after. You just need to plan ahead.',
          },
          {
            heading: 'Before you start',
            bullets: [
              'Below 90 mg/dL: have 10 to 20 g of carbs and wait for it to come back up.',
              'Between 90 and 125: 10 to 20 g of carbs before an endurance workout.',
              'Between 125 and 250: you’re good to go.',
              'Above 250 for no clear reason: check your ketones first.',
            ],
          },
          {
            heading: 'Skip exercise if',
            text: 'Your ketones are at 1.5 mmol/L or more. Between 0.6 and 1.5, correct first following your plan. Exercise doesn’t replace insulin.',
          },
          {
            heading: 'During and after',
            bullets: [
              'Always keep sugar and water close by.',
              'A competition or a very intense workout can raise your glucose (adrenaline): that’s normal.',
              'A hypo can happen up to 24 h later, especially at night. Check at bedtime: below 120 mg/dL, a snack is often recommended.',
            ],
          },
          {
            heading: 'Adjusting insulin',
            text: 'Lowering a dose before or after exercise can help. Ask your doctor for a plan that fits your sport.',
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
        title: 'Parties and alcohol',
        sub: 'Enjoy the party and have a peaceful night',
        minutes: 2,
        sections: [
          {
            heading: 'What alcohol does',
            text: 'Your liver focuses on clearing the alcohol first, so it releases less sugar. The risk of a hypo goes up, sometimes hours later: up to 24 h, often during the night.',
          },
          {
            heading: 'During the party',
            bullets: [
              'Eat carbs before and during, and avoid drinking on an empty stomach.',
              'Check your glucose before, during and after.',
              'Alternate with water.',
              'Dancing is exercise: it lowers your glucose too.',
            ],
          },
          {
            heading: 'Tell someone',
            text: 'A hypo can look like being drunk. Make sure at least one person knows you have diabetes, where your sugar is, and that they should call 15 (SAMU) if you stop responding. Glucagon works less well after alcohol.',
          },
          {
            heading: 'Before you sleep',
            bullets: [
              'Check your glucose and have a snack if needed.',
              'Keep your low alarm on and your phone near you.',
              'In the morning, don’t skip breakfast.',
              'And of course, no driving.',
            ],
          },
          {
            heading: 'The guidelines',
            text: 'For everyone: no more than 2 drinks a day, not every day, and 10 a week at most. One drink = 250 ml of 5% beer, 125 ml of wine or 30 ml of spirits.',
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
        title: 'When you’re sick',
        sub: 'Colds, fever, stomach bugs: what changes',
        minutes: 1,
        sections: [
          {
            heading: 'Why it shifts',
            text: 'Fever and infections often raise your glucose. A stomach bug can do the opposite and lower it. Either way, keep a closer eye on it.',
          },
          {
            heading: 'The golden rule',
            text: 'Never stop your insulin completely, even if you’re eating little. Doses may change: follow what your doctor told you.',
          },
          {
            heading: 'Check more often',
            bullets: [
              'Your glucose every 1 to 2 h.',
              'Your ketones (blood) every 2 to 4 h, and as soon as you go above 250 mg/dL.',
              'Drink often, in small sips: sugary drinks if you’re below 250 mg/dL, water if you’re above.',
            ],
          },
          {
            heading: 'With a pump',
            text: 'If the insulin stops getting through, ketones rise within a few hours. If you have any doubt, change your infusion set and reservoir, and follow your backup plan.',
          },
          {
            heading: 'Call quickly if',
            bullets: [
              'You’ve been vomiting for more than 2 h or you can’t keep fluids down.',
              'Your ketones stay above 1.5 mmol/L despite correcting.',
              'Your glucose won’t come back above 70 mg/dL.',
              'Extreme tiredness, confusion or fast breathing: call 15 (SAMU) or 112.',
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
    title: 'Your life',
    topics: [
      {
        id: 'voyage',
        emoji: '✈️',
        title: 'Travel with peace of mind',
        sub: 'Flights, heat, jet lag: the checklist',
        minutes: 1,
        sections: [
          {
            heading: 'Before you leave',
            bullets: [
              'Check in with your doctor, especially if there’s a time difference: they’ll help you plan your insulin times.',
              'A prescription in your name and a medical certificate in French and English.',
              'Your Carte Vitale (French health insurance card), or the European Health Insurance Card in Europe, and travel insurance that covers diabetes.',
            ],
          },
          {
            heading: 'In your bag',
            bullets: [
              'Insulin, sensors, pens and needles for the whole trip, plus spares.',
              'Sugar, snacks, glucagon, a backup meter and test strips.',
              'Split your supplies between two bags, in case one gets lost.',
            ],
          },
          {
            heading: 'At the airport',
            text: 'Insulin travels in the cabin, never in the hold: the cold can damage it. You’re allowed to bring it: show it with your prescription at security. If you have a pump, tell the security officer.',
          },
          {
            heading: 'Heat and cold',
            text: 'Keep your spare insulin in the fridge (2 to 8 °C), never in the freezer. The pen you’re using stays at room temperature, as its leaflet says. When it’s over 30 °C outside, take an insulated pouch.',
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
        title: 'Driving safely',
        sub: 'The right check before you drive, and your license',
        minutes: 1,
        sections: [
          {
            heading: 'Before you get behind the wheel',
            bullets: [
              'Check your glucose and your arrow.',
              'Low, or dropping fast? Have some sugar before you leave.',
              'Many care teams advise being at least 90 mg/dL (0.90 g/L) before you set off.',
              'On a long drive, check every 2 h.',
            ],
          },
          {
            heading: 'If a hypo hits on the road',
            text: 'Pull over as soon as you can, turn off the engine and follow the 15-15 rule. Once your glucose is above 90, wait another 30 to 45 minutes: your reflexes come back after the number does.',
          },
          {
            heading: 'In the car',
            text: 'Sugar in the glove compartment, your meter within reach. And no alcohol before driving.',
          },
          {
            heading: 'What the license rules say',
            text: 'If you take insulin, French law requires a visit to a doctor approved by the préfecture (local authority). Your license is then valid for 6 months to 5 years, and then gets renewed. It’s a formality, not a penalty. After a severe hypo (one where you needed someone’s help), talk to your doctor before driving again.',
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
        title: 'Your mood and mental load',
        sub: 'A lot to carry? You don’t have to do it alone',
        minutes: 2,
        sections: [
          {
            heading: 'It’s normal to be fed up',
            text: 'Thinking about diabetes several times a day is tiring. Feeling worn out, angry, scared of hypos: it’s very common. It has a name, diabetes distress, and you can get help.',
          },
          {
            heading: 'A number isn’t a grade',
            text: 'A high or low glucose is information, not a failure. Look at the trend over several days rather than at each reading. Stress (an exam, a competition) can also raise your glucose.',
          },
          {
            heading: 'Talking about it',
            text: 'You choose who you tell, and when. One or two trusted people who know how to help you during a hypo is already a lot.',
          },
          {
            heading: 'Where to find help',
            bullets: [
              'Your doctor or diabetes specialist: bring it up at your next visit.',
              'Mon soutien psy: 12 sessions a year with a partner psychologist, no prescription needed, covered by the Assurance Maladie and your top-up health insurance.',
              'Écoute Solidaire (Fédération Française des Diabétiques): 01 84 79 21 56, every day from 10 am to 8 pm, with volunteers who live with diabetes.',
            ],
          },
          {
            heading: 'If things are really hard',
            text: 'If you’re having dark thoughts, call 3114, free, 24/7. If you’re in immediate danger, call 15 (SAMU) or 112.',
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
        title: 'Your rights: 100% and sensors',
        sub: 'ALD, reimbursements, school, work: the essentials',
        minutes: 2,
        sections: [
          {
            heading: 'Diabetes is an ALD',
            text: 'Diabetes is on the list of ALDs (long-term condition status: 100% coverage in France). Your GP fills in a care protocol, and your diabetes-related care is then covered at 100% of the Sécu’s rates (French public health insurance), with nothing to pay upfront.',
          },
          {
            heading: 'What you should know',
            bullets: [
              'Covered: insulin, pens, pump, test strips, diabetes-related appointments.',
              'Not covered at 100%: extra fees above the standard rates, and care unrelated to diabetes. The small fixed charges (franchises) still apply.',
              'The protocol needs renewing (up to 10 years): remember to update your Carte Vitale.',
            ],
          },
          {
            heading: 'Sensors',
            text: 'Sensors like the FreeStyle Libre are reimbursed with a prescription if you use a pump or take at least 3 injections a day. The rules vary by model and change often: your diabetes specialist knows which one suits you.',
          },
          {
            heading: 'School and work',
            bullets: [
              'At school: a PAI (individual care plan) organizes treating hypos, insulin, school lunches and trips.',
              'At work: you don’t have to tell your employer or your colleagues.',
              'The occupational doctor is bound by confidentiality and can suggest adjustments.',
            ],
          },
          {
            heading: 'Got a question?',
            text: 'The Diabète & Droits service of the Fédération Française des Diabétiques answers anonymously and confidentially: 01 40 09 24 25 (Tuesday 8 am–12:30 pm, Thursday 1:30–6 pm).',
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
