'use client';

// "Puppy days": a 3D watercolor dog game, a static page in public/puppy-days.
// It runs fullscreen on its own page, so this view is just the doorway to it.
export default function PuppyView() {
  return (
    <div className="puppy-view">
      <div className="puppy-view-card">
        <div className="puppy-view-art" aria-hidden="true">
          <svg viewBox="0 0 120 90" width="120" height="90">
            <ellipse cx="60" cy="80" rx="38" ry="6" fill="rgba(0,0,0,.18)" />
            <ellipse cx="62" cy="56" rx="30" ry="20" fill="#d9a066" />
            <circle cx="36" cy="40" r="17" fill="#e3ad73" />
            <ellipse cx="25" cy="34" rx="7" ry="13" fill="#9c6a3e" transform="rotate(20 25 34)" />
            <ellipse cx="47" cy="32" rx="7" ry="13" fill="#9c6a3e" transform="rotate(-25 47 32)" />
            <circle cx="31" cy="40" r="2.6" fill="#2b2224" />
            <circle cx="42" cy="40" r="2.6" fill="#2b2224" />
            <ellipse cx="36" cy="48" rx="4" ry="3" fill="#2b2224" />
            <path d="M90 50 q14 -14 10 -26" stroke="#d9a066" strokeWidth="7" fill="none" strokeLinecap="round" />
            <rect x="44" y="66" width="8" height="14" rx="4" fill="#d9a066" />
            <rect x="74" y="66" width="8" height="14" rx="4" fill="#d9a066" />
            <path d="M26 54 q10 6 20 0" stroke="#d8634f" strokeWidth="4" fill="none" strokeLinecap="round" />
          </svg>
        </div>
        <h1 className="puppy-view-title">puppy days</h1>
        <p className="puppy-view-blurb">
          Raise a puppy in a little watercolor town. Play frisbee in the park, run the agility yard,
          take odd jobs to earn coins, and spend them on treats, outfits and things for home.
        </p>
        <a className="puppy-view-play" href="/puppy-days/">
          play
        </a>
        <p className="puppy-view-note">
          Opens fullscreen. Works on phones too. Your progress saves in this browser.
        </p>
      </div>
    </div>
  );
}
