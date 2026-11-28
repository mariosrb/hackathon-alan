// Qui l'app suit : le FreeStyle Libre réel (backend configuré avec le .env) ou une démo rejouée.
import { glyco, type ConnectOptions, type Connection as BackendConnection } from './api';
import type { Nav } from './store';

export const SOURCE_LABEL: Record<string, string> = {
  librelinkup: 'Capteur FreeStyle Libre, en direct',
  hupa_t1d: 'Démo · vraies données anonymisées (DT1)',
  friend: 'Démo · Dexcom de notre ami',
};

export async function connect(nav: Nav, opts: ConnectOptions = {}): Promise<BackendConnection> {
  const c = await glyco.connect({ sensor: nav.state.sensor, ...opts });
  nav.set({
    connection: { userId: c.user_id, mode: c.mode, source: c.source, hoursOfData: c.hours_of_data },
    status: c.status,
  });
  return c;
}

// La personne suivie ; connecte le capteur (ou la démo) si ce n'est pas encore fait.
export async function ensureUser(nav: Nav): Promise<string> {
  return nav.state.connection?.userId ?? (await connect(nav)).user_id;
}
