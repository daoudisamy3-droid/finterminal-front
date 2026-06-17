export const WM_BASE =
  import.meta.env.VITE_WM_URL ?? 'https://wm-app-production.up.railway.app';

export const WM_VIEWS = {
  carte: {
    label: 'Carte',
    params: {
      theme: 'dark',
      view: 'global',
      zoom: '2',
      layers: 'conflicts,pipelines,minerals,sanctions,tradeRoutes,weather',
    },
  },
  chaines: {
    label: 'Chaînes TV',
    params: {
      theme: 'dark',
      'live-channels': '1',
    },
  },
};

export function wmUrl(viewKey) {
  const v = WM_VIEWS[viewKey] ?? WM_VIEWS.carte;
  const qs = new URLSearchParams(v.params).toString();
  return `${WM_BASE}/?${qs}`;
}
