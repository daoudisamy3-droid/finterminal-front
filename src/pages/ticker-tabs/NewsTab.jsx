import { useParams } from 'react-router-dom';
import NewsFeed from '../../components/news/NewsFeed';

export default function NewsTab() {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();

  return (
    <div className="p-6">
      <NewsFeed symbol={upperSymbol} />
    </div>
  );
}
