// The art of the two AR badges: a chibi worker in a hard hat and a yellow safety vest, as a die-cut sticker (a white
// edge, a soft shadow) whose tools break out of its round frame. One swings a hammer (take the fence down and place it
// again), the other paints, a dripping brush in one hand and a bucket in the other (its colors). SVG, 260×260.

const kInk = '#2b211c'
const kSkin = 'url(#skin)'
const kShirt = '#3e73d6'
const kPaint = '#ff6b4a'

function sticker(background: string, body: string, front: string, extraDefs = ''): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -10 260 260" width="520" height="520">
<defs>
  <linearGradient id="hat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe46b"/><stop offset="1" stop-color="#f7b500"/></linearGradient>
  <linearGradient id="vest" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe44d"/><stop offset="1" stop-color="#f6c10f"/></linearGradient>
  <radialGradient id="skin" cx="42%" cy="38%" r="70%"><stop offset="0" stop-color="#ffe3c9"/><stop offset="1" stop-color="#f3b68b"/></radialGradient>
  <linearGradient id="steel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3e8ee"/><stop offset="1" stop-color="#7c8692"/></linearGradient>
  <linearGradient id="wood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d28c4b"/><stop offset="1" stop-color="#94592a"/></linearGradient>
  <clipPath id="disc"><circle cx="120" cy="126" r="100"/></clipPath>
  <filter id="sticker" x="-15%" y="-15%" width="130%" height="130%">
    <feMorphology in="SourceAlpha" operator="dilate" radius="6" result="grow"/>
    <feFlood flood-color="#fff"/><feComposite in2="grow" operator="in" result="edge"/>
    <feGaussianBlur in="grow" stdDeviation="4"/><feOffset dy="5" result="drop"/>
    <feFlood flood-color="#000" flood-opacity="0.32"/><feComposite in2="drop" operator="in" result="shadow"/>
    <feMerge><feMergeNode in="shadow"/><feMergeNode in="edge"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>
  ${extraDefs}
</defs>
<g filter="url(#sticker)">
  <circle cx="120" cy="126" r="100" fill="url(#bg)"/>
  <g clip-path="url(#disc)">${background}${torso}</g>
  <circle cx="120" cy="126" r="100" fill="none" stroke="${kInk}" stroke-width="4"/>
  <g stroke="${kInk}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">${body}${front}</g>
</g>
</svg>`
}

// Shoulders and vest, cut off by the frame.
const torso = `
<g stroke="${kInk}" stroke-width="3.5" stroke-linejoin="round">
  <path d="M58 250 C58 196 84 170 120 170 C156 170 182 196 182 250 Z" fill="${kShirt}"/>
  <path d="M110 156 L130 156 L131 174 L109 174 Z" fill="${kSkin}"/>
  <path d="M72 250 L77 190 C86 180 98 173 109 172 L120 204 L131 172 C142 173 154 180 163 190 L168 250 Z" fill="url(#vest)"/>
  <path d="M74 208 L166 208 L167 221 L73 221 Z" fill="#eef2f6"/>
  <path d="M74 212 L166 212" stroke="#b9c3cd" stroke-width="2"/>
  <rect x="86" y="226" width="18" height="14" rx="3" fill="#ffd21f"/>
</g>`

// The head in its hard hat; `face` is the eyes, brows and mouth.
function head(face: string, hat = ''): string {
  return `
  <circle cx="77" cy="128" r="10" fill="${kSkin}"/>
  <circle cx="163" cy="128" r="10" fill="${kSkin}"/>
  <circle cx="120" cy="124" r="44" fill="${kSkin}"/>
  <ellipse cx="96" cy="144" rx="8" ry="5" fill="#ff8f8f" opacity="0.55" stroke="none"/>
  <ellipse cx="144" cy="144" rx="8" ry="5" fill="#ff8f8f" opacity="0.55" stroke="none"/>
  <path d="M117 136 Q120 139 123 136" fill="none" stroke-width="3"/>
  ${face}
  <path d="M72 106 C72 54 168 54 168 106 Z" fill="url(#hat)"/>
  <path d="M110 59 C112 53 128 53 130 59 L132 104 L108 104 Z" fill="#ffd84a"/>
  <rect x="60" y="100" width="120" height="15" rx="7.5" fill="#f2a900"/>
  <path d="M84 94 C85 78 96 68 106 65" fill="none" stroke="#fff" stroke-opacity="0.75" stroke-width="6"/>
  ${hat}`
}

const kSparkle = (x: number, y: number, r: number, fill: string) =>
  `<path d="M${x} ${y - r} Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y} Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r} Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y} Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r} Z" fill="${fill}" stroke-width="2.5"/>`

// Sun rays behind the hammer worker.
const rays = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2
  const b = a + Math.PI / 12
  const p = (t: number) => `${(120 + Math.cos(t) * 160).toFixed(1)} ${(126 + Math.sin(t) * 160).toFixed(1)}`
  return `<path d="M120 126 L${p(a)} L${p(b)} Z" fill="#fff" opacity="0.16"/>`
}).join('')

export const kMoveArt = sticker(
  rays,
  // Thumbs up on the left; the eager face.
  `<path d="M84 190 L62 164" fill="none" stroke-width="27"/>
   <path d="M84 190 L62 164" fill="none" stroke="${kShirt}" stroke-width="20"/>
   <rect x="46" y="146" width="28" height="24" rx="9" fill="${kSkin}"/>
   <rect x="49" y="126" width="12" height="26" rx="6" fill="${kSkin}"/>
   ${head(`
    <path d="M94 112 L111 118" fill="none" stroke-width="5"/>
    <path d="M146 112 L129 118" fill="none" stroke-width="5"/>
    <ellipse cx="104" cy="128" rx="6.5" ry="8.5" fill="${kInk}"/>
    <ellipse cx="136" cy="128" rx="6.5" ry="8.5" fill="${kInk}"/>
    <circle cx="106.5" cy="124.5" r="2.6" fill="#fff" stroke="none"/>
    <circle cx="138.5" cy="124.5" r="2.6" fill="#fff" stroke="none"/>
    <path d="M102 145 Q120 166 138 145 Z" fill="#8a2b2b"/>
    <path d="M104 146 L136 146 L134 151 L106 151 Z" fill="#fff" stroke="none"/>
    <path d="M111 156 Q120 152 129 156 Q120 162 111 156 Z" fill="#ff7b7b" stroke="none"/>`)}`,
  // The hammer, swung up and out of the frame, with sparkles.
  `<path d="M160 186 L192 134" fill="none" stroke-width="27"/>
   <path d="M160 186 L192 134" fill="none" stroke="${kShirt}" stroke-width="20"/>
   <g transform="rotate(-24 194 128)">
     <rect x="188" y="34" width="12" height="104" rx="5" fill="url(#wood)"/>
     <rect x="160" y="16" width="68" height="30" rx="7" fill="url(#steel)"/>
     <rect x="154" y="19" width="10" height="24" rx="3" fill="#5d6671"/>
     <path d="M166 24 L222 24" stroke="#fff" stroke-opacity="0.8" stroke-width="4"/>
   </g>
   <circle cx="194" cy="128" r="12" fill="${kSkin}"/>
   ${kSparkle(232, 70, 12, '#fff27a')}
   ${kSparkle(30, 58, 9, '#fff27a')}
   ${kSparkle(214, 100, 6, '#fff')}`,
  `<radialGradient id="bg" cx="50%" cy="40%" r="65%"><stop offset="0" stop-color="#ffc86b"/><stop offset="1" stop-color="#ff8a3d"/></radialGradient>`,
)

// A blob of paint with droplets around it.
function splat(x: number, y: number, r: number, fill: string): string {
  const drops = [0.3, 1.5, 2.6, 3.9, 5.1].map((a, i) => {
    const d = r * (1.35 + (i % 2) * 0.35)
    return `<circle cx="${(x + Math.cos(a) * d).toFixed(1)}" cy="${(y + Math.sin(a) * d).toFixed(1)}" r="${(r * (0.22 + (i % 3) * 0.08)).toFixed(1)}" fill="${fill}"/>`
  })
  const lobes = Array.from({ length: 7 }, (_, i) => {
    const a = (i / 7) * Math.PI * 2
    return `<circle cx="${(x + Math.cos(a) * r * 0.55).toFixed(1)}" cy="${(y + Math.sin(a) * r * 0.55).toFixed(1)}" r="${(r * 0.55).toFixed(1)}" fill="${fill}"/>`
  })
  return `<circle cx="${x}" cy="${y}" r="${r * 0.8}" fill="${fill}"/>${lobes.join('')}${drops.join('')}`
}

// Splats of paint behind the painter.
const splats = `
  ${splat(52, 74, 17, kPaint)}
  ${splat(178, 52, 9, '#ffd23f')}
  <circle cx="186" cy="200" r="14" fill="#ffd23f"/><circle cx="204" cy="184" r="6" fill="#ffd23f"/>
  <circle cx="40" cy="120" r="10" fill="#c6f36b"/><circle cx="52" cy="104" r="5" fill="#c6f36b"/>
  <circle cx="200" cy="60" r="8" fill="#fff" opacity="0.5"/>`

export const kPaintArt = sticker(
  splats,
  // The bucket in the left hand, slopping over; the happy face with a dab of paint.
  `<g transform="translate(2 4)">
     <path d="M22 168 L82 168 L75 226 L29 226 Z" fill="url(#steel)"/>
     <ellipse cx="52" cy="168" rx="30" ry="8" fill="#dfe5eb"/>
     <ellipse cx="52" cy="168" rx="25" ry="5.5" fill="${kPaint}"/>
     <path d="M30 170 Q31 186 36 186 Q41 186 41 172 Q46 192 52 192 Q58 192 60 172 Q64 184 68 184 Q73 184 74 170" fill="${kPaint}"/>
     <path d="M24 170 Q52 124 80 170" fill="none" stroke-width="4"/>
   </g>
   <path d="M86 190 L60 154" fill="none" stroke-width="27"/>
   <path d="M86 190 L60 154" fill="none" stroke="${kShirt}" stroke-width="20"/>
   <circle cx="56" cy="148" r="12" fill="${kSkin}"/>
   ${head(
     `
    <path d="M96 128 Q104 118 112 128" fill="none" stroke-width="4.5"/>
    <path d="M128 128 Q136 118 144 128" fill="none" stroke-width="4.5"/>
    <path d="M100 143 Q120 168 140 143 Z" fill="#8a2b2b"/>
    <path d="M111 155 Q120 151 129 155 Q120 162 111 155 Z" fill="#ff7b7b" stroke="none"/>
    <path d="M141 146 Q149 140 154 147 Q150 154 142 152 Z" fill="${kPaint}" stroke="none"/>`,
     `<path d="M150 108 Q151 120 155 120 Q159 120 158 108" fill="${kPaint}" stroke-width="2.5"/>`,
   )}`,
  // The brush, up and out of the frame, dripping.
  `<path d="M160 186 L192 134" fill="none" stroke-width="27"/>
   <path d="M160 186 L192 134" fill="none" stroke="${kShirt}" stroke-width="20"/>
   <g transform="rotate(20 194 128)">
     <rect x="188" y="62" width="12" height="76" rx="6" fill="url(#wood)"/>
     <rect x="182" y="40" width="24" height="26" rx="4" fill="url(#steel)"/>
     <path d="M182 42 L206 42 L208 20 Q201 4 194 14 Q187 4 180 20 Z" fill="${kPaint}"/>
   </g>
   <circle cx="194" cy="128" r="12" fill="${kSkin}"/>
   <path d="M226 64 Q232 74 226 78 Q220 74 226 64 Z" fill="${kPaint}" stroke-width="2.5"/>
   <path d="M218 90 Q222 97 218 100 Q214 97 218 90 Z" fill="${kPaint}" stroke-width="2.5"/>
   ${kSparkle(28, 42, 10, '#fff')}`,
  `<radialGradient id="bg" cx="50%" cy="40%" r="65%"><stop offset="0" stop-color="#a6dcff"/><stop offset="1" stop-color="#4a9df0"/></radialGradient>`,
)
