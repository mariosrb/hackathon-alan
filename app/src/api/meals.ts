// Meal photo flow: photo -> corrections on the draft -> confirmation for the person.
import { enc, http } from './client';
import type { ConfirmResult, MealDraft } from './types';

const ANALYZE_TIMEOUT = 90000; // Claude takes 6 to 11 s, sometimes more

export const meals = {
  analyzePhoto: (photo: Blob, filename = 'repas.jpg') => {
    const form = new FormData();
    form.append('photo', photo, filename);
    return http.upload<MealDraft>('/meals/analyze', form, ANALYZE_TIMEOUT);
  },
  describe: (transcript: string) => http.post<MealDraft>('/meals/describe', { transcript }, ANALYZE_TIMEOUT),
  setGrams: (mealId: string, itemId: string, grams: number) => http.patch<MealDraft>(`/meals/${enc(mealId)}/items/${enc(itemId)}`, { grams }),
  removeItem: (mealId: string, itemId: string) => http.del<MealDraft>(`/meals/${enc(mealId)}/items/${enc(itemId)}`),
  voice: (mealId: string, transcript: string) => http.post<MealDraft>(`/meals/${enc(mealId)}/voice`, { transcript }, ANALYZE_TIMEOUT),
  confirm: (userId: string, mealId: string, body: { eaten_at?: string; insulin_u?: number } = {}) =>
    http.post<ConfirmResult>(`/users/${enc(userId)}/meals/${enc(mealId)}/confirm`, body),
};
