// Backend times are the person's local wall-clock time, ISO without zone ("2026-11-28T13:05:00"),
// sometimes with more than 3 decimals: JS dates only take milliseconds.
import { lang } from './i18n';

export function toDate(iso: string): Date {
  return new Date(iso.replace(/(\.\d{3})\d+/, '$1'));
}

export const ms = (iso: string) => toDate(iso).getTime();

// "13h30", "8h" en français ; "1:30 pm", "8 am" en anglais
export function hm(iso: string): string {
  const d = toDate(iso);
  const m = d.getMinutes();
  if (lang() === 'en') {
    const h = d.getHours() % 12 || 12;
    return `${h}${m ? `:${String(m).padStart(2, '0')}` : ''} ${d.getHours() < 12 ? 'am' : 'pm'}`;
  }
  return `${d.getHours()}h${m ? String(m).padStart(2, '0') : ''}`;
}

// "12:05" for the status bar
export function clock(iso: string): string {
  const d = toDate(iso);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
