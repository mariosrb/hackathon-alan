// 8 · Connexion en cours (Paper VD-1)
import { useEffect, type CSSProperties } from 'react';
import type { ScreenProps } from '../store';
import { FONT, Img, ScreenRoot, StatusBar, TopBar } from '../ui';
import { IMG } from '../data';

export default function CapteurConnexion({ nav }: ScreenProps) {
  const name = nav.state.sensor === 'libre' ? 'FreeStyle Libre' : 'Dexcom';
  const { go } = nav;

  useEffect(() => {
    const t = window.setTimeout(() => go('capteur-ok'), 2600);
    return () => window.clearTimeout(t);
  }, [go]);

  return (
    <ScreenRoot style={{ backgroundColor: undefined, backgroundImage: 'linear-gradient(in oklab 180deg, #FFFFFF 0%, #F3F2FF 100%)' }}>
      <StatusBar />
      <TopBar onClose={() => go('today')} />
      <div style={{ alignItems: 'center', display: 'flex', gap: '14px', justifyContent: 'center', paddingInline: '24px', paddingTop: '150px' }}>
        <div style={{ alignItems: 'center', backgroundColor: '#FFFFFF', borderColor: '#FFD25A', borderRadius: '999px', borderStyle: 'solid', borderWidth: '9px', boxShadow: '#1E1E3C59 0px 14px 30px -12px', display: 'flex', flexShrink: 0, height: '92px', justifyContent: 'center', width: '92px' }}>
          <div style={{ backgroundColor: '#F2F2F6', borderColor: '#E2E3EC', borderRadius: '999px', borderStyle: 'solid', borderWidth: '2px', flexShrink: 0, height: '22px', width: '22px' }} />
        </div>
        <div style={{ alignItems: 'center', display: 'flex', gap: '7px' }}>
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="wave" style={{ '--i': i, backgroundColor: '#5B5BF0', borderRadius: '999px', flexShrink: 0, height: '8px', width: '8px' } as CSSProperties} />
          ))}
        </div>
        <div style={{ backgroundColor: '#2B2B3A', borderRadius: '18px', boxShadow: '#1E1E3C73 0px 14px 30px -12px', display: 'flex', flexShrink: 0, height: '118px', padding: '5px', width: '66px' }}>
          <div style={{ alignItems: 'center', backgroundImage: 'linear-gradient(in oklab 180deg, #FBE3CC 0%, #FFFFFF 60%)', borderRadius: '13px', display: 'flex', flexBasis: '0%', flexGrow: 1, justifyContent: 'center' }}>
            <Img src={IMG.moAvatar} w={34} h={34} />
          </div>
        </div>
      </div>
      <div style={{ alignItems: 'center', display: 'flex', flexDirection: 'column', gap: '10px', paddingInline: '30px', paddingTop: '64px' }}>
        <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '25px', fontWeight: 700, lineHeight: '31px', textAlign: 'center' }}>Je récupère tes données…</div>
        <div style={{ color: '#55586F', fontFamily: FONT, fontSize: '16px', lineHeight: '23px', textAlign: 'center' }}>
          Connexion à ton {name}. Garde ton téléphone près de toi.
        </div>
        <div style={{ backgroundColor: '#E6E6F4', borderRadius: '999px', display: 'flex', flexShrink: 0, height: '6px', marginTop: '14px', width: '200px' }}>
          <div className="fill" style={{ backgroundColor: '#5B5BF0', borderRadius: '999px', flexShrink: 0, height: '6px', width: '200px' }} />
        </div>
      </div>
    </ScreenRoot>
  );
}
