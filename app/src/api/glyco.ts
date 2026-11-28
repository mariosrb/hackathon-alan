// Sensor, glucose, forecast, Mo and meals list.
import { enc, http, q } from './client';
import type { Connection, Glucose, Health, MealOutcome, Status, Story } from './types';

export type ConnectOptions = {
  sensor?: 'libre' | 'dexcom';
  mode?: 'auto' | 'live' | 'demo'; // auto: the real Libre when configured in .env, else a demo
  scenario?: 'hypo' | 'high' | 'evening' | 'middle';
  speed?: number;
};

export const glyco = {
  health: () => http.get<Health>('/health', 5000),
  connect: (opts: ConnectOptions = {}) => http.post<Connection>('/session/connect', opts, 30000),
  status: (userId: string) => http.get<Status>(`/users/${enc(userId)}/status`),
  glucose: (userId: string, hours: number) => http.get<Glucose>(`/users/${enc(userId)}/glucose${q({ hours })}`),
  meals: (userId: string, hours: number) => http.get<MealOutcome[]>(`/users/${enc(userId)}/meals${q({ hours })}`),
  story: (userId: string) => http.get<Story>(`/users/${enc(userId)}/story`),
};
