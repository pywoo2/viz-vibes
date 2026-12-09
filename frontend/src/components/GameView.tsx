'use client';

// "2026 AI in review": the scroll-to-ride pelican game, a static page in public/2026.
// Embedded without its own music, so the site's player keeps playing underneath.
export default function GameView() {
  return (
    <div className="game-view">
      <iframe src="/2026?embed=1" title="2026 AI in review" className="game-frame" />
    </div>
  );
}
