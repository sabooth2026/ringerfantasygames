/* Events and leagues. Add the next event here; nothing else needs to change. */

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

export const SCORING = {
  qualDepth: 32,            /* 1st = 32 points, 2nd = 31 ... 32nd = 1 */
  cutBonus: 5,              /* made the elimination cut */
  elimWin: 10,              /* each elimination match won (a bye counts) */
  finish: [35, 20, 10],     /* shoot-up: 1st, 2nd, 3rd */
};

export const EVENTS = {
  "lancaster-2027": {
    name: "2027 Lancaster Archery Classic", short: "Lancaster 2027",
    where: "Spooky Nook Sports, Manheim, Pennsylvania", dates: "January 21–24, 2027",
    lockAt: "2027-01-21T11:00:00-06:00",   /* noon Eastern, first qualifying line */
    endsAt: "2027-01-24T23:59:00-05:00",
    divisions: LANCASTER_DIVS,
    slots: [
      { label: "Open Pro", divs: ["OP"] },
      { label: "Women's Open Pro", divs: ["WOP"] },
      { label: "Barebow", divs: ["BB"] },
      { label: "Women's Barebow", divs: ["WBB"] },
      { label: "Olympic Recurve", divs: ["RC", "WRC"] },
      { label: "Flex", divs: null },
      { label: "Flex", divs: null },
    ],
    captain: 1.5, scoring: SCORING, maxScore: 660,
    roster: "data/lancaster-2027.json",
    official: "https://www.lancasterarcheryclassic.com/",
    registrations: "https://www.lancasterarcheryacademy.com/events/tournaments/2027-lancaster-archery-classic/registrations",
    disclaimer: "Not affiliated with or endorsed by Lancaster Archery Supply or the Lancaster Archery Classic.",
  },
};
export const CURRENT = "lancaster-2027";
