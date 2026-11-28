// 12 · Résultat repas + diabète (Paper 10C-1)
import type { CSSProperties } from 'react';
import type { Food, ScreenProps } from '../store';
import { FONT, Img, PrimaryButton, ScreenRoot, StatusBar, TopBar } from '../ui';
import { IMG } from '../data';

// Glucides par gramme (à remplacer par une vraie table nutritionnelle)
const CARBS_PER_G: Record<string, number> = { penne: 0.31, bolo: 0.08, parm: 0 };
// Calage pour que le repas par défaut donne ≈ 82 g comme dans la maquette
const OFFSET = 4.2;

export function computeCarbs(foods: Food[]) {
  const raw = foods.reduce((sum, f) => sum + f.qty * (CARBS_PER_G[f.id] ?? 0.05), 0);
  return Math.round(raw + OFFSET);
}

const tile: CSSProperties = {
  backgroundColor: '#FAFAFE', borderColor: '#EEF0F7', borderRadius: '20px', borderStyle: 'solid', borderWidth: '1px', display: 'flex', flexBasis: '0%',
  flexDirection: 'column', flexGrow: 1, gap: '2px', padding: '12px',
};
const tileLabel: CSSProperties = { color: '#6B6E85', fontFamily: FONT, fontSize: '13px', fontWeight: 600, lineHeight: '16px' };
const tileValue: CSSProperties = { color: '#2B2B3A', fontFamily: FONT, fontSize: '20px', fontWeight: 800, lineHeight: '24px' };
const tip: CSSProperties = { alignItems: 'center', backgroundColor: '#F1F1FE', borderRadius: '18px', display: 'flex', gap: '12px', paddingBlock: '10px', paddingInline: '12px' };
const tipIcon: CSSProperties = { alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: '12px', display: 'flex', flexShrink: 0, height: '34px', justifyContent: 'center', width: '34px' };
const emoji: CSSProperties = { color: '#000000', fontFamily: '"Inter", system-ui, sans-serif', fontSize: '17px', lineHeight: '22px' };
const tipText: CSSProperties = { color: '#2B2B3A', flexBasis: '0%', flexGrow: 1, fontFamily: FONT, fontSize: '14px', lineHeight: '19px' };

export default function PhotoResultat({ nav }: ScreenProps) {
  const { foods, photoUrl } = nav.state;
  const photo = photoUrl ?? IMG.pasta;
  const carbs = computeCarbs(foods);

  const watch = () => {
    nav.set((s) =>
      s.meals.some((m) => m.id === 'dej')
        ? {}
        : {
            meals: [
              ...s.meals,
              { id: 'dej', label: 'Déjeuner', time: '12h30', detail: 'Penne bolognaise', carbs, photo, predicted: '~210 vers 13h30', status: 'en-cours' },
            ],
          },
    );
    nav.toast('C’est noté, je surveille ta courbe');
    nav.set({ hubTab: 'aujourdhui' });
    nav.go('hub');
  };

  return (
    <ScreenRoot>
      <StatusBar />
      <TopBar title="Mon repas" onBack={() => nav.back()} />
      <div className="rise" style={{ alignItems: 'center', display: 'flex', gap: '12px', paddingInline: '18px', paddingTop: '8px' }}>
        <div style={{ backgroundImage: `url(${photo})`, backgroundPosition: '50%', backgroundSize: 'cover', borderRadius: '16px', flexShrink: 0, height: '52px', width: '52px' }} />
        <div style={{ display: 'flex', flexBasis: '0%', flexDirection: 'column', flexGrow: 1, gap: '2px' }}>
          <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '19px', fontWeight: 800, lineHeight: '24px' }}>Penne bolognaise</div>
          <div style={{ color: '#6B6E85', fontFamily: FONT, fontSize: '14px', lineHeight: '18px' }}>Midi · environ 650 kcal</div>
        </div>
      </div>
      <div className="rise" style={{ '--i': 1, display: 'flex', gap: '8px', paddingInline: '15px', paddingTop: '16px' } as CSSProperties}>
        <div style={{ backgroundColor: '#5B5BF0', borderRadius: '20px', display: 'flex', flexBasis: '0%', flexDirection: 'column', flexGrow: 1.35, gap: '2px', paddingBlock: '12px', paddingInline: '14px' }}>
          <div style={{ color: '#DCDCFF', fontFamily: FONT, fontSize: '13px', fontWeight: 600, lineHeight: '16px' }}>Glucides</div>
          <div style={{ color: '#FFFFFF', fontFamily: FONT, fontSize: '28px', fontWeight: 800, lineHeight: '34px' }}>≈ {carbs} g</div>
          <div style={{ color: '#DCDCFF', fontFamily: FONT, fontSize: '11px', fontWeight: 600, lineHeight: '14px' }}>Le chiffre clé</div>
        </div>
        <div style={tile}>
          <div style={tileLabel}>Lipides</div>
          <div style={tileValue}>22 g</div>
        </div>
        <div style={tile}>
          <div style={tileLabel}>Protéines</div>
          <div style={tileValue}>30 g</div>
        </div>
      </div>
      <div className="rise" style={{ '--i': 2, backgroundColor: '#FAFAFE', borderColor: '#EEF0F7', borderRadius: '22px', borderStyle: 'solid', borderWidth: '1px', display: 'flex', flexDirection: 'column', gap: '8px', marginLeft: '15px', marginRight: '15px', marginTop: '10px', paddingBottom: '10px', paddingInline: '16px', paddingTop: '14px' } as CSSProperties}>
        <div style={{ alignItems: 'center', display: 'flex', justifyContent: 'space-between' }}>
          <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '15px', fontWeight: 700, lineHeight: '18px' }}>Effet sur ta glycémie</div>
          <div style={{ backgroundColor: '#FFF1E6', borderRadius: '999px', paddingBlock: '4px', paddingInline: '10px' }}>
            <div style={{ color: '#C2621F', fontFamily: FONT, fontSize: '12px', fontWeight: 700, lineHeight: '16px' }}>Pic vers 13h30</div>
          </div>
        </div>
        <svg className="draw" width="326" height="118" viewBox="0 0 326 118" style={{ display: 'inline-block', flexShrink: 0 }}>
          <rect x="0" y="40" width="326" height="40" rx="8" fill="#EEEEFE" />
          <path d="M60 62 C90 54 110 22 140 14 C170 8 190 30 220 46 C250 60 280 66 320 64 L320 84 C280 88 250 84 220 74 C190 62 170 44 140 42 C110 42 90 62 60 62 Z" fill="#5B5BF0" style={{ opacity: 0.14 }} />
          <path d="M0 64 C20 63 40 62 60 62" fill="none" stroke="#5B5BF0" strokeWidth="3.5" strokeLinecap="round" />
          {/* Le tracé « main » anime un masque, pour garder les pointillés de la prédiction */}
          <mask id="pred-draw" maskUnits="userSpaceOnUse" x="0" y="0" width="326" height="118">
            <path className="main" d="M60 62 C90 58 110 32 140 28 C170 26 190 42 220 58 C250 70 280 74 320 74" fill="none" stroke="#FFFFFF" strokeWidth="8" strokeLinecap="round" />
          </mask>
          <path mask="url(#pred-draw)" d="M60 62 C90 58 110 32 140 28 C170 26 190 42 220 58 C250 70 280 74 320 74" fill="none" stroke="#5B5BF0" strokeWidth="3" strokeLinecap="round" strokeDasharray="7 7" />
          <circle cx="60" cy="62" r="6" fill="#5B5BF0" stroke="#FFFFFF" strokeWidth="3" />
          <text x="44" y="112" fontFamily="Nunito Sans" fontSize="11" fontWeight="700" fill="#2B2B3A">Maintenant</text>
          <text x="128" y="112" fontFamily="Nunito Sans" fontSize="11" fill="#8A8DA8">+1 h</text>
          <text x="210" y="112" fontFamily="Nunito Sans" fontSize="11" fill="#8A8DA8">+2 h</text>
          <text x="296" y="112" fontFamily="Nunito Sans" fontSize="11" fill="#8A8DA8">+3 h</text>
        </svg>
        <div style={{ color: '#7A7D96', fontFamily: FONT, fontSize: '12px', lineHeight: '17px' }}>
          Estimation large : je n’ai que 6 h de données sur toi. Elle s’affine chaque jour.
        </div>
      </div>
      <div className="rise" style={{ '--i': 3, display: 'flex', flexDirection: 'column', gap: '8px', paddingInline: '15px', paddingTop: '12px' } as CSSProperties}>
        <div style={{ alignItems: 'center', display: 'flex', gap: '8px', paddingInline: '4px' }}>
          <Img src={IMG.moAvatar} w={26} h={26} />
          <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '15px', fontWeight: 700, lineHeight: '18px' }}>Pour adoucir le pic</div>
        </div>
        <div style={tip}>
          <div style={tipIcon}><div style={emoji}>🥗</div></div>
          <div style={tipText}>Commence par des légumes si tu en as : ça ralentit la montée.</div>
        </div>
        <div style={tip}>
          <div style={tipIcon}><div style={emoji}>🚶</div></div>
          <div style={tipText}>10 min de marche après le repas aident à redescendre.</div>
        </div>
      </div>
      <div style={{ alignItems: 'center', bottom: '30px', display: 'flex', flexDirection: 'column', gap: '10px', left: '22px', position: 'absolute', width: '346px' }}>
        <PrimaryButton onClick={watch} style={{ width: '346px' }}>
          <svg width="18" height="18" viewBox="0 0 24 24" style={{ display: 'inline-block', flexShrink: 0 }}>
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div>Me prévenir si ça monte trop</div>
        </PrimaryButton>
        <div style={{ color: '#8A8DA8', fontFamily: FONT, fontSize: '12px', lineHeight: '16px', textAlign: 'center' }}>
          Estimation indicative. Ta dose d’insuline suit le protocole de ton médecin.
        </div>
      </div>
    </ScreenRoot>
  );
}
