import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { GlassNav } from '@zakisheriff/liquid-glass';
import '@zakisheriff/liquid-glass/styles.css';

function Icon({ d, fill }) {
  return (
    <svg viewBox="0 0 24 24" fill={fill || 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="24" height="24">
      <path d={d} />
    </svg>
  );
}

function IconMulti({ paths, circles, fill }) {
  return (
    <svg viewBox="0 0 24 24" fill={fill || 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="24" height="24">
      {paths && paths.map((d, i) => <path key={i} d={d} />)}
      {circles && circles.map((c, i) => <circle key={i} cx={c[0]} cy={c[1]} r={c[2]} />)}
    </svg>
  );
}

const ICON_DATA = {
  home: { paths: ['M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-4 0a1 1 0 01-1-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 01-1 1'] },
  queue: { paths: ['M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z'] },
  clients: { paths: ['M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2', 'M23 21v-2a4 4 0 00-3-3.87m-4-12a4 4 0 010 7.75'], circles: [[9, 7, 4]] },
  history: { paths: ['M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z'] },
  orcamentos: { paths: ['M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2'] },
  defeitos: { paths: ['M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z'] },
  settings: { paths: ['M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4'] },
  quotes: { paths: ['M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2'] },
  catalog: { paths: ['M3 3h7v7H3z', 'M14 3h7v7h-7z', 'M14 14h7v7h-7z', 'M3 14h7v7H3z'] },
  company: { paths: ['M3 21h18', 'M5 21V5a2 2 0 012-2h10a2 2 0 012 2v16', 'M9 9h2', 'M13 9h2', 'M9 13h2', 'M13 13h2', 'M10 21v-4h4v4'] },
};

function makeIcon(data) {
  if (data.circles || data.paths.length > 1) {
    return <IconMulti paths={data.paths} circles={data.circles} />;
  }
  return <Icon d={data.paths[0]} />;
}

function LiquidDock({ config }) {
  const { tabs, activeTab, urls, onTabChange } = config;
  const initialTab = typeof activeTab === 'number' ? activeTab : 0;
  const [active, setActive] = useState(initialTab);
  useEffect(() => {
    if (initialTab !== 0) {
      setTimeout(() => {
        const btns = document.querySelectorAll('[role="tab"]');
        if (btns[initialTab]) btns[initialTab].click();
      }, 150);
    }
  }, []);

  const items = tabs.map(tab => ({
    label: tab.label,
    icon: makeIcon(ICON_DATA[tab.id] || ICON_DATA.queue),
    activeIcon: makeIcon(ICON_DATA[tab.id] || ICON_DATA.queue),
  }));

  function handleChange(index) {
    const tab = tabs[index];
    if (urls && urls[tab.id]) {
      window.location.href = urls[tab.id] + '#' + tab.id;
      return;
    }
    setActive(index);
    if (onTabChange) onTabChange(tab.id, index);
    if (window.showPage) window.showPage(tab.id);
  }

  return (
    <GlassNav
      items={items}
      activeIndex={active}
      onChange={handleChange}
      intensity={6}
      aria-label="Navegação"
      style={{
        position: 'fixed',
        bottom: '12px',
        left: '50%',
        transform: 'translateX(-50%)',
        width: 'calc(100% - 24px)',
        maxWidth: '480px',
        zIndex: 100,
        paddingBottom: 'calc(4px + env(safe-area-inset-bottom, 0px))',
      }}
    />
  );
}

window.__mountLiquidDock = function(containerId, config) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const root = createRoot(el);
  root.render(<LiquidDock config={config} />);
};
