// 2 · Mo apparaît et rassure (artboard Paper HX-1)
import type { CSSProperties } from 'react';
import type { ScreenProps } from '../store';
import { IMG } from '../data';
import { t } from '../lib/i18n';
import { FONT, Img, PrimaryButton, ScreenRoot, StatusBar, TopBar } from '../ui';

const i = (n: number) => ({ '--i': n }) as CSSProperties;

export default function MoHello({ nav }: ScreenProps) {
  return (
    <ScreenRoot style={{ backgroundColor: '#FFFFFF', backgroundImage: 'linear-gradient(in oklab 180deg, #EFEDFF 0%, #FFFFFF 62%)' }}>
      <StatusBar />
      <TopBar onClose={() => nav.go('today')} />
      <div style={{ alignItems: 'center', display: 'flex', flexDirection: 'column', gap: '14px', paddingInline: '24px', paddingTop: '56px' }}>
        <div
          className="pop"
          style={{ ...i(4), backgroundColor: '#FFFFFF', borderBottomLeftRadius: '6px', borderBottomRightRadius: '20px', borderTopLeftRadius: '20px', borderTopRightRadius: '20px', boxShadow: '#5B5BF059 0px 8px 24px -10px', paddingBlock: '10px', paddingInline: '18px' }}
        >
          <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '16px', fontWeight: 600, lineHeight: '20px' }}>{t('Coucou, moi c’est Mo', 'Hi, I’m Mo')}</div>
        </div>
        <Img className="mo-up" src={IMG.moWave} w={210} h={204} />
        <div style={{ backgroundImage: 'linear-gradient(in oklab 180deg, #F9F8FF00 0%, #F9F8FFF2 80%)', flexShrink: 0, height: '56px', marginTop: '-70px', width: '342px' }} />
      </div>
      <div style={{ alignItems: 'center', display: 'flex', flexDirection: 'column', gap: '14px', paddingInline: '30px', paddingTop: '26px' }}>
        <div className="rise" style={{ ...i(6), color: '#2B2B3A', fontFamily: FONT, fontSize: '28px', fontWeight: 800, letterSpacing: '-0.01em', lineHeight: '33px', textAlign: 'center' }}>
          {t('Trop d’infos d’un coup ? On s’en occupe.', 'Too much info at once? We’ve got you.')}
        </div>
        <div className="rise" style={{ ...i(8), color: '#55586F', fontFamily: FONT, fontSize: '17px', lineHeight: '25px', textAlign: 'center' }}>
          {t('Je sais que tu peux te sentir bombardé·e d’infos en ce moment. On va tout te simplifier et t’accompagner, une étape à la fois. Et ce n’est pas de ta faute.', 'I know you might feel buried in information right now. We’ll make it all simpler and walk with you, one step at a time. And none of this is your fault.')}
        </div>
      </div>
      <div style={{ alignItems: 'center', bottom: '34px', display: 'flex', flexDirection: 'column', gap: '14px', left: '22px', position: 'absolute', width: '346px' }}>
        <PrimaryButton onClick={() => nav.go('q-pese')}>{t('On y va, une étape à la fois', 'Let’s go, one step at a time')}</PrimaryButton>
        <div style={{ alignItems: 'center', display: 'flex', gap: '8px' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" style={{ display: 'inline-block', flexShrink: 0 }}>
            <path d="M12 2C6.5 2 2 6 2 11c0 2.6 1.2 4.9 3.2 6.5L4.5 22l4.3-2.4c1 .3 2.1.4 3.2.4 5.5 0 10-4 10-9S17.5 2 12 2z" fill="#5B5BF0" />
          </svg>
          <div style={{ color: '#7A7D96', fontFamily: FONT, fontSize: '14px', lineHeight: '18px' }}>{t('Conçu avec l’équipe médicale d’Alan', 'Designed with Alan’s medical team')}</div>
        </div>
      </div>
    </ScreenRoot>
  );
}
