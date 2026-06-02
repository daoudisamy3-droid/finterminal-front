import Sidebar from '../components/layout/Sidebar';
import TopBar from '../components/layout/TopBar';
import MacroSituationBanner from '../components/macro/MacroSituationBanner';
import PolicySection from '../components/macro/PolicySection';
import YieldCurveSection from '../components/macro/YieldCurveSection';
import InflationSection from '../components/macro/InflationSection';
import ActivitySection from '../components/macro/ActivitySection';
import { LoadingSkeleton, DataUnavailable } from '../components/ui';
import { useMacroEu } from '../hooks/useMacroEu';
import { useMacroUs } from '../hooks/useMacroUs';
import { SEMANTIC_COLORS } from '../components/markets/colors';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

function Skeleton() {
  return (
    <div className="space-y-6">
      <LoadingSkeleton className="h-[120px]" />
      <LoadingSkeleton className="h-[260px]" />
      <LoadingSkeleton className="h-[280px]" />
      <LoadingSkeleton className="h-[200px]" />
      <LoadingSkeleton className="h-[180px]" />
    </div>
  );
}

export default function MacroPage() {
  const eu = useMacroEu();
  const us = useMacroUs();

  const bothLoading = eu.isLoading && us.isLoading;
  const bothFailed = (eu.isError || !eu.data?.data) && (us.isError || !us.data?.data);

  const euData = eu.data?.data || null;
  const usData = us.data?.data || null;

  return (
    <div className="min-h-screen bg-bg text-text-primary flex" style={{ scrollBehavior: 'smooth' }}>
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar />
        <main className="flex-1 overflow-y-auto p-6">
          <div className="max-w-7xl mx-auto" style={{ fontFamily: SANS }}>
            <header style={{ marginBottom: '20px' }}>
              <h1
                className="text-[24px] font-semibold"
                style={{ color: SEMANTIC_COLORS.textPrimary, letterSpacing: '-0.015em' }}
              >
                Macro Économique
              </h1>
              <p className="text-[12px] mt-1" style={{ color: SEMANTIC_COLORS.textSecondary }}>
                Indicateurs zone euro (BCE) et États-Unis (FRED) · Mise à jour quotidienne
              </p>
            </header>

            {bothLoading ? (
              <Skeleton />
            ) : bothFailed ? (
              <DataUnavailable reason="Impossible de charger les indicateurs macro" />
            ) : (
              <div className="space-y-7">
                <MacroSituationBanner euData={euData} usData={usData} />
                <PolicySection euData={euData} usData={usData} />
                <YieldCurveSection usData={usData} />
                <InflationSection euData={euData} usData={usData} />
                <ActivitySection euData={euData} usData={usData} />
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
