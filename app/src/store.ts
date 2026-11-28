import type { ConfirmResult, MealDraft, ScannedProduct, Status } from './api';

// Liste de tous les écrans de l'app, dans l'ordre du parcours.
export type Screen =
  | 'today' // 0 · Today d'Alan avec la ligne « Mon diabète »
  | 'depuis' // 1 · Depuis quand vis-tu avec ton diabète ?
  | 'mo-hello' // 2 · Mo apparaît et rassure
  | 'q-pese' // 3 · Ce qui te pèse le plus
  | 'q-repas' // 4 · Tes repas
  | 'q-quotidien' // 5 · Ton quotidien
  | 'q-capteur' // 6 · Ton capteur
  | 'capteur-choix' // 7 · Choisir son capteur
  | 'capteur-connexion' // 8 · Connexion en cours (appelle le backend)
  | 'capteur-ok' // 9 · C'est connecté
  | 'photo' // 10 · Appareil photo
  | 'photo-confirm' // 11 · Mo confirme le repas
  | 'photo-resultat' // 12 · Résultat repas + diabète
  | 'hub' // 13-16 · Mon diabète (onglets Aujourd'hui, Parcours, Repas, Mo)
  | 'medecin' // 17 · Parler à un médecin Alan (partage des données, puis messagerie)
  | 'scan' // 18 · Scanner le code-barres d'un produit
  | 'produit' // 19 · Ce que le produit fait à la glycémie (vert / jaune / rouge)
  | 'courbe'; // 20 · La courbe en grand : la prévision expliquée

export type HubTab = 'aujourdhui' | 'parcours' | 'repas' | 'mo'; // 'parcours' = onglet « Mon guide »

export type ChatMsg = { from: 'mo' | 'me'; text: string };

export type Connection = { userId: string; mode: 'live' | 'demo'; source: string; hoursOfData: number };

export type AppState = {
  onboarded: boolean;
  answers: { pese: string[]; repas: string[]; quotidien: string[]; capteur: string[] };
  sensor: 'libre' | 'dexcom';
  alertsOn: boolean;
  hubTab: HubTab;
  // Données du backend
  connection?: Connection; // capteur connecté (réel ou démo) : la personne suivie
  status?: Status; // dernier état reçu (glycémie, prévision, Mo), partagé par les écrans
  photoUrl?: string; // photo en cours d'analyse (URL locale)
  draft?: MealDraft; // repas en cours de correction (écrans 10-11)
  lastMeal?: ConfirmResult; // dernier repas confirmé (écran 12)
  photos: Record<string, string>; // photo locale de chaque repas confirmé (le backend ne garde pas les photos)
  chat: ChatMsg[];
  guideRead: string[]; // fiches du guide déjà lues
  guideOpen?: string; // fiche ouverte (id), aussi depuis l'onglet Aujourd'hui
  recentTips: string[]; // conseils « adoucir le pic » montrés récemment, pour varier
  product?: ScannedProduct; // dernier produit scanné (écran 19)
};

export const initialState: AppState = {
  onboarded: false,
  answers: { pese: [], repas: [], quotidien: [], capteur: [] },
  sensor: 'libre',
  alertsOn: true,
  hubTab: 'aujourdhui',
  photos: {},
  chat: [],
  guideRead: [],
  recentTips: [],
};

export type Nav = {
  go: (s: Screen) => void;
  back: () => void;
  state: AppState;
  set: (patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)) => void;
  toast: (msg: string) => void;
};

export type ScreenProps = { nav: Nav };
