import PolicyCard from './PolicyCard';
import { useMarketColors } from '../markets/colors';
import { ecbCorridorText, policyRateView } from '../../utils/macroExtended';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

/**
 * Section « Politique monétaire » — RELUE CONTRE LE BACK D'AUJOURD'HUI, et
 * elle affichait deux choses fausses.
 *
 * 1. **`ecb_main_rate` n'est plus la MRR, c'est la FACILITÉ DE DÉPÔT.** Le
 *    back a changé la série sous une clé STABLE (`FM.D.U2.EUR.4F.KR.DFR.LEV`),
 *    délibérément : corriger la donnée sous une clé stable rend le consommateur
 *    juste sans le toucher, là où ajouter une clé juste à côté d'une fausse le
 *    laisse faux. Cette section affichait « Taux directeur » — vrai par
 *    accident, puisque depuis 2024 c'est bien la DFR qui pilote, mais muet sur
 *    LAQUELLE des deux. On reprend donc le `label` SERVI. Mesuré au
 *    2026-09-17 : DFR 2,50 %, MRR 2,65 %.
 * 2. **`fed_funds_rate` est `FEDFUNDS`, la MOYENNE MENSUELLE.** Sa dernière
 *    observation est datée du 2026-08-01 au 2026-09-17, soit un mois et demi
 *    de retard, sous une étiquette « Fed Funds Rate » que tout lecteur lit
 *    comme le taux du jour. Le taux du jour est `EFFR` (3,63 % au 16/09), servi
 *    par le groupe `rates` et affiché dans la section Courbe, avec SOFR, IORB
 *    et la fourchette cible. Ici, le libellé servi dit « moyenne mensuelle » et
 *    un renvoi désigne l'autre section.
 *
 * `ecb_mrr` est une clé ADDITIVE servie à part. Elle est affichée parce que
 * l'écart DFR ↔ MRR est le corridor de la BCE et qu'il se lit : la MRR n'est
 * plus que le plafond depuis 2024. La rendre seule, sans la DFR, serait
 * revenir au libellé faux d'avant.
 */
export default function PolicySection({ euData, usData }) {
  const C = useMarketColors();
  const dfr = policyRateView(euData?.ecb_main_rate, { fallbackLabel: 'Taux directeur BCE' });
  const fedFunds = policyRateView(usData?.fed_funds_rate, { fallbackLabel: 'Taux des fonds fédéraux' });
  const corridor = ecbCorridorText(euData?.ecb_main_rate, euData?.ecb_mrr);

  return (
    <section aria-labelledby="politique-title">
      <h2
        id="politique-title"
        className="text-[16px] font-medium mb-3"
        style={{ color: C.textPrimary, fontFamily: SANS }}
      >
        Politique monétaire
      </h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
        <PolicyCard
          bankLabel="Banque Centrale Européenne"
          rateLabel={dfr?.label ?? 'Taux directeur BCE'}
          mainRate={euData?.ecb_main_rate}
          seriesId={dfr?.seriesId}
          footnote={corridor}
          satellites={[
            {
              key: 'ecb_mrr',
              label: 'Opérations principales de refinancement (MRR)',
              entry: euData?.ecb_mrr,
              format: 'percent',
            },
            { key: 'euribor_3m', label: 'Euribor 3M', entry: euData?.euribor_3m, format: 'percent' },
            { key: 'estr', label: '€STR (au jour le jour)', entry: euData?.estr, format: 'percent' },
          ]}
        />
        <PolicyCard
          bankLabel="Federal Reserve"
          rateLabel={fedFunds?.label ?? 'Taux des fonds fédéraux'}
          mainRate={usData?.fed_funds_rate}
          seriesId={fedFunds?.seriesId}
          footnote="Le taux du JOUR (EFFR), le SOFR, l’IORB et la fourchette cible sont dans la section « Courbe des taux »."
          satellites={[
            { key: 'dxy', label: 'Dollar large (Fed)', entry: usData?.dxy, format: 'index' },
            { key: 'm2', label: 'Masse monétaire M2', entry: usData?.m2, format: 'billions_usd' },
          ]}
        />
      </div>
    </section>
  );
}
