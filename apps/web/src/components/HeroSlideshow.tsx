import { useEffect, useState } from 'react';

const INTERVAL_MS = 6000;

/**
 * Fotos decorativas que se alternam com fusão suave. Com `prefers-reduced-motion` fica só a primeira,
 * parada. Só a foto visível carrega de imediato; as outras entram em segundo plano.
 */
export function HeroSlideshow({ urls }: { urls: string[] }) {
  const [active, setActive] = useState(0);
  const count = urls.length;

  useEffect(() => {
    if (count < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => setActive((current) => (current + 1) % count), INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [count]);

  return (
    <div aria-hidden className="absolute inset-0">
      {urls.map((url, index) => (
        <img
          key={url}
          src={url}
          alt=""
          loading={index === 0 ? 'eager' : 'lazy'}
          className={`absolute inset-0 size-full object-cover transition-opacity duration-1000 motion-reduce:transition-none ${
            index === active ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ))}
    </div>
  );
}
