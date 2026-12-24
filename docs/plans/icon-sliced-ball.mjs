// Variations of the sliced ball, the owner's favorite (2026-12-23). A original, B fewer, C twotone, D speed, E curved.
// Each is (background, main, pop) => SVG in a 64x64 space, drawn at 86%. Team palettes: icon-ideas.mjs.
const BALL='M1,32 C9,17.5 20,12.5 32,12.5 C44,12.5 55,17.5 63,32 C55,46.5 44,51.5 32,51.5 C20,51.5 9,46.5 1,32 Z'
let n=0
const S=(c,w)=>`fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`
const bar=(x,w,c,k=6)=>`<path d="M${x+k},0 H${x+w+k} L${x+w-k},64 H${x-k} Z" fill="${c}"/>`
const wrap=(inner,over='',rot=-32,ball=BALL)=>{const i='b'+n++;return `<clipPath id="${i}"><path d="${ball}"/></clipPath><g transform="rotate(${rot} 32 32)"><g clip-path="url(#${i})">${inner}</g>${over}</g>`}
const lace=(b,w=2.3)=>`<path d="M32,24.5 V39.5 M28.3,27.5 H35.7 M28.3,32 H35.7 M28.3,36.5 H35.7" ${S(b,w)}/>`
export const V={
 original:(b,m,p)=>wrap(bar(-10,19.5,m)+bar(13,8,m)+bar(24.5,15,p)+bar(43,8,m)+bar(54.5,20,m),lace(b)),
 fewer:(b,m,p)=>wrap(bar(-12,31,m)+bar(23,18,p)+bar(45,31,m),`<path d="M32,23 V41 M27.5,27 H36.5 M27.5,32 H36.5 M27.5,37 H36.5" ${S(b,2.7)}/>`),
 twotone:(b,m,p)=>wrap(bar(-10,19.5,p)+bar(13,8,m)+bar(24.5,15,p)+bar(43,8,m)+bar(54.5,20,p),lace(m)),
 speed:(b,m,p)=>wrap(bar(-4,7.5,m)+bar(7,3.5,m)+bar(14,5,m)+bar(22.5,7,m)+bar(33,11,p)+bar(47.5,30,m)),
 curved:(b,m,p)=>wrap(`<rect width="64" height="64" fill="${p}"/><path d="M0,0 H24 Q10,32 24,64 H0 Z M64,0 H40 Q54,32 40,64 H64 Z" fill="${m}"/><path d="M24,0 Q10,32 24,64 M40,0 Q54,32 40,64 M14,4 Q-.5,32 14,60 M50,4 Q64.5,32 50,60" ${S(b,3.4)}/>`,`<path d="M23,32 H41 M27,28.3 V35.7 M32,28.3 V35.7 M37,28.3 V35.7" ${S(b,2.6)}/>`)
}
