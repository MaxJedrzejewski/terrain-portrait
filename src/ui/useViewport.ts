import { useEffect, useState } from 'react';

export function useViewport() {
  const read = () => ({ w: window.innerWidth, h: window.innerHeight, mobile: window.innerWidth < 760, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches });
  const [v, setV] = useState(read);
  useEffect(() => {
    const on = () => setV(read());
    const m = matchMedia('(prefers-reduced-motion: reduce)');
    window.addEventListener('resize', on);
    m.addEventListener('change', on);
    return () => {
      window.removeEventListener('resize', on);
      m.removeEventListener('change', on);
    };
  }, []);
  return v;
}
