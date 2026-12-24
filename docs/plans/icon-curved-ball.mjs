// The owner's pick (2026-12-23): the curved sliced ball. Colors reworked per team: [tile, center, stripe, tip, laces].
// N1 (leather on grass) is the owner's pick for neutral (no team picked); N2-N6 were not used. Drawn at 86% on a rounded tile.
let n=0
// [tile, center, stripe, tip, laces]
export function ball([b,c,s,t,l]){
 const i='e'+n++
 const edge=(x,up)=>up?`Q${x-9},32 ${x+9},0`:`Q${x-9},32 ${x+9},64`
 // region between two left-side curves whose middles are at x1 and x2, and its mirror image
 const band=(x1,x2,f)=>{const L=`M${x1+9},-4 Q${x1-9},32 ${x1+9},68 H${x2+9} Q${x2-9},32 ${x2+9},-4 Z`;return `<path d="${L}" fill="${f}"/><path d="${L}" transform="matrix(-1 0 0 1 64 0)" fill="${f}"/>`}
 const x=20.5
 return `<clipPath id="${i}"><path d="M1,32 C9,17.5 20,12.500 32,12.500 C44,12.500 55,17.500 63,32 C55,46.500 44,51.500 32,51.500 C20,51.500 9,46.500 1,32 Z"/></clipPath><g transform="rotate(-32 32 32)"><g clip-path="url(#${i})"><path d="M${x+9},-4 Q${x-9},32 ${x+9},68 H${55-x} Q${73-x},32 ${55-x},-4 Z" fill="${c}"/>${band(10.3,17.3,s)}${band(-14,7.1,t)}</g><path d="M24.500,32 H39.500 M28,28.300 V35.700 M32,28.300 V35.700 M36,28.300 V35.700" fill="none" stroke="${l??b}" stroke-width="2.500" stroke-linecap="round"/></g>`
}
const W='#FFFFFF',K='#101113'
export const P={
 ARI:['#A81E3C',K,W,K,W], ATL:[K,'#C8102E',W,'#A5ACAF',W], BAL:['#4A22A8',K,W,'#D4A72C',W], BUF:['#00338D','#D50A2E',W,'#D50A2E',W],
 CAR:['#0085CA',K,'#C4CBCF',K,W], CHI:['#0B162A','#E04E10',W,'#E04E10'], CIN:['#FB4F14','#000000',W,'#000000'], CLE:['#4A2A06','#FF4A0A',W,'#FF4A0A',W],
 DAL:['#0A2A66','#B4BDC3',W,'#B4BDC3'], DEN:['#FB4F14','#002244',W,'#002244',W], DET:['#0076B6','#BCC3C8',W,'#BCC3C8'], GB:['#1C4B37','#FFB612',W,'#FFB612'],
 HOU:['#0A2540','#C8102E',W,'#C8102E',W], IND:['#003B8E','#1D5FC4',W,'#1D5FC4',W], JAX:['#007D90',K,'#D7A22A',K,W], KC:['#E31837','#FFB81C',W,'#FFB81C'],
 LV:[K,'#A5ACAF',W,'#A5ACAF'], LAC:['#0080C6','#FFC20E',W,'#FFC20E'], LAR:['#003594','#FFA300',W,'#FFA300'], MIA:['#008E97','#FC4C02',W,'#005F70',W],
 MIN:['#4F2683','#FFC62F',W,'#FFC62F'], NE:['#002244','#C60C30',W,'#B0B7BC',W], NO:[K,'#D3BC8D',W,'#D3BC8D'], NYG:['#0B2A85','#2C55C9',W,'#D21F3C',W],
 NYJ:['#125740','#1E8A63',W,'#1E8A63',W], PHI:['#00565F',K,W,'#B4BDC3',W], PIT:[K,'#FFB612',W,'#FFB612'], SEA:['#002244','#69BE28',W,'#69BE28'],
 SF:['#AA0000','#C9AE70',W,'#C9AE70'], TB:['#D50A0A','#34302B',W,'#FF7900',W], TEN:['#4B92DB','#0C2340',W,'#D50A2E',W], WSH:['#6B1A1A','#FFB612',W,'#FFB612'],
 N1:['#2F7D3B','#8A4B22',W,'#8A4B22',W], N2:['#F3F1EB','#1B3A8C','#E03A2F','#F2A81D',W], N3:['#F3F1EB','#17181A','#17181A','#17181A','#F3F1EB'], N4:['#3A3D45',W,W,W], N5:['#6B3514',W,W,W], N6:['#17181A','#8A4B22',W,'#8A4B22',W]
}
