// F182 : Marchés › Indices, la part du volume hors bourse DÉCLARÉE vendue à
// découvert sur le S&P 500 (back R72-2b `#1507`,
// `GET /markets/offexchange-short-share`). Le hook est simulé sur les corps de
// la VRAIE route, remplie par le vrai passage du soir sur les vraies sources
// (`gen_offexchange_short_share_2026_12_30.py`) ; les cas dérivés sont dits
// dans la provenance de la fixture.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import FX from '../scripts/fixtures/offexchange_short_share_2026_12_30.json';
import { offExchangeShortShareView, validationSentence } from '../src/utils/offExchangeShortShare';

const { state } = vi.hoisted(() => ({ state: { query: null, enabled: [] } }));

vi.mock('../src/hooks/useMarketsOffExchangeShortShare', () => ({
  useMarketsOffExchangeShortShare: ({ enabled } = {}) => {
    state.enabled.push(enabled);
    return state.query;
  },
}));

// recharts ne mesure rien sous jsdom : le conteneur rend ses enfants à taille fixe.
vi.mock('recharts', async (importOriginal) => {
  const mod = await importOriginal();
  return {
    ...mod,
    ResponsiveContainer: ({ children }) => <div style={{ width: 600, height: 200 }}>{children}</div>,
  };
});

import OffExchangeShortShareBlock from '../src/components/markets/offExchangeShortShare/OffExchangeShortShareBlock';

const okq = (data) => ({ data, isLoading: false, isError: false });
const text = (container) => container.textContent.replace(/\s+/g, ' ');
// Aucune clé brute du back ne doit atteindre l'écran.
const RAW_KEYS = /null_reason|coverage_below|no_dollar_volume|missing_finra|missing_close|store_unreachable|no_rows|offexchange_short_share/;
// Ni le vocabulaire de l'interprétation, ni celui du jugement.
const JUDGEMENT = /\bachats?\b(?! ni un signal)|dark pool|haussier|baissier|signal fort|élevée?|faible/i;

beforeEach(() => {
  state.query = okq(FX.reel);
  state.enabled = [];
});

describe('La vue — rien n’est recalculé', () => {
  it('neuf séances servies dans l’ordre, la part en pour cent', () => {
    const v = offExchangeShortShareView(FX.reel);
    expect(v.state).toBe('ok');
    expect(v.count).toBe(9);
    expect(v.firstDay).toBe('16/12/2026');
    expect(v.lastDay).toBe('29/12/2026');
    expect(v.sessions.map((s) => s.date)).toEqual(FX.reel.data.sessions.map((s) => s.session_date));
    expect(v.sessions.map((s) => s.date)).not.toContain('2026-12-25');
    // 0,4344166… servi → 43,4 % ; le graphique lit le même nombre en pour cent.
    expect(v.last.text).toBe('43,4 %');
    expect(v.last.pct).toBeCloseTo(FX.reel.data.sessions[8].value * 100, 10);
    expect(v.last.coverage).toBe('503 titres lus sur 503');
    expect(v.nullSessions).toEqual([]);
    expect(v.missing).toEqual([]);
  });

  it('une séance null reste un trou nommé par sa raison, ses titres manquants nommés', () => {
    const v = offExchangeShortShareView(FX.seance_nulle);
    const last = v.last;
    expect(last.value).toBeNull();
    expect(last.pct).toBeNull();
    expect(last.text).toBe('—');
    expect(last.nullReason).toBe('moins de 98 % des titres de l’indice lus ce jour-là');
    expect(last.coverage).toBe('491 titres lus sur 503');
    expect(last.missingClose).toHaveLength(12);
    expect(last.missingClose).toContain('AAPL');
    expect(v.nullSessions.map((s) => s.date)).toEqual(['2026-12-29']);
  });

  it('une raison inconnue garde son code, dit comme tel', () => {
    const body = structuredClone(FX.seance_nulle);
    body.data.sessions[8].null_reason = 'raison_future';
    expect(offExchangeShortShareView(body).last.nullReason).toBe('raison servie, non traduite ici : raison_future');
  });

  it('les quatre états : chargement, source muette (deux raisons), panne, contenu', () => {
    expect(offExchangeShortShareView(undefined, { isLoading: true }).state).toBe('pending');
    expect(offExchangeShortShareView(FX.vide)).toEqual({
      state: 'none',
      reason: 'le calcul du soir n’a encore écrit aucune séance',
    });
    expect(offExchangeShortShareView(FX.injoignable).reason).toBe('la base du serveur ne répond pas');
    expect(offExchangeShortShareView(undefined, { isError: true }).state).toBe('failed');
    expect(offExchangeShortShareView({ source: 'x', data: { label: 'x' } }).state).toBe('failed');
  });

  it('la validation en une phrase : des écarts agrégés, aucun chiffre de la série publiée', () => {
    const s = validationSentence(FX.reel.data.validation);
    expect(s).toBe(
      'Formule vérifiée sur 250 séances (du 15/12/2025 au 11/12/2026) contre le chiffre publié par l’auteur de la méthode : écart médian 0,04 point, écart maximal 0,86 point.'
    );
  });

  it('la série périmée se dit, avec son âge et le seuil servis', () => {
    const v = offExchangeShortShareView(FX.perime);
    expect(v.stale).toBe(true);
    expect(v.ageDays).toBe(6);
    expect(v.staleAfter).toBe(4);
    expect(offExchangeShortShareView(FX.reel).stale).toBe(false);
  });
});

describe('Le bloc à l’écran', () => {
  it('le libellé servi, la dernière séance, la couverture et la phrase « ni achat ni signal »', () => {
    const { container } = render(<OffExchangeShortShareBlock enabled />);
    const t = text(container);
    expect(t).toContain(FX.reel.data.label);
    expect(t).toContain('Séance du 29/12/2026');
    expect(t).toContain('43,4 %');
    expect(t).toContain('503 titres lus sur 503');
    expect(t).toContain(FX.reel.data.not_a_purchase);
    expect(t).toContain('écart médian 0,04 point');
    expect(t).toContain('Tous les titres de l’indice lus à chaque séance servie.');
    expect(t).not.toMatch(RAW_KEYS);
    expect(t).not.toContain('périmée');
  });

  it('la formule et sa source, pages citées, en infobulle', () => {
    render(<OffExchangeShortShareBlock enabled />);
    const tip = screen.getByText('(formule)').getAttribute('title');
    expect(tip).toContain(FX.reel.data.formula);
    expect(tip).toContain('Short is Long (SqueezeMetrics, mars 2018), p. 5 et 7');
  });

  it('aucun mot d’achat ni de jugement, hors la phrase servie', () => {
    const { container } = render(<OffExchangeShortShareBlock enabled />);
    const t = text(container).replace(FX.reel.data.not_a_purchase, '');
    expect(t).not.toMatch(JUDGEMENT);
    expect(t.toLowerCase()).not.toContain('achat');
  });

  it('une séance null : la valeur « — », sa raison, et les titres manquants nommés', () => {
    state.query = okq(FX.seance_nulle);
    const { container } = render(<OffExchangeShortShareBlock enabled />);
    const t = text(container);
    expect(t).toContain('non calculée : moins de 98 % des titres de l’indice lus ce jour-là');
    expect(t).toContain('491 titres lus sur 503');
    expect(t).toContain('sans clôture : A, AAPL, ABBV');
    expect(t).toContain('jamais un zéro');
    expect(t).not.toMatch(RAW_KEYS);
    expect(t).not.toContain('0,0 %');
  });

  it('périmée : la phrase dit la date, l’âge et le seuil', () => {
    state.query = okq(FX.perime);
    const { container } = render(<OffExchangeShortShareBlock enabled />);
    expect(text(container)).toContain(
      'Série périmée : la dernière séance calculée date du 29/12/2026, il y a 6 jours (au-delà de 4 jours, elle est dite périmée).'
    );
  });

  it('table vide et base injoignable : la raison en français, jamais un zéro', () => {
    state.query = okq(FX.vide);
    const a = render(<OffExchangeShortShareBlock enabled />);
    expect(text(a.container)).toContain('Le calcul du soir n’a encore écrit aucune séance');
    expect(text(a.container)).not.toMatch(/\d+,\d %/);
    a.unmount();
    state.query = okq(FX.injoignable);
    const b = render(<OffExchangeShortShareBlock enabled />);
    expect(text(b.container)).toContain('La base du serveur ne répond pas');
    expect(text(b.container)).not.toMatch(RAW_KEYS);
  });

  it('hors de l’écran, la requête ne part pas et le bloc attend', () => {
    state.query = { data: undefined, isLoading: false, isError: false };
    const { container } = render(<OffExchangeShortShareBlock enabled={false} />);
    expect(state.enabled).toEqual([false]);
    expect(text(container)).not.toContain('Séance du');
  });
});
