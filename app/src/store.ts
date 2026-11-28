import { DETECTED_FOODS, MEALS_TODAY, type Meal } from './data';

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
  | 'capteur-connexion' // 8 · Connexion en cours
  | 'capteur-ok' // 9 · C'est connecté
  | 'photo' // 10 · Appareil photo
  | 'photo-confirm' // 11 · Mo confirme le repas
  | 'photo-resultat' // 12 · Résultat repas + diabète
  | 'hub'; // 13-16 · Mon diabète (onglets Aujourd'hui, Parcours, Repas, Mo)

export type HubTab = 'aujourdhui' | 'parcours' | 'repas' | 'mo';

export type Food = { id: string; name: string; qty: number; unit: string };
export type ChatMsg = { from: 'mo' | 'me'; text: string };

export type AppState = {
  onboarded: boolean;
  answers: { pese: string[]; repas: string[]; quotidien: string[]; capteur: string[] };
  sensor: 'libre' | 'dexcom';
  alertsOn: boolean;
  hubTab: HubTab;
  photoUrl?: string; // photo prise par l'utilisateur (sinon photo d'exemple)
  foods: Food[];
  meals: Meal[];
  chat: ChatMsg[];
};

export const initialState: AppState = {
  onboarded: false,
  answers: { pese: [], repas: [], quotidien: [], capteur: [] },
  sensor: 'libre',
  alertsOn: true,
  hubTab: 'aujourdhui',
  foods: DETECTED_FOODS.map((f) => ({ ...f })),
  meals: MEALS_TODAY,
  chat: [],
};

export type Nav = {
  go: (s: Screen) => void;
  back: () => void;
  state: AppState;
  set: (patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)) => void;
  toast: (msg: string) => void;
};

export type ScreenProps = { nav: Nav };
