// Briques communes, copiées à l'identique des maquettes Paper.
import type { CSSProperties, ReactNode } from 'react';
import { isBare } from './lib/platform';
import { setLang, t, useLang } from './lib/i18n';

const BARE = isBare();

export const FONT = '"Nunito Sans Variable", system-ui, sans-serif';

// Racine d'un écran = racine de l'artboard Paper (390×844), mais en 100 % pour s'adapter au téléphone.
export function ScreenRoot({ style, children }: { style?: CSSProperties; children: ReactNode }) {
  return (
    <div
      style={{
        backgroundColor: '#FFFFFF',
        display: 'flex',
        flexDirection: 'column',
        fontSize: '12px',
        lineHeight: '16px',
        overflow: 'clip',
        overflowWrap: 'anywhere',
        position: 'relative',
        width: '100%',
        height: '100%',
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function StatusBar({ color = '#1A1A1A', time = '12:05' }: { color?: string; time?: string }) {
  return (
    // sur un vrai téléphone, la vraie barre d'état s'affiche : on garde seulement la place qu'elle occupe
    <div style={{ alignItems: 'center', display: 'flex', justifyContent: 'space-between', paddingBottom: '10px', paddingInline: '28px', paddingTop: '18px', flexShrink: 0, visibility: BARE ? 'hidden' : undefined }}>
      <div style={{ color, fontFamily: 'system-ui, sans-serif', fontSize: '17px', fontWeight: 600, lineHeight: '22px' }}>{time}</div>
      <div style={{ alignItems: 'center', display: 'flex', gap: '6px' }}>
        <div style={{ backgroundColor: color, borderRadius: '2px', flexShrink: 0, height: '11px', width: '18px' }} />
        <div style={{ borderColor: color, borderRadius: '4px', borderStyle: 'solid', borderWidth: '1.5px', flexShrink: 0, height: '12px', width: '25px' }} />
      </div>
    </div>
  );
}

const iconBtn: CSSProperties = {
  alignItems: 'center', backgroundColor: '#FFFFFF', borderColor: '#ECEEF5', borderRadius: '14px', borderStyle: 'solid', borderWidth: '1px',
  boxShadow: '#1E1E3C33 0px 4px 12px -6px', display: 'flex', height: '40px', justifyContent: 'center', position: 'absolute', top: '2px', width: '40px',
};

export function CloseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" style={{ display: 'inline-block', flexShrink: 0 }}>
      <path d="M2 2l10 10M12 2L2 12" fill="none" stroke="#6B6E85" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
export function BackIcon() {
  return (
    <svg width="10" height="16" viewBox="0 0 10 16" style={{ display: 'inline-block', flexShrink: 0 }}>
      <path d="M8 2L2 8l6 6" fill="none" stroke="#6B6E85" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
export function Chevron() {
  return (
    <svg width="10" height="16" viewBox="0 0 10 16" style={{ display: 'inline-block', flexShrink: 0 }}>
      <path d="M2 2l6 6-6 6" fill="none" stroke="#8A8DA8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Barre du haut « Mon diabète » avec X à droite (et/ou retour à gauche).
export function TopBar({ title, onClose, onBack }: { title?: string; onClose?: () => void; onBack?: () => void }) {
  title ??= t('Mon diabète', 'My diabetes');
  return (
    <div style={{ alignItems: 'center', display: 'flex', flexShrink: 0, height: '44px', justifyContent: 'center', paddingInline: '15px', position: 'relative' }}>
      <div style={{ color: '#6B6E85', fontFamily: FONT, fontSize: '15px', fontWeight: 500, lineHeight: '18px' }}>{title}</div>
      {onBack && (
        <button className="tap" aria-label={t('Retour', 'Back')} onClick={onBack} style={{ ...iconBtn, left: '15px', boxShadow: 'none' }}>
          <BackIcon />
        </button>
      )}
      {onClose && (
        <button className="tap" aria-label={t('Fermer', 'Close')} onClick={onClose} style={{ ...iconBtn, right: '15px' }}>
          <CloseIcon />
        </button>
      )}
    </div>
  );
}

export function MedicalNote({ size = 15, icon = 18 }: { size?: number; icon?: number }) {
  return (
    <div style={{ alignItems: 'center', display: 'flex', gap: '8px', justifyContent: 'center' }}>
      <svg width={icon} height={icon} viewBox="0 0 24 24" style={{ display: 'inline-block', flexShrink: 0 }}>
        <path d="M12 2C6.5 2 2 6 2 11c0 2.6 1.2 4.9 3.2 6.5L4.5 22l4.3-2.4c1 .3 2.1.4 3.2.4 5.5 0 10-4 10-9S17.5 2 12 2z" fill="#5B5BF0" />
        <path d="M12 15.5l-3.5-3.3a2.1 2.1 0 0 1 3-3l.5.5.5-.5a2.1 2.1 0 0 1 3 3z" fill="#FFFFFF" />
      </svg>
      <div style={{ color: '#7A7D96', fontFamily: FONT, fontSize: `${size}px`, lineHeight: '18px' }}>{t('Conçu avec l’équipe médicale d’Alan', 'Designed with Alan’s medical team')}</div>
    </div>
  );
}

// Bouton principal violet (346×56)
export function PrimaryButton({ children, onClick, disabled, style }: { children: ReactNode; onClick?: () => void; disabled?: boolean; style?: CSSProperties }) {
  return (
    <button
      className="tap"
      onClick={onClick}
      disabled={disabled}
      style={{
        alignItems: 'center', backgroundColor: '#5B5BF0', borderRadius: '18px', display: 'flex', flexShrink: 0, height: '56px', justifyContent: 'center', gap: '10px',
        width: '100%', color: '#FFFFFF', fontFamily: FONT, fontSize: '17px', fontWeight: 600, lineHeight: '22px', opacity: disabled ? 0.4 : 1, ...style,
      }}
    >
      {children}
    </button>
  );
}

// Image de fond « contain » (comme les images de Mo dans Paper)
export function Img({ src, w, h, style, className }: { src: string; w: number; h: number; style?: CSSProperties; className?: string }) {
  return (
    <div
      className={className}
      style={{ backgroundImage: `url(${src})`, backgroundPosition: '50%', backgroundRepeat: 'no-repeat', backgroundSize: 'contain', flexShrink: 0, height: `${h}px`, width: `${w}px`, ...style }}
    />
  );
}

// Choix de la langue : « FR | EN », discret, dans le style des pastilles d'Alan
export function LangSwitch({ style }: { style?: CSSProperties }) {
  const lang = useLang();
  const opt = (l: 'fr' | 'en', label: string) => (
    <button
      className="tap"
      onClick={() => setLang(l)}
      aria-pressed={lang === l}
      style={{ backgroundColor: lang === l ? '#FFFFFF' : 'transparent', borderRadius: '999px', boxShadow: lang === l ? '0 1px 4px #1E1E3C22' : 'none',
        color: lang === l ? '#2B2B3A' : '#6B6E85', fontFamily: FONT, fontSize: '12px', fontWeight: 800, padding: '5px 9px' }}
    >
      {label}
    </button>
  );
  return (
    <div style={{ backgroundColor: '#FFFFFF8C', borderRadius: '999px', display: 'flex', flexShrink: 0, gap: '2px', padding: '3px', ...style }} aria-label={t('Langue', 'Language')}>
      {opt('fr', 'FR')}
      {opt('en', 'EN')}
    </div>
  );
}

// Le petit drapeau en haut à droite : montre la langue actuelle, un toucher passe à l'autre
export function FlagSwitch({ style }: { style?: CSSProperties }) {
  const lang = useLang();
  const next = lang === 'en' ? 'fr' : 'en';
  return (
    <button
      className="tap"
      onClick={() => setLang(next)}
      aria-label={lang === 'en' ? 'Passer en français' : 'Switch to English'}
      style={{ alignItems: 'center', backgroundColor: '#FFFFFF', border: '1px solid #ECEEF5', borderRadius: '999px', boxShadow: '#1E1E3C1F 0px 4px 12px -6px',
        display: 'flex', flexShrink: 0, fontSize: '20px', height: '40px', justifyContent: 'center', lineHeight: '22px', width: '40px', ...style }}
    >
      {lang === 'en' ? '🇬🇧' : '🇫🇷'}
    </button>
  );
}
