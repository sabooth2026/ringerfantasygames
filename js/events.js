/* Every tournament, in one list. The front page features the current one, switches to the next
   by itself a few days after it ends (HOLD_DAYS), and moves finished ones to Past leagues.
   status "ready" = the league page exists; "soon" = announced on the front page only.
   local: true = a club or just-for-fun game. It gets its own "Local games" section and never
   takes the featured spot from a big tournament. */
export const HOLD_DAYS = 3;

/* cut = archers who reach the elimination bracket, finalists = archers in the shoot-up.
   Source: 2027 Classic rulebook, section 9.2 (cuts) and chapter 12 (finals).
   If officials change a cut, the commissioner can override it when starting a bracket. */
const d = (name, short, color, cut, finalists) => ({ name, short, color, cut, finalists });
export const LANCASTER_DIVS = {
  OP:  d("Open Pro", "Open Pro", "#c40000", 64, 8),
  WOP: d("Women's Open Pro", "Women's Pro", "#a3195b", 32, 4),
  MOP: d("Masters Open Pro", "Masters Pro", "#8a5a2b", 32, 4),
  BB:  d("Barebow", "Barebow", "#2c4f9e", 64, 8),
  WBB: d("Women's Barebow", "Women's Barebow", "#3a6fd0", 16, 4),
  RC:  d("Olympic Recurve", "Recurve", "#6d3fb0", 32, 4),
  WRC: d("Women's Olympic Recurve", "Women's Recurve", "#8c52c9", 16, 4),
  MRC: d("Masters Olympic Recurve", "Masters Recurve", "#57408a", 16, 4),
  OPEN:d("Open", "Open", "#b04a00", 64, 8),
  WO:  d("Women's Open", "Women's Open", "#b8326b", 32, 4),
  MO:  d("Masters Open", "Masters Open", "#7a6420", 32, 4),
  WMO: d("Women's Masters Open", "Women's Masters", "#8d4f62", 16, 4),
  SO:  d("Senior Open", "Senior Open", "#5b5f66", 32, 4),
  BH:  d("Bowhunter", "Bowhunter", "#4d6a29", 32, 4),
  WBH: d("Women's Bowhunter", "Women's Bowhunter", "#64803d", 16, 4),
  LB:  d("Longbow", "Longbow", "#2f6b5e", 32, 4),
};

/* Youth Showdowns: archers 11 to 17. Cuts and finals from the same rulebook (4.1.3) */
export const YOUTH_DIVS = {
  YO:  d("Youth Open", "Youth Open", "#b04a00", 32, 4),
  YFO: d("Youth Female Open", "Female Open", "#b8326b", 16, 4),
  RY:  d("Youth Recurve", "Youth Recurve", "#6d3fb0", 16, 4),
  RYF: d("Youth Female Recurve", "Female Recurve", "#8c52c9", 16, 4),
  BHY: d("Youth Bowhunter", "Youth Bowhunter", "#4d6a29", 16, 4),
  YBB: d("Youth Barebow", "Youth Barebow", "#2c4f9e", 16, 4),
};

/* Block color and bow picture for a division's cards: deep blue for pros, bright blue for recurve, barebow and longbow, slate for the rest */
const DEEP = "#0a22a8", BLUE = "#1370ad", SLATE = "#26336b";
export const LOOK = { OP: [DEEP, "target"], WOP: [DEEP, "target"], MOP: [DEEP, "target"], BH: [SLATE, "hunter"], WBH: [SLATE, "hunter"], BB: [BLUE, "barebow"], WBB: [BLUE, "barebow"],
  LB: [BLUE, "longbow"], RC: [BLUE, "recurve"], WRC: [BLUE, "recurve"], MRC: [BLUE, "recurve"],
  YO: [DEEP, "target"], YFO: [DEEP, "target"], BHY: [SLATE, "hunter"], RY: [BLUE, "recurve"], RYF: [BLUE, "recurve"], YBB: [BLUE, "barebow"] };

export const SCORING = {
  qualDepth: 32,            /* 1st = 32 points, 2nd = 31 ... 32nd = 1 */
  cutBonus: 5,              /* made the elimination cut */
  elimWin: 10,              /* each elimination match won (a bye counts) */
  finish: [35, 20, 10],     /* shoot-up: 1st, 2nd, 3rd */
};

export const EVENTS = {
  "lancaster-2027": {
    status: "ready", name: "2027 Lancaster Archery Classic", year: 2027, title: ["2027 Lancaster Classic", "Fantasy League"],
    free: true, prize: "",   /* no prizes for now. Fill in a sentence here and it shows on the front page, My Team and Rules */
    blurb: "An 11 is the best arrow you can shoot, so pick 11 archers. Then name a captain.",
    firstDay: "Thursday, January 21",
    where: "Spooky Nook Sports, Manheim, Pennsylvania", dates: "January 21–24, 2027",
    lockAt: "2027-01-21T11:00:00-06:00",   /* noon Eastern, first qualifying line */
    endsAt: "2027-01-24T23:59:00-05:00",
    divisions: LANCASTER_DIVS,
    slots: [["Open Pro", "OP"], ["Women's Open Pro", "WOP"], ["Masters Open Pro", "MOP"], ["Open", "OPEN"], ["Women's Open", "WO"], ["Bowhunter", "BH"],
      ["Barebow", "BB"], ["Women's Barebow", "WBB"], ["Longbow", "LB"], ["Olympic Recurve", "RC"], ["Women's Olympic Recurve", "WRC"]]
      .map(([label, d]) => ({ label, divs: [d] })),   /* a flex spot would be { label: "Flex", divs: null } */
    youth: "lancaster-2027-youth",   /* the league that Youth Showdowns play in. Leave out and nobody can create one */
    showdowns: true,   /* friends-only groups. false = practice mode only */
    captain: 1.5, scoring: SCORING, maxScore: 660,
    twins: ["Jason Myers"],   /* two people: both shot Open in 2026 */
    roster: "data/lancaster-2027.json", places: "data/places.json",
    past: [{ year: 2026, file: "data/scores-2026.json", url: "https://info.ianseo.net/26LAC/" },   /* newest first */
           { year: 2025, file: "data/scores-2025.json", url: "https://info.ianseo.net/25LAC/" },
           { year: 2026, vegas: true, file: "data/vegas.json", url: "https://ianseo.net/Details.php?toId=27255" },   /* only fills gaps */
           { year: 2025, vegas: true, file: "data/vegas.json", url: "https://ianseo.net/Details.php?toId=21640" }],
    official: "https://www.lancasterarcheryclassic.com/",
    registrations: "https://www.lancasterarcheryacademy.com/events/tournaments/2027-lancaster-archery-classic/registrations",
    disclaimer: "Not affiliated with or endorsed by Lancaster Archery Supply or the Lancaster Archery Classic.",
  },
  /* Youth picks for Lancaster. "parent" keeps it off the front page and out of public view: it is only played inside a Showdown,
     with no public standings, no projections and no Showdown Talk. */
  "lancaster-2027-youth": {
    parent: "lancaster-2027",
    status: "ready", name: "2027 Lancaster Archery Classic Youth", year: 2027, title: ["2027 Lancaster Classic", "Youth Showdowns"],
    free: true, prize: "", firstDay: "Thursday, January 21",
    where: "Spooky Nook Sports, Manheim, Pennsylvania", dates: "January 21–24, 2027",
    lockAt: "2027-01-21T11:00:00-06:00", endsAt: "2027-01-24T23:59:00-05:00",
    divisions: YOUTH_DIVS, slots: Object.entries(YOUTH_DIVS).map(([k, v]) => ({ label: v.name, divs: [k] })),
    showdowns: true, captain: 1.5, scoring: { ...SCORING, qualDepth: 16 }, maxScore: 660,   /* top 16, because the smallest division has about 23 archers */
    roster: "data/lancaster-2027-youth.json", places: "data/places-youth.json",
    past: [{ year: 2026, url: "https://info.ianseo.net/26LAC/" }, { year: 2025, url: "https://info.ianseo.net/25LAC/" },
           { year: 2026, vegas: true, url: "https://ianseo.net/Details.php?toId=27255" }, { year: 2025, vegas: true, url: "https://ianseo.net/Details.php?toId=21640" }],   /* shown as past scores, never as projections */
    official: "https://www.lancasterarcheryclassic.com/",
    registrations: "https://www.lancasterarcheryacademy.com/events/tournaments/2027-lancaster-archery-classic/registrations",
    disclaimer: "Not affiliated with or endorsed by Lancaster Archery Supply or the Lancaster Archery Classic.",
  },
  /* Vegas needs its own scoring before it can open: three days of 300, many archers tied on a
     perfect 900, and a shoot-off. Divisions, roster spots and lock time come with it. */
  "vegas-2027": {
    status: "soon", name: "The Vegas Shoot 2027", year: 2027, title: ["2027 Vegas Shoot", "Fantasy League"],
    blurb: "Three days of shooting, then a shoot-off for the title.",
    where: "Las Vegas, Nevada", dates: "March 11–14, 2027", endsAt: "2027-03-14T23:59:00-07:00",
    official: "https://www.thevegasshoot.com/",
    disclaimer: "Not affiliated with or endorsed by the NFAA or The Vegas Shoot.",
  },
};

/* Finished leagues that live on another site */
export const ARCHIVE = [{ name: "2026 Texas Ringer", dates: "December 4–6, 2026", endsAt: "2026-12-06T23:59:00-06:00", url: "https://texasringer.live/fantasy/?league=ringer-2026#standings" }];

/* What the front page shows at a given moment */
export function lineup(events, archive, now) {
  const over = e => now > Date.parse(e.endsAt), gone = e => now > Date.parse(e.endsAt) + HOLD_DAYS * 864e5;
  const phase = e => over(e) ? "final" : e.status !== "ready" ? "soon" : now < Date.parse(e.lockAt) ? "open" : "live";
  const E = Object.entries(events).filter(([, e]) => !e.parent).map(([id, e]) => ({ id, ...e, phase: phase(e) })).sort((a, b) => Date.parse(a.endsAt) - Date.parse(b.endsAt));
  const big = E.filter(e => !e.local), live = big.filter(e => !gone(e)), done = E.filter(e => over(e) && e.status === "ready").reverse();
  const main = live[0] || done.find(e => !e.local) || null, local = E.filter(e => e.local && !gone(e));
  const past = [...done.filter(e => e !== main && !local.includes(e)).map(e => ({ name: e.name, dates: e.dates, endsAt: e.endsAt, url: e.id + "/#standings" })), ...archive]
    .sort((a, b) => Date.parse(b.endsAt) - Date.parse(a.endsAt));
  return { main, next: live.slice(1), local, past };
}
