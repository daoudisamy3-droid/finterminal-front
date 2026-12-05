import { useTickerOHLCVEnvelope } from '../../hooks/useTickerOHLCV';
import { fxClosesNote } from '../../utils/fxCloses';

/** Avertissement d'une paire de change, sous les bougies quotidiennes ; même requête qu'elles. */
export default function FxClosesNote({ symbol, className = '' }) {
  const { data } = useTickerOHLCVEnvelope(symbol);
  const note = fxClosesNote(data);
  if (!note) return null;
  return (
    <p data-testid="fx-closes" className={`text-xxs text-semantic-warning ${className}`}>
      Attention — paire de change : {note.text}.
    </p>
  );
}
