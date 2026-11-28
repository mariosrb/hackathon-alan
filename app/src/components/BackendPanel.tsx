// Panneau de démo, à côté du téléphone (ordinateur uniquement) : état du backend, source des données,
// et boutons pour passer du vrai capteur Libre aux scénarios de démo pendant la présentation.
import { useState } from 'react';
import type { Nav } from '../store';
import { glyco, type ConnectOptions } from '../api';
import { usePolling } from '../hooks/usePolling';
import { connect, SOURCE_LABEL } from '../session';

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
      nav.toast(`Source : ${SOURCE_LABEL[c.source] ?? c.source}`);
    } catch (e) {
      nav.toast((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const choices: { label: string; opts: ConnectOptions; disabled?: boolean; on: boolean }[] = [
    { label: 'Capteur Libre réel (.env)', opts: { mode: 'live' }, disabled: !health?.librelinkup_configured, on: conn?.mode === 'live' },
    { label: 'Démo · hypo dans 45 min', opts: { mode: 'demo', scenario: 'hypo' }, on: conn?.source === 'hupa_t1d' },
    { label: 'Démo · pic à venir', opts: { mode: 'demo', scenario: 'high' }, on: false },
    { label: 'Démo · soirée de l’ami (Dexcom)', opts: { mode: 'demo', sensor: 'dexcom', scenario: 'evening' }, on: conn?.source === 'friend' },
  ];

  return (
    <div style={{ borderTop: '1px solid #E3E4F0', display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '18px', paddingTop: '14px' }}>
      <b>Données</b>
      <div style={{ fontSize: '13px' }}>
        {error ? <span style={{ color: '#C2621F' }}>● Backend hors ligne : lance <code>uvicorn</code> (voir README)</span>
          : health ? <span style={{ color: '#2E7D46' }}>● Backend en ligne</span> : '…'}
      </div>
      <div style={{ fontSize: '13px' }}>Source : {conn ? <b>{SOURCE_LABEL[conn.source] ?? conn.source}</b> : 'aucune (connecte le capteur dans l’app)'}</div>
      {choices.map((c) => (
        <button key={c.label} className="tap" disabled={!!busy || c.disabled || !!error} onClick={() => use(c.label, c.opts)}
          style={{ ...btn(c.on), opacity: c.disabled || error ? 0.45 : 1 }}>
          {busy === c.label ? 'Connexion…' : c.label}
        </button>
      ))}
      {health && (
        <div style={{ fontSize: '12px', color: health.meal_photo.claude_cli_found ? '#55586F' : '#C2621F' }}>
          Photo du repas : {health.meal_photo.llm === 'agent_sdk'
            ? health.meal_photo.claude_cli_found ? 'Claude Code connecté' : 'lance `claude` sur cette machine'
            : `API Anthropic (${health.meal_photo.model})`}
        </div>
      )}
    </div>
  );
}
