// Parler à un médecin de l'équipe Alan : partage des données (avec accord), puis messagerie.
import { enc, http, serverUrl } from './client';
import type { DoctorMessage, DoctorShare, DoctorState } from './types';

export const doctor = {
  state: (userId: string) => http.get<DoctorState>(`/users/${enc(userId)}/doctor`),
  share: (userId: string, days = 14) => http.post<DoctorShare>(`/users/${enc(userId)}/doctor/share`, { consent: true, days }, 30000),
  send: (userId: string, text: string) => http.post<{ messages: DoctorMessage[] }>(`/users/${enc(userId)}/doctor/messages`, { text }),
  // La page que reçoit le médecin (imprimable)
  viewUrl: (shareId: string) => `${serverUrl()}/doctor/shares/${enc(shareId)}/view`,
};
