// F171, lot 2 (audit d'affichage du 25/12, constats Z1-12, Z1-17, Z2-6 / Z5-5, Z2-9).
// Corps de la vraie route quand elle répond : `cftc_positioning_2026_09_17.json`,
// `agenda_2026_12_12.json`, `ratios_amounts_2026_11_16.json`,
// `tenk_sections_2026_11_28.json`. Le seul corps écrit ici est celui de la voie
// FMP de `/ratios`, que la route ne sert plus (0 fois sur 7 depuis le 2026-09-14) :
// un corps minimal, qui ne prétend pas être une réponse du back.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { dataAgeText } from '../src/utils/macroExtended.js';
import { agendaView } from '../src/utils/agenda.js';
import { extractRatios } from '../src/utils/tickerData.js';
import { withheldRatioNote } from '../src/utils/withheldRatios.js';
import { evEbitdaMultiple } from '../src/utils/infoAmounts.js';
import { tenkSectionsView } from '../src/utils/tenkSections.js';

const fixture = (name) =>
  JSON.parse(readFileSync(join(__dirname, '..', 'scripts', 'fixtures', name), 'utf-8'));
const flat = (s) => s.replace(/\s/g, ' ');

describe('Z1-12 — CFTC : la date de parution est dite habituelle', () => {
  it('ne dit plus « publié le … (vendredi) »', () => {
    const text = dataAgeText({
      report_date: '2026-09-08',
      typical_release_date: '2026-09-11',
      data_age_days: 9,
    });
    expect(text).toBe('arrêté le 08/09/2026 (mardi) · publication habituelle le 11/09/2026 · 9 jours');
    expect(text).not.toMatch(/publié|vendredi/);
  });

  it('sans date habituelle servie, aucune date de parution n’est écrite', () => {
    expect(dataAgeText({ report_date: '2026-09-08', data_age_days: 9 })).toBe(
      'arrêté le 08/09/2026 (mardi) · 9 jours'
    );
  });
});

describe('Z1-17 — Agenda : prix d’introduction en bourse', () => {
  it('lit la fourchette servie comme l’onglet Introductions, sans point anglais', () => {
    // `complete` : sortie de la vraie route, mais introductions SIMULÉES au
    // transport du vrai client Finnhub (la fenêtre réelle du 12/12 n'en avait
    // pas, cf. `gen_agenda_2026_12_12.py`) : la forme est celle de Finnhub.
    const view = agendaView(fixture('agenda_2026_12_12.json').complete.body);
    const details = view.days
      .flatMap((d) => d.events)
      .filter((e) => e.kind === 'ipo')
      .map((e) => flat(e.detail));
    const ranged = details.find((t) => t.includes('14,00 – 16,00'));
    expect(ranged).toContain('prix indicatif 14,00 – 16,00 (devise non servie)');
    expect(details.join(' ')).not.toMatch(/\d\.\d\d/);
  });

  it('un prix absent n’écrit aucun prix ; une fourchette illisible garde son texte', () => {
    const body = (price) => ({
      window: { start: '2026-12-12', end: '2026-12-31', days: 19 },
      families: [],
      entries: [
        { date: '2026-12-16', days_until: 4, family: 'introductions', kind: 'ipo', label: 'X', symbol: null, details: { exchange: 'NASDAQ', price, status: 'expected' } },
      ],
    });
    const only = (price) => flat(agendaView(body(price)).days[0].events[0].detail);
    expect(only(null)).not.toContain('prix indicatif');
    expect(only('TBD')).toContain('prix indicatif TBD');
  });
});

describe('Z2-6 / Z5-5 — voie de secours FMP de /ratios', () => {
  // Corps minimal : FMP ne répond plus, aucun corps réel n'existe.
  const fmp = extractRatios({
    source: 'fmp',
    data: [{ peRatio: 14.2, dividendYield: 0.0044, enterpriseValueMultiple: 9.8 }],
  });

  it('ne lit ni le rendement, ni l’EV/EBITDA, ni l’EV/Revenue, dont l’unité n’est pas mesurée', () => {
    expect(fmp.dividendYield).toBeNull();
    expect(fmp.evEbitda).toBeNull();
    expect(fmp.evRevenue).toBeNull();
    // Ce que FMP sert et que rien ne conteste reste lu.
    expect(fmp.peTtm).toBe(14.2);
  });

  it('le dit à côté du « — », pour les trois champs', () => {
    const note = withheldRatioNote(fmp, 'dividendYield');
    expect(note).toContain('FMP');
    expect(withheldRatioNote(fmp, 'evRevenue')).toBe(note);
    expect(withheldRatioNote(fmp, 'evEbitda', evEbitdaMultiple(fmp).value)).toBe(note);
    expect(withheldRatioNote(fmp, 'peTtm')).toBeNull();
  });

  it('la voie Yahoo (corps réel) est inchangée : rendement 4,2, multiples lus, aucune note', () => {
    const body = fixture('ratios_amounts_2026_11_16.json').NVO;
    const yahoo = extractRatios(body);
    expect(yahoo.unmeasuredUnits).toEqual([]);
    expect(yahoo.dividendYield).toBe(body.data.dividendYield ?? null);
    expect(yahoo.evRevenue).toBe(body.data.enterpriseToRevenue ?? null);
    expect(yahoo.evEbitda).toBe(body.data.enterpriseToEbitda ?? null);
    expect(withheldRatioNote(yahoo, 'dividendYield', 1.2)).toBeNull();
  });
});

describe('Z2-9 — Sections du 10-K : « Volume identique »', () => {
  const FX = fixture('tenk_sections_2026_11_28.json');
  const change = (pct, chars) => {
    const body = JSON.parse(JSON.stringify(FX.EOG));
    const s = body.data.sections.find((x) => x.item === '7');
    s.change_pct = pct;
    s.change_chars = chars;
    return flat(tenkSectionsView(body).sections.find((x) => x.item === '7').change.value);
  };

  it('« identique » seulement quand l’écart servi est de zéro caractère', () => {
    expect(change(0, 0)).toBe('Volume identique');
  });

  it('un écart arrondi à 0,0 % mais non nul est nommé', () => {
    expect(change(0, 12)).toBe('Section modifiée : +12 caractères, moins de 0,05 % du volume');
    expect(change(0, -7)).toBe('Section modifiée : −7 caractères, moins de 0,05 % du volume');
  });

  it('écart en caractères non servi : jamais « identique »', () => {
    expect(change(0, null)).toBe('Écart inférieur à 0,05 % du volume (écart en caractères non servi)');
  });

  it('un écart servi garde sa phrase d’origine (EOG, section 7 : +9,3 %)', () => {
    expect(tenkSectionsView(FX.EOG).sections.find((x) => x.item === '7').change.value).toMatch(/gagné 9,3/);
  });
});
