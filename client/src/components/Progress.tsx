import { useEffect, useState } from 'react';

/**
 * Shows an animated bar and a running timer while a request is in flight. The request runs on the server
 * as one call, so the timer shows elapsed time rather than a percentage.
 */
export function Progress({ label }: { label: string }) {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const started = Date.now();
    const id = window.setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 500);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="progress" role="status" aria-live="polite">
      <div className="progress-head">
        <span>{label}</span>
        <span className="progress-time">{seconds}s</span>
      </div>
      <div className="progress-track" aria-hidden="true">
        <div className="progress-bar" />
      </div>
    </div>
  );
}
