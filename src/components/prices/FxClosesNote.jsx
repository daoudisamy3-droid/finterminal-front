import { useTickerOHLCVEnvelope } from '../../hooks/useTickerOHLCV';
import { fxClosesNote } from '../../utils/fxCloses';

/** Avertissement d'une paire de change, sous les bougies quotidiennes ; même requête qu'elles. */
export default function FxClosesNote({ symbol, className }) {
  const { data } = useTickerOHLCVEnvelope(symbol);
  return <FxClosesText body={data} className={className} />;
}

/** Le même, sur un corps déjà lu (bougies d'une semaine ou d'un mois, F95). */
export function FxClosesText({ body, className = '' }) {
  const note = fxClosesNote(body);
  if (!note) return null;
  return (
    <p data-testid="fx-closes" className={`text-xxs text-semantic-warning ${className}`}>
      Attention — paire de change : {note.text}.
    </p>
  );
}
