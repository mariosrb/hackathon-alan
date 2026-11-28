// 13-16 · Mon diabète : hub à onglets (Aujourd'hui, Parcours, Repas, Mo)
import type { ScreenProps } from '../store';
import { ScreenRoot } from '../ui';
import Header from './hub/Header';
import TabBar from './hub/TabBar';
import Aujourdhui from './hub/Aujourdhui';
import Parcours from './hub/Parcours';
import Repas from './hub/Repas';
import Mo from './hub/Mo';

const TITLES = { aujourdhui: 'Mon diabète', parcours: 'Mon diabète', repas: 'Mes repas', mo: 'Parler à Mo' } as const;

export default function Hub({ nav }: ScreenProps) {
  const tab = nav.state.hubTab;
  return (
    <ScreenRoot>
      <Header title={TITLES[tab]} small={tab === 'mo'} onBack={() => nav.go('today')} />
      {tab === 'aujourdhui' && <Aujourdhui nav={nav} />}
      {tab === 'parcours' && <Parcours nav={nav} />}
      {tab === 'repas' && <Repas nav={nav} />}
      {tab === 'mo' && <Mo nav={nav} />}
      <TabBar nav={nav} />
    </ScreenRoot>
  );
}
