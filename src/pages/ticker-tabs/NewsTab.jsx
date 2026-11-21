import { useParams } from 'react-router-dom';
import NewsFeed from '../../components/news/NewsFeed';
import SecFilingsPane from '../../components/filings/SecFilingsPane';
import FilingAlertsPane from '../../components/filings/FilingAlertsPane';

// Trois vues de 1 ACTIONS › Événements, une seule montée à la fois. Depuis F1-e
// (tâche 7 du labo) la vue vient de l'ADRESSE (`view`, clé du manifeste) et
// non plus d'un état local : la barre de vues de la coquille la choisit, et
// « Dépôts SEC » a désormais sa propre adresse.
//
// Une vue à la fois, et la raison est le VOLUME : l'index des dépôts SEC pèse jusqu'à 4,6 Mo (JPM,
// mesuré le 2026-09-16). Le monter à côté du fil d'actualités ferait payer ce
// téléchargement à chaque lecture des news. Ici il ne part qu'au clic sur
// « Dépôts SEC », et reste ensuite en cache 24 h.
//
// « Alertes de dépôt » est une TROISIÈME vue et pas une section du panneau des
// dépôts, pour la même raison de volume : les deux routes lisent le même
// fichier `submissions` côté serveur, mais la famille `filings` en redescend
// l'intégralité quand la famille `filing-alerts` sert un payload de 4 à 10 Ko.
// Les monter ensemble ferait payer le gros fichier à qui ne vient lire que les
// alertes. Le bandeau de la Vue d'ensemble a en général déjà réchauffé cette
// vue-ci.
//
// Clé absente ou inconnue : les actualités, la première des trois.
export default function NewsTab({ view }) {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();

  let pane;
  if (view === 'alertes') pane = <FilingAlertsPane symbol={upperSymbol} />;
  else if (view === 'depots-sec') pane = <SecFilingsPane symbol={upperSymbol} />;
  else pane = <NewsFeed symbol={upperSymbol} />;

  return <div className="p-6 space-y-4">{pane}</div>;
}
