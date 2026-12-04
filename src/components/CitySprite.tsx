import { cityItem, CityItemId } from '../city/cityModel';

// Four columns and two rows; render each transparent atlas region without altering the source image.
const buildingTiles: Partial<Record<CityItemId, [number, number]>> = {
  cottage: [0, 0], townhouse: [1, 0], library: [2, 0], school: [3, 0],
  bakery: [0, 1], police: [1, 1], fire: [2, 1], playground: [3, 1],
};
export function CitySprite({ itemId }: { itemId: CityItemId }) {
  const tile = buildingTiles[itemId];
  if (tile) return <svg viewBox="0 0 100 100" width="100%" height="100%" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <svg x="0" y="0" width="100" height="100" viewBox={`${tile[0] * 100} ${tile[1] * 100} 100 100`} style={{ overflow: 'hidden' }}>
    <image href={`${import.meta.env.BASE_URL}city/buildings-v2.png`} x="0" y="0" width="400" height="200"/>
    </svg>
  </svg>;
  const item = cityItem(itemId)!;
  let art;
  if (itemId === 'tree') art = <><path d="M95 140Q106 109 98 64" stroke="#8b6744" strokeWidth="12" fill="none"/><path d="m100 100-25-24m26 12 23-23" stroke="#8b6744" strokeWidth="6"/><g stroke="#52813e" strokeWidth="2"><circle cx="70" cy="61" r="30" fill="#80ab51"/><circle cx="125" cy="64" r="31" fill="#6e9f49"/><circle cx="98" cy="42" r="35" fill="#94bb5d"/></g><path d="M77 37q12-12 25-10" fill="none" stroke="#bedb80" strokeWidth="5" strokeLinecap="round"/></>;
  else if (itemId === 'flowers') art = <><ellipse cx="100" cy="124" rx="76" ry="23" fill="#af855b"/><ellipse cx="100" cy="116" rx="70" ry="21" fill="#73a657"/>{[45,75,105,135,155].map((x,i) => <g key={x}><path d={`M${x} 119v-28`} stroke="#4c803e" strokeWidth="4"/><circle cx={x} cy={83+i%2*12} r="14" fill={i%2 ? '#e9b354' : '#dc8cac'}/><circle cx={x} cy={83+i%2*12} r="5" fill="#fff0a7"/></g>)}</>;
  else if (itemId === 'bench') art = <><path d="M47 114v26m106-26v26" stroke="#526259" strokeWidth="8"/><g fill="#bc8c57" stroke="#855f37" strokeWidth="2"><rect x="35" y="68" width="130" height="14" rx="4"/><rect x="35" y="86" width="130" height="14" rx="4"/><path d="M35 106h130l10 15H25z"/></g><path d="M39 80v38m122-38v38" stroke="#526259" strokeWidth="5"/></>;
  else if (itemId === 'lamp') art = <><path d="M100 137V55" stroke="#596b5b" strokeWidth="8"/><path d="M85 141h30" stroke="#596b5b" strokeWidth="9" strokeLinecap="round"/><path d="m82 29 18-15 18 15-5 33H87z" fill="#ffe49a" stroke="#596b5b" strokeWidth="5"/><path d="M82 29h36m-18 0v32" stroke="#596b5b" strokeWidth="3"/></>;
  else if (itemId === 'fountain') art = <><ellipse cx="100" cy="126" rx="78" ry="24" fill="#b6ab8f" stroke="#867d69" strokeWidth="3"/><ellipse cx="100" cy="119" rx="68" ry="18" fill="#7ec8db"/><path d="M100 120V68" stroke="#d1c3a2" strokeWidth="13"/><ellipse cx="100" cy="74" rx="35" ry="11" fill="#d1c3a2"/><path d="M100 65Q72 15 53 92M100 65q28-50 47 27M100 68V35" fill="none" stroke="#b8edf2" strokeWidth="5" strokeLinecap="round"/></>;
  else if (itemId === 'playground') art = <><ellipse cx="100" cy="132" rx="89" ry="18" fill="#dfbf82"/><path d="m20 125 17-70 18 70m-18-70h53l19 70M90 55l-16 70" stroke="#a8794d" strokeWidth="7" fill="none"/><path d="M52 57v44m24-44v44" stroke="#687a69" strokeWidth="3"/><rect x="49" y="101" width="30" height="7" rx="3" fill="#c57a50"/><path d="M122 127V56h40v71" fill="none" stroke="#aa8050" strokeWidth="7"/><path d="m112 56 30-30 30 30z" fill="#ce7653"/><path d="M148 70q-12 48 36 56" fill="none" stroke="#e6b847" strokeWidth="16"/><path d="M122 78h19m-19 17h14m-14 17h12" stroke="#aa8050" strokeWidth="5"/></>;
  else art = <>
    <path d="m25 62 75-24 75 24v76H25z" fill="#f4dfb3" stroke="#b79265" strokeWidth="2"/>
    <path d="m175 62 13 10v59l-13 7z" fill="#cfb58b"/>
    <path d="m15 63 85-46 85 46-12 9-73-37-73 37z" fill={item.color} stroke="#906346" strokeWidth="2"/>
    <path d="m35 45 17-9V20H36z" fill="#e8c28e"/>
    <path d="M82 137V99q18-22 36 0v38" fill="#9c7554" stroke="#856347" strokeWidth="2"/>
    {[43,137].map(x => <g key={x}><rect x={x} y="83" width="22" height="29" rx="4" fill="#a9d1cf" stroke="#c39e6e" strokeWidth="3"/><path d={`M${x+11} 84v27m-10-14h20`} stroke="#fff4d8" strokeWidth="2"/></g>)}
    <rect x="76" y="53" width="48" height="27" rx="8" fill="#fff0cf" stroke="#c39e6e"/>
    <text x="100" y="73" textAnchor="middle" fontSize="21" fill="#886540">{item.badge}</text>
    {itemId === 'bakery' && <><path d="M29 78h142l8 17H21z" fill="#fff0d3"/><path d="m40 78-3 17m33-17-1 17m32-17v17m30-17 2 17m28-17 4 17" stroke="#c97456" strokeWidth="13"/></>}
    {itemId === 'fire' && <><rect x="74" y="92" width="53" height="46" rx="6" fill="#bb6250"/><path d="M78 103h45m-45 10h45m-45 10h45" stroke="#e6aa81" strokeWidth="3"/></>}
    {itemId === 'police' && <><rect x="80" y="95" width="40" height="43" rx="4" fill="#7da0bd"/><path d="M169 79V24m1 0h20v13h-20" stroke="#587da3" strokeWidth="3" fill="#8cb6d9"/></>}
    {itemId === 'school' && <><circle cx="100" cy="64" r="11" fill="#fff8df" stroke="#9f8054" strokeWidth="2"/><path d="M100 57v8l6 3" stroke="#8b714c" strokeWidth="2" fill="none"/></>}
    {itemId === 'library' && <><path d="M33 76v58m39-58v58m56-58v58m39-58v58" stroke="#ead1a3" strokeWidth="7"/><path d="M23 138h154" stroke="#b79b74" strokeWidth="5"/></>}
    {itemId === 'townhouse' && <><path d="M20 62h160" stroke="#6890a9" strokeWidth="7"/><rect x="38" y="115" width="31" height="8" rx="3" fill="#7c9e55"/><rect x="132" y="115" width="31" height="8" rx="3" fill="#7c9e55"/></>}
  </>;
  return <svg viewBox="0 0 200 160" width="100%" height="100%" aria-hidden="true"><ellipse cx="100" cy="140" rx="78" ry="11" fill="#37542d" opacity=".16"/>{art}</svg>;
}
