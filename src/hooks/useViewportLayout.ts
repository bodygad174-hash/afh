import { useEffect, useState } from 'react';
import { resolveLayoutMode, type LayoutMode } from '../utils/layoutMode';

function getOverrideFromUrl(): LayoutMode | 'auto' {
  if (typeof window === 'undefined') return 'auto';
  const param = new URLSearchParams(window.location.search).get('layout');
  if (param === 'mobile' || param === 'tablet' || param === 'desktop') {
    return param;
  }
  return 'auto';
}

export function useViewportLayout(): LayoutMode {
  const [override, setOverride] = useState<LayoutMode | 'auto'>(() => getOverrideFromUrl());
  const [width, setWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440
  );

  useEffect(() => {
    const sync = () => {
      setWidth(window.innerWidth);
      setOverride(getOverrideFromUrl());
    };
    sync();
    window.addEventListener('resize', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('resize', sync);
      window.removeEventListener('popstate', sync);
    };
  }, []);

  return resolveLayoutMode(width, override);
}
