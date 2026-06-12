import fs from "fs";
import path from "path";
import { parse } from "csv-parse/sync";
import leagueSettings from "@/data/league.json";
import { getLeagueData } from "@/lib/leagueData";
import {
  calculateDefensePoints,
  calculateOffensePoints,
} from "@/lib/fantasyScoring";

const PLAYER_STATS_PATH = path.join(
  process.cwd(),
  leagueSettings.dataSources.offense.file,
);
const DEFENSE_STATS_PATH = path.join(
  process.cwd(),
  leagueSettings.dataSources.defenseSpecialTeams.file,
);

const PLAYER_ALIASES = {
  "keeper:Will:B. Aiyuk": "Brandon Aiyuk",
  "keeper:Tim:B. Robinson": "Bijan Robinson",
  "keeper:Eggman:T. Hill": "Tyreek Hill",
  "keeper:Bull:K. Williams": "Kyren Williams",
  "draft:Kev:J. Williams": "Jameson Williams",
  "draft:Kev:K. Williams": "Kyle Williams",
  "draft:Kev:K. Monongai": "Kyle Monangai",
  "draft:Pat:J. Mixon": "Joe Mixon",
  "draft:Tim:Jav. Williams": "Javonte Williams",
  "draft:Tim:J. Wright": "Jaylen Wright"
};

const GLOBAL_PLAYER_ALIASES = {
  "B. Allen": "Braelon Allen",
  "B. Robinson Jr.": "Brian Robinson",
  "CJ. Stroud": "C.J. Stroud",
  "DJ. Moore": "D.J. Moore",
  "JJ. McCarthy": "J.J. McCarthy",
  "K. Allen": "Keenan Allen",
  "K. Johnson": "Kaleb Johnson",
  "M. Evans": "Mike Evans",
  "R. Wilson": "Russell Wilson",
  "T. Etienne Jr": "Travis Etienne",
  "T.J. Hockenson": "T.J. Hockenson",
  "Z.Charbonet": "Zach Charbonnet"
};

const ZERO_POINT_PLAYERS = new Map([
  ["Brandon Aiyuk", { position: "WR", team: "SF" }],
  ["Joe Mixon", { position: "RB", team: "HOU" }]
]);

const DEFENSE_ALIASES = {
  "Bills DST": "BUF",
  Dallas: "DAL",
  Denver: "DEN",
  "Eagles D": "PHI",
  "Houston DST": "HOU",
  "KC DST": "KC",
  Patriots: "NE",
  "Rams DST": "LAR",
  "Ravens D": "BAL",
  "Steelers D": "PIT",
  "Vikings DST": "MIN"
};

const DEFENSE_NAMES = {
  ARI: "Arizona Cardinals",
  ATL: "Atlanta Falcons",
  BAL: "Baltimore Ravens",
  BUF: "Buffalo Bills",
  CAR: "Carolina Panthers",
  CHI: "Chicago Bears",
  CIN: "Cincinnati Bengals",
  CLE: "Cleveland Browns",
  DAL: "Dallas Cowboys",
  DEN: "Denver Broncos",
  DET: "Detroit Lions",
  GB: "Green Bay Packers",
  HOU: "Houston Texans",
  IND: "Indianapolis Colts",
  JAX: "Jacksonville Jaguars",
  KC: "Kansas City Chiefs",
  LAR: "Los Angeles Rams",
  LAC: "Los Angeles Chargers",
  LV: "Las Vegas Raiders",
  MIA: "Miami Dolphins",
  MIN: "Minnesota Vikings",
  NE: "New England Patriots",
  NO: "New Orleans Saints",
  NYG: "New York Giants",
  NYJ: "New York Jets",
  PHI: "Philadelphia Eagles",
  PIT: "Pittsburgh Steelers",
  SEA: "Seattle Seahawks",
  SF: "San Francisco 49ers",
  TB: "Tampa Bay Buccaneers",
  TEN: "Tennessee Titans",
  WAS: "Washington Commanders"
};

const PERFORMANCE_BANDS = [
  { maximum: 0.1, name: "worst" },
  { maximum: 0.25, name: "poor" },
  { maximum: 0.4, name: "below" },
  { maximum: 0.6, name: "average" },
  { maximum: 0.75, name: "above" },
  { maximum: 0.9, name: "good" },
  { maximum: 1, name: "best" }
];

let resultsCache;

function normalizeName(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/\b(jr|sr|ii|iii|iv)\b/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function readPlayerStats() {
  return parse(fs.readFileSync(PLAYER_STATS_PATH, "utf8"), {
    columns: true,
    skip_empty_lines: true
  });
}

function readDefenseStats() {
  return JSON.parse(fs.readFileSync(DEFENSE_STATS_PATH, "utf8"));
}

function buildPlayerIndexes(playerStats) {
  const byShortName = new Map();
  const byDisplayName = new Map();

  playerStats
    .filter((player) => ["QB", "RB", "WR", "TE", "K"].includes(player.position))
    .forEach((player) => {
      const shortKey = normalizeName(player.player_name);
      const displayKey = normalizeName(player.player_display_name);

      if (!byShortName.has(shortKey)) {
        byShortName.set(shortKey, []);
      }

      byShortName.get(shortKey).push(player);
      byDisplayName.set(displayKey, player);
    });

  return {
    byShortName,
    byDisplayName
  };
}

function getAliasKey(type, managerName, playerName) {
  return `${type}:${managerName}:${playerName}`;
}

function matchOffensePlayer({
  type,
  managerName,
  playerName,
  indexes
}) {
  const alias =
    PLAYER_ALIASES[getAliasKey(type, managerName, playerName)] ||
    GLOBAL_PLAYER_ALIASES[playerName];

  if (alias && ZERO_POINT_PLAYERS.has(alias)) {
    const player = ZERO_POINT_PLAYERS.get(alias);

    return {
      status: "matched",
      displayName: alias,
      position: player.position,
      team: player.team,
      fantasyPoints: 0,
      source: "No 2025 regular-season statistics"
    };
  }

  const aliasMatch = alias
    ? indexes.byDisplayName.get(normalizeName(alias))
    : null;
  const shortMatches =
    indexes.byShortName.get(normalizeName(playerName)) || [];
  const match = aliasMatch || (shortMatches.length === 1 ? shortMatches[0] : null);

  if (!match) {
    return {
      status: "unmatched",
      displayName: playerName,
      position: null,
      team: null,
      fantasyPoints: null,
      source: null
    };
  }

  return {
    status: "matched",
    displayName: match.player_display_name,
    position: match.position,
    team: match.recent_team,
    fantasyPoints: calculateOffensePoints(
      match,
      leagueSettings.scoring.offense,
    ),
    source: leagueSettings.dataSources.offense.name
  };
}

function matchDefense(playerName, defenseStats) {
  const team = DEFENSE_ALIASES[playerName];
  const stats = team ? defenseStats[team] : null;

  if (!stats) {
    return null;
  }

  return {
    status: "matched",
    displayName: DEFENSE_NAMES[team] || `${team} Defense`,
    position: "DST",
    team,
    fantasyPoints: calculateDefensePoints(
      stats,
      leagueSettings.scoring.defenseSpecialTeams,
    ),
    source: leagueSettings.dataSources.defenseSpecialTeams.name
  };
}

function scoreSelection(selection, context, indexes, defenseStats) {
  const defenseMatch = matchDefense(selection.playerName, defenseStats);
  const result =
    defenseMatch ||
    matchOffensePlayer({
      ...context,
      playerName: selection.playerName,
      indexes
    });

  return {
    ...selection,
    ...result
  };
}

function getPercentile(value, values) {
  if (values.length <= 1) {
    return 0.5;
  }

  const lowerCount = values.filter((item) => item < value).length;
  const equalCount = values.filter((item) => item === value).length;

  return (lowerCount + ((equalCount - 1) / 2)) / (values.length - 1);
}

function getPerformanceBand(percentile) {
  return (
    PERFORMANCE_BANDS.find((band) => percentile <= band.maximum)?.name ||
    "average"
  );
}

function addPerformanceBands(scoredPicks, scoredKeepers) {
  const scoredSelections = [...scoredPicks, ...scoredKeepers].filter(
    (selection) => selection.status === "matched",
  );
  const pointsByPosition = new Map();

  scoredSelections.forEach((selection) => {
    const group = selection.position || "OTHER";

    if (!pointsByPosition.has(group)) {
      pointsByPosition.set(group, []);
    }

    pointsByPosition.get(group).push(selection.fantasyPoints);
  });

  return scoredSelections.reduce((bands, selection) => {
    const values = pointsByPosition.get(selection.position || "OTHER") || [];
    const percentile = getPercentile(selection.fantasyPoints, values);

    bands.set(selection.resultKey, getPerformanceBand(percentile));
    return bands;
  }, new Map());
}

async function buildResultsData() {
  const leagueData = await getLeagueData();
  const playerStats = readPlayerStats();
  const defenseStats = readDefenseStats();
  const indexes = buildPlayerIndexes(playerStats);

  const scoredPicks = leagueData.picks.map((pick) => ({
    ...scoreSelection(
      pick,
      {
        type: "draft",
        managerName: pick.draftingManager
      },
      indexes,
      defenseStats,
    ),
    resultKey: `pick-${pick.overallPick}`
  }));
  const picksByOverall = new Map(
    scoredPicks.map((pick) => [pick.overallPick, pick]),
  );

  const scoredKeepers = leagueData.managers.flatMap((manager) =>
    manager.keepers.map((keeper) => ({
      ...scoreSelection(
        keeper,
        {
          type: "keeper",
          managerName: manager.name
        },
        indexes,
        defenseStats,
      ),
      managerName: manager.name,
      resultKey: `keeper-${manager.name}-${keeper.keeperNumber}`
    })),
  );
  const keeperByKey = new Map(
    scoredKeepers.map((keeper) => [keeper.resultKey, keeper]),
  );
  const performanceBands = addPerformanceBands(scoredPicks, scoredKeepers);

  const rounds = leagueData.rounds.map((round) => ({
    ...round,
    picks: round.picks.map((pick) => {
      const scoredPick = picksByOverall.get(pick.overallPick);

      return {
        ...scoredPick,
        performanceBand:
          performanceBands.get(scoredPick.resultKey) || "unmatched"
      };
    })
  }));

  const managers = leagueData.managers.map((manager) => {
    const keepers = manager.keepers.map((keeper) => {
      const key = `keeper-${manager.name}-${keeper.keeperNumber}`;
      const scoredKeeper = keeperByKey.get(key);

      return {
        ...scoredKeeper,
        performanceBand:
          performanceBands.get(scoredKeeper.resultKey) || "unmatched"
      };
    });
    const madePicks = manager.madePicks.map((pick) => {
      const scoredPick = picksByOverall.get(pick.overallPick);

      return {
        ...scoredPick,
        performanceBand:
          performanceBands.get(scoredPick.resultKey) || "unmatched"
      };
    });

    return {
      ...manager,
      keepers,
      madePicks,
      draftedPoints: Math.round(
        madePicks.reduce(
          (total, pick) => total + (pick.fantasyPoints || 0),
          0,
        ) * 100,
      ) / 100,
      keeperPoints: Math.round(
        keepers.reduce(
          (total, keeper) => total + (keeper.fantasyPoints || 0),
          0,
        ) * 100,
      ) / 100
    };
  });

  const unmatchedSelections = [
    ...scoredPicks,
    ...scoredKeepers
  ].filter((selection) => selection.status === "unmatched");

  return {
    ...leagueData,
    league: leagueSettings.league,
    scoring: leagueSettings.scoring,
    managers,
    rounds,
    picks: scoredPicks,
    matchedSelectionCount:
      scoredPicks.length + scoredKeepers.length - unmatchedSelections.length,
    totalSelectionCount: scoredPicks.length + scoredKeepers.length,
    unmatchedSelections,
    performanceBands: PERFORMANCE_BANDS.map((band) => band.name)
  };
}

export async function getResultsData() {
  if (!resultsCache) {
    resultsCache = buildResultsData();
  }

  return resultsCache;
}
