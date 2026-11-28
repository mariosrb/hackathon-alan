// Panneau de démo, à côté du téléphone (ordinateur uniquement) : état du backend, source des données,
// et boutons pour passer du vrai capteur Libre aux scénarios de démo pendant la présentation.
import { useState } from 'react';
import type { Nav } from '../store';
import { glyco, type ConnectOptions } from '../api';
import { usePolling } from '../hooks/usePolling';
import { connect, sourceLabel } from '../session';
import { t } from '../lib/i18n';

const btn = (on: boolean) => ({
  backgroundColor: on ? '#5B5BF0' : '#FFFFFF', border: '1px solid #D9D9F7', borderRadius: '12px', color: on ? '#FFFFFF' : '#2B2B3A',
  fontSize: '13px', fontWeight: 600, padding: '7px 10px', textAlign: 'left' as const, width: '100%',
});

export default function BackendPanel({ nav }: { nav: Nav }) {
  const { data: health, error } = usePolling(() => glyco.health(), 10000, 'health');
  const [busy, setBusy] = useState<string | null>(null);
  const conn = nav.state.connection;

  const use = async (label: string, opts: ConnectOptions) => {
    setBusy(label);
    try {
      const c = await connect(nav, opts);
      nav.toast(`${t('Source', 'Source')} : ${sourceLabel(c.source)}`);
    } catch (e) {
      nav.toast((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const choices: { label: string; opts: ConnectOptions; disabled?: boolean; on: boolean }[] = [
    { label: t('Capteur Libre réel (.env)', 'Real Libre sensor (.env)'), opts: { mode: 'live' }, disabled: !health?.librelinkup_configured, on: conn?.mode === 'live' },
    { label: t('Démo · hypo dans 45 min', 'Demo · low in 45 min'), opts: { mode: 'demo', scenario: 'hypo' }, on: conn?.source === 'hupa_t1d' },
    { label: t('Démo · pic à venir', 'Demo · spike coming'), opts: { mode: 'demo', scenario: 'high' }, on: false },
    { label: t('Démo · soirée de l’ami (Dexcom)', 'Demo · friend’s evening (Dexcom)'), opts: { mode: 'demo', sensor: 'dexcom', scenario: 'evening' }, on: conn?.source === 'friend' },
  ];

  return (
    <div style={{ borderTop: '1px solid #E3E4F0', display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '18px', paddingTop: '14px' }}>
      <b>{t('Données', 'Data')}</b>
      <div style={{ fontSize: '13px' }}>
        {error ? <span style={{ color: '#C2621F' }}>● {t('Backend hors ligne : lance', 'Backend offline: run')} <code>uvicorn</code> {t('(voir README)', '(see README)')}</span>
          : health ? <span style={{ color: '#2E7D46' }}>● {t('Backend en ligne', 'Backend online')}</span> : '…'}
      </div>
      <div style={{ fontSize: '13px' }}>Source : {conn ? <b>{sourceLabel(conn.source)}</b> : t('aucune (connecte le capteur dans l’app)', 'none (connect the sensor in the app)')}</div>
      {choices.map((c) => (
        <button key={c.label} className="tap" disabled={!!busy || c.disabled || !!error} onClick={() => use(c.label, c.opts)}
          style={{ ...btn(c.on), opacity: c.disabled || error ? 0.45 : 1 }}>
          {busy === c.label ? t('Connexion…', 'Connecting…') : c.label}
        </button>
      ))}
      {health && (
        <div style={{ fontSize: '12px', color: health.meal_photo.claude_cli_found ? '#55586F' : '#C2621F' }}>
          {t('Photo du repas', 'Meal photo')} : {health.meal_photo.llm === 'agent_sdk'
            ? health.meal_photo.claude_cli_found ? t('Claude Code connecté', 'Claude Code connected') : t('lance `claude` sur cette machine', 'run `claude` on this machine')
            : t(`API Anthropic (${health.meal_photo.model})`, `Anthropic API (${health.meal_photo.model})`)}
        </div>
      )}
    </div>
  );
}
