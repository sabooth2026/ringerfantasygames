/* Where an archer is from, as the results pages list it: "US-TX" for a state, or a country code. data/places.json holds { place: [name keys] },
   apart from the archer list, so pasting a new list keeps everyone's flag. */
import { key } from "./import.js?v=8";
export const wordsOf = n => key(n).replace(/\b(jr|sr|ii|iii|iv)\b/g, "").trim().split(/\s+/);
export const nameKey = n => wordsOf(n).sort().join(" ");
const STATES = "AL Alabama,AK Alaska,AZ Arizona,AR Arkansas,CA California,CO Colorado,CT Connecticut,DE Delaware,DC Washington DC,FL Florida,GA Georgia,HI Hawaii,ID Idaho,IL Illinois,IN Indiana,IA Iowa,KS Kansas,KY Kentucky,LA Louisiana,ME Maine,MD Maryland,MA Massachusetts,MI Michigan,MN Minnesota,MS Mississippi,MO Missouri,MT Montana,NE Nebraska,NV Nevada,NH New Hampshire,NJ New Jersey,NM New Mexico,NY New York,NC North Carolina,ND North Dakota,OH Ohio,OK Oklahoma,OR Oregon,PA Pennsylvania,RI Rhode Island,SC South Carolina,SD South Dakota,TN Tennessee,TX Texas,UT Utah,VT Vermont,VA Virginia,WA Washington,WV West Virginia,WI Wisconsin,WY Wyoming", COUNTRIES = "ARG Argentina,AUS Australia,AUT Austria,BAH Bahamas,BAN Bangladesh,BAR Barbados,BEL Belgium,BER Bermuda,BRA Brazil,CAN Canada,CHI Chile,CHN China,COL Colombia,CRC Costa Rica,CRO Croatia,CZE Czechia,DEN Denmark,ECU Ecuador,ESA El Salvador,ESP Spain,EST Estonia,FIN Finland,FRA France,GBR Britain,GER Germany,GUA Guatemala,GUY Guyana,HUN Hungary,IND India,IRI Iran,IRL Ireland,ISR Israel,ITA Italy,IVB British Virgin Islands,JAM Jamaica,JPN Japan,KAZ Kazakhstan,KOR South Korea,LUX Luxembourg,MAD Madagascar,MEX Mexico,MGL Mongolia,NED Netherlands,NZL New Zealand,PER Peru,PHI Philippines,POL Poland,PUR Puerto Rico,ROU Romania,SGP Singapore,SLO Slovenia,SRB Serbia,SUI Switzerland,SVK Slovakia,SWE Sweden,THA Thailand,TTO Trinidad and Tobago,TUR Türkiye,UKR Ukraine,USA USA,VIE Vietnam";
const NAMES = Object.fromEntries([...STATES.split(",").map(s => ["US-" + s.slice(0, 2), s.slice(3)]), ...COUNTRIES.split(",").map(s => [s.slice(0, 3), s.slice(4)])]);
/* Turns the file into a lookup: archer name -> { code, name, label }, or null when nobody lists a home for them */
export function placeFinder(file) {
  const at = {}; for (const [p, L] of Object.entries(file || {})) if (NAMES[p]) for (const k of L) at[k] = p;
  return n => { const p = at[nameKey(n)]; return p ? { code: p, name: NAMES[p], label: p.startsWith("US-") ? p.slice(3) : NAMES[p].length > 11 ? p : NAMES[p] } : null; };
}
/* "Mathias Fullerton" -> ["Mathias", "Fullerton"], keeping "de la Cruz" and "See II" whole */
export function splitName(n) {
  const w = String(n).trim().split(/\s+/); let i = w.length - 1; if (i > 1 && /^(jr|sr|ii|iii|iv)\.?$/i.test(w[i])) i--;
  while (i > 1 && /^(de|da|di|du|del|van|von|der|den|la|le)$/i.test(w[i - 1])) i--;
  return i < 1 ? ["", w.join(" ")] : [w.slice(0, i).join(" "), w.slice(i).join(" ")];
}
