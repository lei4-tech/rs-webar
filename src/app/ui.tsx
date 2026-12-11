// The pieces every page shares, drawn as the prototype draws them: its icons, the logo, the round back button and
// page bar, and the navigation (a tab bar along the bottom of a phone; a bar along the top of anything wider).

import { Grid } from 'antd'
import type { ReactNode } from 'react'
import { type Route, back, hrefOf, navigate } from './router.ts'
import { kAccent, kInk } from './theme.ts'

const kIcons = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  scan: 'M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M9 9h6v6H9z',
  scanCode:
    'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 9h3v3H8zM13 13h3v3h-3zM13 8h3M8 15h2',
  samples: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  back: 'M15 18l-6-6 6-6',
  close: 'M6 6l12 12M18 6L6 18',
  chevron: 'M9 6l6 6-6 6',
  share: 'M12 15V3M8 7l4-4 4 4M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7',
  ar: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5',
  torch: 'M8 2h8l-2 6h-4zM10 8h4v13h-4zM12 12v3',
  photo: 'M4 6h16v13H4zM4 15l4-4 4 4 3-3 5 5M15 9.5v.01',
  link: 'M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z',
  reset: 'M4 12a8 8 0 1 0 2.5-5.8M4 4v4h4',
  palette:
    'M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-.5-.2-.8-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5c0-4.1-4-7.4-9-7.4zM7.5 12.5v.01M9.5 8v.01M14.5 8v.01M17 11.5v.01',
  check: 'M5 12l5 5L20 7',
} as const

export type IconName = keyof typeof kIcons

export function Icon({ name, size = 20, color = 'currentColor', width = 2 }: { name: IconName; size?: number; color?: string; width?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={kIcons[name]} />
    </svg>
  )
}

export function Logo({ size = 34 }: { size?: number }) {
  return (
    <span className="logo" style={{ width: size, height: size }}>
      <svg width={size * 0.6} height={size * 0.6} viewBox="0 0 24 24" fill="none" stroke={kAccent} strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d="M5 20V7l2-3 2 3v13M15 20V7l2-3 2 3v13M3 11h18M3 16h18" />
      </svg>
    </span>
  )
}

/** A link that moves within the app without reloading it. */
export function RouteLink({ to, className, children, label, style }: { to: Route; className?: string; children: ReactNode; label?: string; style?: React.CSSProperties }) {
  return (
    <a
      href={hrefOf(to)}
      className={className}
      aria-label={label}
      style={style}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
        e.preventDefault()
        navigate(to)
      }}
    >
      {children}
    </a>
  )
}

export function RoundButton({ icon, label, onClick, dark }: { icon: IconName; label: string; onClick(): void; dark?: boolean }) {
  return (
    <button type="button" className={`round-button${dark ? ' dark' : ''}`} aria-label={label} onClick={onClick}>
      <Icon name={icon} color={dark ? '#F5F6F2' : kInk} />
    </button>
  )
}

/** A sub-page's bar: back, its title, and whatever it puts on the right. */
export function PageBar({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <header className="page-bar">
      <RoundButton icon="back" label="Back" onClick={back} />
      <span className="page-bar-title">{title}</span>
      {right}
    </header>
  )
}

const kTabs: { label: string; icon: IconName; to: Route }[] = [
  { label: 'Home', icon: 'home', to: { page: 'home' } },
  { label: 'Scan', icon: 'scan', to: { page: 'scan' } },
  { label: 'Samples', icon: 'samples', to: { page: 'samples' } },
]

export function useWide(): boolean {
  const screens = Grid.useBreakpoint()
  return !!screens.md
}

/** A page with the app's navigation: the tab bar under it on a phone, the top bar over it on anything wider. */
export function Shell({ active, children }: { active: Route['page']; children: ReactNode }) {
  const wide = useWide()
  return (
    <div className={`shell ${wide ? 'wide' : 'phone'}`}>
      {wide && (
        <header className="top-nav">
          <RouteLink to={{ page: 'home' }} className="brand">
            <Logo />
            <span>Fence AR</span>
          </RouteLink>
          <nav aria-label="Main" className="top-nav-links">
            {kTabs.map((tab) => (
              <RouteLink key={tab.label} to={tab.to} className={`top-nav-link${tab.to.page === active ? ' on' : ''}`}>
                <Icon name={tab.icon} size={18} width={1.9} />
                {tab.label}
              </RouteLink>
            ))}
          </nav>
        </header>
      )}
      <main className="shell-main">{children}</main>
      {!wide && (
        <nav aria-label="Main" className="tab-bar">
          {kTabs.map((tab) => {
            const on = tab.to.page === active
            return (
              <RouteLink key={tab.label} to={tab.to} className={`tab${on ? ' on' : ''}`}>
                <span className="tab-pill">
                  <Icon name={tab.icon} width={1.9} />
                </span>
                {tab.label}
              </RouteLink>
            )
          })}
        </nav>
      )}
    </div>
  )
}

/** The prototype's back yard with a three-run fence standing in it, a placement grid under it. */
export function YardArt({ colors = ['#A0522D', '#A0522D', '#A0522D'] }: { colors?: string[] }) {
  const [c1, c2, c3] = [colors[0], colors[1] ?? colors[0], colors[2] ?? colors[0]]
  return (
    <svg viewBox="0 0 1200 1000" preserveAspectRatio="xMidYMid slice" className="yard-art" role="img" aria-label="A three-run fence in a back yard">
      <defs>
        <linearGradient id="ya-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#A9CBE3" />
          <stop offset="1" stopColor="#E4ECE6" />
        </linearGradient>
        <pattern id="ya-dots" width="26" height="26" patternUnits="userSpaceOnUse">
          <circle cx="13" cy="13" r="2.6" fill="#FFFFFF" />
        </pattern>
        <filter id="ya-soft" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
      </defs>
      <rect x="0" y="0" width="1200" height="440" fill="url(#ya-sky)" />
      <path d="M0 430 C60 380 110 400 150 372 C200 340 250 390 300 360 C350 330 400 380 450 356 C500 336 560 384 610 362 C660 340 720 386 770 366 C830 344 880 392 930 372 L930 440 L0 440 Z" fill="#5C7A55" />
      <path d="M0 440 C80 410 140 420 220 402 C300 386 380 416 470 404 L470 440 Z" fill="#4A6646" />
      <rect x="930" y="300" width="270" height="150" fill="#D8D0C2" />
      <path d="M910 306 L1065 220 L1220 306 Z" fill="#6F5548" />
      <rect x="975" y="345" width="56" height="48" fill="#9DB4C4" />
      <rect x="1090" y="345" width="56" height="48" fill="#9DB4C4" />
      <rect x="0" y="436" width="1200" height="564" fill="#789E57" />
      <path d="M600 436 L180 1000 L330 1000 Z M600 436 L480 1000 L630 1000 Z M600 436 L780 1000 L930 1000 Z M600 436 L1080 1000 L1200 1000 L1200 960 Z M600 436 L0 760 L0 860 Z" fill="#83A961" />
      <g opacity="0.75">
        <path d="M330 600 L870 600 L1110 880 L90 880 Z" fill="url(#ya-dots)" />
      </g>
      <g>
        <ellipse cx="620" cy="660" rx="250" ry="56" fill="#000000" opacity="0.22" filter="url(#ya-soft)" />
        <polygon points="410,690 520,600 520,500 410,540" fill={c1} />
        <polygon points="520,600 680,600 680,500 520,500" fill={c2} />
        <polygon points="680,600 790,690 790,540 680,500" fill={c3} />
        <path
          d="M428 675 L428 533 M447 660 L447 527 M465 645 L465 520 M483 630 L483 513 M502 615 L502 507 M547 600 L547 500 M573 600 L573 500 M600 600 L600 500 M627 600 L627 500 M653 600 L653 500 M698 615 L698 507 M717 630 L717 513 M735 645 L735 520 M753 660 L753 527 M772 675 L772 533"
          stroke="#000000"
          strokeOpacity="0.16"
          strokeWidth="2.5"
        />
        <path d="M410 560 L520 518 L680 518 L790 560" stroke="#000000" strokeOpacity="0.12" strokeWidth="5" fill="none" />
        <path d="M410 540 L520 500 L680 500 L790 540" stroke="#000000" strokeOpacity="0.3" strokeWidth="6" fill="none" />
        <rect x="404" y="528" width="12" height="166" rx="2" fill="#34332F" />
        <rect x="515" y="491" width="10" height="112" rx="2" fill="#34332F" />
        <rect x="675" y="491" width="10" height="112" rx="2" fill="#34332F" />
        <rect x="784" y="528" width="12" height="166" rx="2" fill="#34332F" />
      </g>
    </svg>
  )
}

export function ArIcon() {
  return <Icon name="ar" color={kAccent} />
}
