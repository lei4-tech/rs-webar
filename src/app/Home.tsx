// The home page, as the prototype draws it: the promise, a dark card to start from (scan a code, paste a link, browse
// the samples) and a few samples. Wider screens set the promise and the card side by side.

import { useEffect, useState } from 'react'
import { navigate, routeOf } from './router.ts'
import { type Sample, loadSamples, srcOf, thumbnailOf, titleOf } from './samples.ts'
import { Icon, Logo, RouteLink, Shell, YardArt, useWide } from './ui.tsx'

export function Home() {
  const wide = useWide()
  const [samples, setSamples] = useState<Sample[]>([])
  useEffect(() => {
    loadSamples().then(setSamples, () => {})
  }, [])

  return (
    <Shell active="home">
      <div className="home">
        {!wide && (
          <div className="home-brand">
            <Logo />
            <span>Fence AR</span>
          </div>
        )}
        <div className="home-hero">
          <div className="home-promise">
            <h1>See the fence before it’s built.</h1>
            <p>Scan the code on a quote or sample card, then stand in the yard and place it at real size.</p>
          </div>
          <div className="start-card">
            <div className="start-art">
              <YardArt />
              <span className="start-tag">Real size · 6 ft</span>
            </div>
            <RouteLink to={{ page: 'scan' }} className="cta-lime">
              <Icon name="scanCode" size={22} />
              Scan fence code
            </RouteLink>
            <div className="start-row">
              <RouteLink to={{ page: 'link' }} className="cta-ghost">
                Paste a link
              </RouteLink>
              <RouteLink to={{ page: 'samples' }} className="cta-ghost">
                Browse samples
              </RouteLink>
            </div>
          </div>
        </div>

        {samples.length > 0 && (
          <section className="home-section">
            <div className="section-head">
              <h2>Sample fences</h2>
              <RouteLink to={{ page: 'samples' }} className="see-all">
                See all {samples.length}
              </RouteLink>
            </div>
            <div className="sample-strip">
              {pickOnePerMaterial(samples).map((sample) => (
                <RouteLink key={sample.file} to={{ page: 'fence', src: srcOf(sample), color: null }} className="strip-card">
                  <img src={thumbnailOf(sample, sample.color)} alt="" loading="lazy" />
                  <span>{titleOf(sample)}</span>
                </RouteLink>
              ))}
            </div>
          </section>
        )}
      </div>
    </Shell>
  )
}

function pickOnePerMaterial(samples: Sample[]): Sample[] {
  const seen = new Set<string>()
  const preferred = ['privacy', 'picket', 'residential', 'spear']
  const sorted = [...samples].sort((a, b) => rank(a) - rank(b))
  return sorted.filter((s) => !seen.has(s.material) && seen.add(s.material))
  function rank(s: Sample): number {
    const i = preferred.indexOf(s.style)
    return i < 0 ? preferred.length : i
  }
}
