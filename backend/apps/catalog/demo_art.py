"""Studio-style SVG product renders for demo data (no external assets needed)."""


def _mix(h, t, amt):
    h = h.lstrip("#"); r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4)); tr, tg, tb = t
    return "#%02x%02x%02x" % tuple(round(c + (tc - c) * amt) for c, tc in ((r, tr), (g, tg), (b, tb)))


def light(h, a=.25): return _mix(h, (255, 255, 255), a)
def dark(h, a=.3): return _mix(h, (0, 0, 0), a)


BODY = {
    "tee": "M118 92 L158 74 Q200 106 242 74 L282 92 L328 150 L292 176 L278 156 L278 352 L122 352 L122 156 L108 176 L72 150 Z",
    "shirt": "M112 88 L160 72 L200 120 L240 72 L288 88 L350 296 L314 308 L284 188 L284 364 L116 364 L116 188 L86 308 L50 296 Z",
    "dress": "M158 78 L178 78 Q200 118 222 78 L242 78 L256 168 L268 214 L336 372 L64 372 L132 214 L144 168 Z",
    "pants": "M122 84 L278 84 L296 372 L214 372 L200 196 L186 372 L104 372 Z",
    "coat": "M104 84 L166 68 L200 128 L234 68 L296 84 L360 336 L316 348 L264 196 L264 376 L136 376 L136 196 L84 348 L40 336 Z",
    "hoodie": "M108 104 Q150 56 200 92 Q250 56 292 104 L352 306 L312 318 L286 204 L286 360 L114 360 L114 204 L88 318 L48 306 Z",
}


def _details(shape, c):
    d, l = dark(c, .35), light(c, .3)
    def S(w=1.6, o=.55):
        return f'stroke="{d}" stroke-opacity="{o}" stroke-width="{w}" fill="none" stroke-linecap="round"'
    s = S()
    if shape == "tee":
        return (f'<path d="M158 74 Q200 112 242 74" {S(3)}/><path d="M164 80 Q200 118 236 80" {S()} stroke-dasharray="3 4"/>'
                f'<path d="M122 156 L128 176 M278 156 L272 176" {s}/><path d="M122 346 H278" {S()} stroke-dasharray="3 4"/>')
    if shape == "shirt":
        btn = "".join(f'<circle cx="200" cy="{y}" r="3.4" fill="{l}" stroke="{d}" stroke-opacity=".5"/>' for y in range(150, 350, 34))
        return (f'<path d="M160 72 L200 128 L170 150 L148 96 Z" fill="{l}" fill-opacity=".8" stroke="{d}" stroke-opacity=".5"/>'
                f'<path d="M240 72 L200 128 L230 150 L252 96 Z" fill="{l}" fill-opacity=".8" stroke="{d}" stroke-opacity=".5"/>'
                f'<path d="M200 128 V364" {s}/><rect x="226" y="198" width="34" height="38" rx="3" {s}/>{btn}'
                f'<path d="M116 356 H284" {S()} stroke-dasharray="3 4"/>')
    if shape == "dress":
        return (f'<path d="M144 168 Q200 188 256 168" {s}/><path d="M138 200 Q200 222 262 200" {S(1.6,.3)}/>'
                f'<path d="M180 214 Q170 300 128 372 M220 214 Q230 300 272 372 M200 220 V372" {S(2.4,.28)}/>')
    if shape == "pants":
        return (f'<rect x="122" y="84" width="156" height="16" fill="{d}" fill-opacity=".18" stroke="{d}" stroke-opacity=".5"/>'
                f'<path d="M200 100 V196 M200 100 q16 30 0 60" {s}/><circle cx="150" cy="92" r="2.6" fill="{d}"/><circle cx="250" cy="92" r="2.6" fill="{d}"/>'
                f'<path d="M146 120 Q150 150 148 190 M254 120 Q250 150 252 190" {S(1.6,.3)}/>')
    if shape == "coat":
        btn = "".join(f'<circle cx="212" cy="{y}" r="5" fill="{d}" fill-opacity=".85"/>' for y in (200, 246, 292))
        return (f'<path d="M166 68 L200 128 L150 188 L128 130 Z" fill="{l}" fill-opacity=".7" stroke="{d}" stroke-opacity=".55"/>'
                f'<path d="M234 68 L200 128 L250 188 L272 130 Z" fill="{l}" fill-opacity=".7" stroke="{d}" stroke-opacity=".55"/>'
                f'<path d="M200 128 V372" {S(2.4)}/>{btn}<path d="M76 300 H146 M254 300 H324" {S(1.6,.3)}/>')
    if shape == "hoodie":
        return (f'<path d="M150 74 Q200 126 250 74 Q256 126 200 150 Q144 126 150 74 Z" fill="{d}" fill-opacity=".22" stroke="{d}" stroke-opacity=".5"/>'
                f'<path d="M186 140 V204 M214 140 V204" stroke="{l}" stroke-width="3.5" stroke-linecap="round"/>'
                f'<path d="M150 276 H250 L262 340 H138 Z" {s}/><path d="M114 346 H286" {S()} stroke-dasharray="3 4"/>')
    return ""


def render(shape, color, label="VELORA", variant="main", seed=0):
    """variant: main (full garment on hanger) | detail (zoomed crop)"""
    c, lt, dk = color, light(color, .28), dark(color, .28)
    bg1, bg2 = ("#f8f4ec", "#e4dac7") if variant == "main" else ("#ece3d2", "#d6c9b0")
    zoom = 'transform="translate(-52 -62) scale(1.26)"' if variant == "main" else 'transform="translate(-170 -170) scale(1.85)"'
    hanger = ('<path d="M200 36 q0 -14 12 -14 q10 0 10 9 M200 36 L200 60 M200 60 L150 82 M200 60 L250 82" stroke="#8b7a55" stroke-width="3" fill="none" stroke-linecap="round"/>'
              if variant == "main" else "")
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{bg1}"/><stop offset="1" stop-color="{bg2}"/></linearGradient>
<radialGradient id="spot" cx=".5" cy=".38" r=".62"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{lt}"/><stop offset=".5" stop-color="{c}"/><stop offset="1" stop-color="{dk}"/></linearGradient>
<linearGradient id="fold" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".16"/><stop offset=".18" stop-color="#000" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".1"/><stop offset=".82" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient>
<filter id="tex" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="{seed}" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .11 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter>
<clipPath id="cp"><path d="{BODY[shape]}"/></clipPath>
</defs>
<rect width="400" height="500" fill="url(#bg)"/><rect width="400" height="500" fill="url(#spot)"/>
<g {zoom}>
<ellipse cx="204" cy="396" rx="130" ry="13" fill="#2a2418" opacity=".22" filter="url(#sh)"/>
{hanger}
<path d="{BODY[shape]}" transform="translate(5 8)" fill="#2a2418" opacity=".16" filter="url(#sh)"/>
<path d="{BODY[shape]}" fill="url(#g)"/>
<g clip-path="url(#cp)"><rect x="40" y="60" width="320" height="330" fill="url(#fold)"/>
<path d="M120 120 Q160 220 130 380 M280 110 Q250 230 276 380 M190 150 Q200 260 186 380" stroke="#000" stroke-opacity=".07" stroke-width="10" fill="none" filter="url(#sh)"/>
<rect x="40" y="60" width="320" height="330" fill="#000" filter="url(#tex)"/></g>
<path d="{BODY[shape]}" fill="none" stroke="{dk}" stroke-opacity=".6" stroke-width="1.6"/>
{_details(shape, c)}
</g>
<text x="200" y="478" text-anchor="middle" font-family="Georgia,serif" font-size="13" letter-spacing="7" fill="#8a7a55">{label}</text>
</svg>'''
