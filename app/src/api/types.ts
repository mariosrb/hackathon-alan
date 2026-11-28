// Shapes returned by the backend (backend/README.md and meal/README.md). Times without zone are the
// person's local wall-clock time; during a demo replay they follow the simulated clock.

// ---------- Glucose, forecast, Mo ----------
export type CurvePoint = { minutes: number; time: string; median: number; low: number; high: number };
export type Trend = { rate_mgdl_per_min: number | null; arrow: string; label: string };

export type Forecast = {
  status: 'ok' | 'no_data' | 'insufficient_data' | 'stale';
  message?: string;
  now?: string;
  current?: { time: string; glucose_mgdl: number };
  trend?: Trend;
  curve?: CurvePoint[];
  risk?: { hypo_within_60min: number; above_250_within_60min: number };
  inputs?: { meals_known: boolean; personal_profile: boolean; yesterday_known: boolean };
};

export type Severity = 'ok' | 'info' | 'warning' | 'urgent' | 'doctor';
export type Signal = { kind: string; severity: Severity; title: string; message: string; data: Record<string, unknown> };
export type MoHeadline = { severity: Severity; title: string; message: string; kind: string };
export type Notification = { id: number; ts: string; kind: string; severity: Severity; title: string; message: string };

export type User = { id: string; name: string; diabetes_type: string; source: string; logs_meals: number };

export type Status = {
  user: User;
  now: string;
  timezone: string;
  forecast: Forecast;
  mo: MoHeadline;
  active_signals: Signal[];
  doctor_suggestions: Signal[];
  notifications_24h: Notification[];
  sync: { last_success: string | null; last_error: string | null } | null;
  sensor: { time: string; glucose_mgdl: number; trend_arrow: string } | null;
  replay: { speed: number; recording_time: string; finished: boolean } | null;
};

export type Reading = { time: string; glucose_mgdl: number };
export type Glucose = { now: string; readings: Reading[] };

export type Connection = {
  user_id: string;
  mode: 'live' | 'demo';
  source: string;
  hours_of_data: number;
  readings: number;
  status: Status;
};

export type Health = {
  status: string;
  librelinkup_configured: boolean;
  live_user_id: string | null;
  replays: string[];
  meal_photo: { llm: string; model: string; claude_cli_found: boolean };
};

// ---------- Meals (photo flow, from ../meal) ----------
export type Nutrients = {
  carbs_g: number | null; sugars_g: number | null; fiber_g: number | null; protein_g: number | null; fat_g: number | null; kcal: number | null;
};
export type MealItem = {
  id: string;
  name: string; // French (used for the CIQUAL lookup)
  name_en?: string | null; // English display name; missing on old meals: show `name`
  tag: { label: string; label_en?: string | null; x: number; y: number } | null; // x, y: % of the photo, from its top-left corner
  grams: number;
  grams_range: [number, number];
  grams_display: string; // "~ 220 g" while estimated, "250 g" once set
  user_set: boolean;
  confidence: 'haute' | 'moyenne' | 'faible';
  origin: 'photo' | 'voice';
  per_100g: Nutrients;
  nutrients: Nutrients;
  source: { type: 'ciqual' | 'estimation'; label: string };
  editor: { min: number; max: number; step: number };
};
export type MealDraft = {
  id: string;
  status: 'draft' | 'confirmed';
  created_at: string;
  eaten_at: string | null;
  is_meal: boolean;
  dish_name: string;
  dish_name_en?: string | null;
  photo: { width: number; height: number } | null;
  items: MealItem[];
  totals: { carbs_g: number; carbs_range: [number, number]; carbs_display: string; nutrients: Nutrients };
  mo: { message: string; message_en?: string | null };
  edit_hint: string;
};

export type ConfirmResult = {
  meal: MealDraft;
  forecast: Forecast;
  predicted_peak: { glucose_mgdl: number | null; time: string | null };
};

// A meal as the forecast knows it, with what happened after it (GET /users/{id}/meals)
export type MealOutcome = {
  id: number;
  ts: string;
  label: string; // Petit-déj, Déjeuner, Goûter, Dîner, Collation
  description: string | null;
  carbs: number | null;
  insulin: number | null;
  source: 'photo' | 'voice' | 'manual' | 'replay' | string;
  details: MealDraft | null;
  glucose_at_meal_mgdl: number | null;
  peak_mgdl: number | null;
  peak_time: string | null;
  predicted_peak_mgdl: number | null;
  predicted_peak_time: string | null;
  status: 'ok' | 'en-cours';
};

// Parler à un médecin Alan (backend/glyco/doctor.py)
export type DoctorSummary = {
  days_with_data: number | null; sensor_coverage_pct: number | null;
  in_range_pct: number | null; below_70_pct: number | null; above_180_pct: number | null;
  mean_mgdl: number | null; gmi_pct: number | null; cv_pct: number | null;
  lows: number | null; severe_lows: number | null; meals: number; mo_alerts: number;
};
export type DoctorMessage = { ts: string; sender: 'me' | 'doctor'; text: string; share_id: string | null };
export type DoctorTeam = { name: string; title: string };
export type DoctorState = {
  preview: { days: number; what: string[]; summary: DoctorSummary; team: DoctorTeam };
  share: { share_id: string; shared_at: string } | null;
  messages: DoctorMessage[];
};
export type DoctorShare = { share_id: string; shared_at: string; summary: DoctorSummary; team: DoctorTeam; messages: DoctorMessage[] };

// Mo raconte la journée (backend/glyco/story.py) : 2-3 cartes douces qui expliquent, écrites par Claude
export type StoryCard = { emoji: string; title: string; text: string; topic: string | null };
export type Story = { cards: StoryCard[]; source: 'claude' | 'regles'; pending: boolean };
