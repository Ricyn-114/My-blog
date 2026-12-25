function R() {
  return <path fillRule="evenodd" d="M-2 -92 C10 -92 23 -94 39 -94 C63 -94 78 -87 78 -70 C78 -56 66 -47 48 -45 C73 -40 65 25 132 9 C77 31 61 0 49 -28 C44 -39 40 -43 29 -43 L29 -17 Q29 -2 43 -1 L43 0 L-2 0 L-2 -1 Q13 -2 13 -17 L13 -77 Q13 -90 -2 -91 Z M29 -46 Q61 -45 61 -70 Q61 -94 29 -90Z" />;
}

export function Blossom() {
  return <g fill="var(--petal)">
    {[0,72,144,216,288].map(angle => (
      <path key={angle} transform={"rotate(" + (angle + 12) + ")"} d="M0 0 C-3 -2 -10 -8 -3.2 -15.2 L0 -12.6 L2.5 -15.8 C9 -10 4 -3 0 0Z" />
    ))}
    <circle r="1.65" fill="currentColor" />
  </g>;
}

export function Stamp() {
  return <svg aria-hidden="true" viewBox="-24 -24 48 48" fill="currentColor">
    <g transform="translate(-10.6 10) scale(.222)"><R /></g>
    <g transform="translate(9 -9) scale(.32)"><Blossom /></g>
  </svg>;
}

export function Signature() {
  return <svg aria-hidden="true" viewBox="-4 -108 322 136" fill="currentColor">
    <R />
    <path d="M93 -55 L113 -61 L113 -12 Q113 -1 123 -1 L123 0 H89 V-1 Q100 -2 100 -12 L100 -43 Q100 -54 93 -54Z" />
    <g transform="translate(106 -80) scale(.69) rotate(-15)"><Blossom /></g>
    <path fill="var(--petal)" d="M120 -90Q124 -98 128 -95L127 -93L129 -93Q125 -88 120 -90M112 -98Q108 -101 111 -104Q115 -102 112 -98" />
    <path d="M178 -14 C172 8 128 8 128 -27 C128 -46 141 -58 158 -58 C171 -58 178 -52 177 -46 C176 -40 167 -41 166 -48 Q165 -57 157 -56 C135 -56 133 -1 159 -1 Q171 -1 177 -14Z
    M181 -57H209V-56Q201 -55 205 -46L218 -13L231 -46Q235 -55 224 -56V-57H245V-56Q239 -55 235 -46L211 12C208 20 204 25 194 24C183 23 185 12 193 16Q204 22 208 12L212 1L191 -47Q187 -56 181 -56Z
    M250 -53L269 -59V-49Q277 -58 289 -58Q308 -58 308 -40V-11Q308 -2 318 -1V0H286V-1Q297 -2 297 -11V-41C297 -60 279 -59 270 -47V-11Q270 -2 280 -1V0H248V-1Q259 -2 259 -11V-42Q259 -53 250 -52Z" />
  </svg>;
}

export function Sprig() {
  return <svg aria-hidden="true" width="36" height="36" viewBox="-2 -18 38 38" className="sprig">
    <path d="M0 17 Q13 11 21 -11 M11 8 Q15 6 25 6 M16 0 L12 -8" fill="none" stroke="currentColor" />
    <g transform="translate(21 -6) scale(.69) rotate(40)"><Blossom /></g>
    <g transform="translate(9 8) scale(.48)"><Blossom /></g>
    <path d="M25 6Q29 0 33 4L31 6L33 7Q29 10 25 6Z" fill="var(--petal)" />
  </svg>;
}
