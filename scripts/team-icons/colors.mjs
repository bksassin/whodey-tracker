// Icon colors per team, chosen by the owner (Dec 2026): [tile, ball, stripe, ends, laces (tile color when left out)].
// Rules they set: no white ends, each team must read as itself at a glance; NEUTRAL (no team picked) is leather on grass.
const W = '#FFFFFF'
const K = '#101113'
export const NEUTRAL = ['#2F7D3B', '#8A4B22', W, '#8A4B22', W]
export const TEAM_ICON_COLORS = {
  ARI: ['#A81E3C', K, W, K, W],
  ATL: [K, '#C8102E', W, '#A5ACAF', W],
  BAL: ['#4A22A8', K, W, '#D4A72C', W],
  BUF: ['#00338D', '#D50A2E', W, '#D50A2E', W],
  CAR: ['#0085CA', K, '#C4CBCF', K, W],
  CHI: ['#0B162A', '#E04E10', W, '#E04E10'],
  CIN: ['#FB4F14', '#000000', W, '#000000'],
  CLE: ['#4A2A06', '#FF4A0A', W, '#FF4A0A', W],
  DAL: ['#0A2A66', '#B4BDC3', W, '#B4BDC3'],
  DEN: ['#FB4F14', '#002244', W, '#002244', W],
  DET: ['#0076B6', '#BCC3C8', W, '#BCC3C8'],
  GB: ['#1C4B37', '#FFB612', W, '#FFB612'],
  HOU: ['#0A2540', '#C8102E', W, '#C8102E', W],
  IND: ['#003B8E', '#1D5FC4', W, '#1D5FC4', W],
  JAX: ['#007D90', K, '#D7A22A', K, W],
  KC: ['#E31837', '#FFB81C', W, '#FFB81C'],
  LAC: ['#0080C6', '#FFC20E', W, '#FFC20E'],
  LAR: ['#003594', '#FFA300', W, '#FFA300'],
  LV: [K, '#A5ACAF', W, '#A5ACAF'],
  MIA: ['#008E97', '#FC4C02', W, '#005F70', W],
  MIN: ['#4F2683', '#FFC62F', W, '#FFC62F'],
  NE: ['#002244', '#C60C30', W, '#B0B7BC', W],
  NO: [K, '#D3BC8D', W, '#D3BC8D'],
  NYG: ['#0B2A85', '#2C55C9', W, '#D21F3C', W],
  NYJ: ['#125740', '#1E8A63', W, '#1E8A63', W],
  PHI: ['#00565F', K, W, '#B4BDC3', W],
  PIT: [K, '#FFB612', W, '#FFB612'],
  SEA: ['#002244', '#69BE28', W, '#69BE28'],
  SF: ['#AA0000', '#C9AE70', W, '#C9AE70'],
  TB: ['#D50A0A', '#34302B', W, '#FF7900', W],
  TEN: ['#4B92DB', '#0C2340', W, '#D50A2E', W],
  WSH: ['#6B1A1A', '#FFB612', W, '#FFB612'],
}
