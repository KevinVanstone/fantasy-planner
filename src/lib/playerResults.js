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

function resolveSeasonDataPath(filePath, season) {
  if (!season) {
    return path.join(process.cwd(), filePath);
  }

  const candidate = path.join(
    process.cwd(),
    filePath.replace(/\b2025\b/, String(season)),
  );

  return fs.existsSync(candidate)
    ? candidate
    : path.join(process.cwd(), filePath);
}

const SLEEPER_STATS_URL = (season) =>
  `https://api.sleeper.app/v1/stats/nfl/${leagueSettings.dataSources.defenseSpecialTeams.seasonType}/${season}`;
const SLEEPER_PLAYERS_URL = (season) =>
  `https://api.sleeper.app/v1/players/nfl?season=${season}`;

const sleeperStatsCache = new Map();
const sleeperPlayersCache = new Map();

async function fetchSleeperJson(url) {
  try {
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Sleeper request failed: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    return null;
  }
}

async function fetchSleeperPlayers(season = null) {
  const cacheKey = season ? String(season) : "default";

  if (sleeperPlayersCache.has(cacheKey)) {
    return sleeperPlayersCache.get(cacheKey);
  }

  const url = SLEEPER_PLAYERS_URL(season || leagueSettings.league.season);
  const data = await fetchSleeperJson(url);

  if (data) {
    sleeperPlayersCache.set(cacheKey, data);
    return data;
  }

  return null;
}

async function fetchSleeperStats(season = null) {
  const cacheKey = season ? String(season) : "default";

  if (sleeperStatsCache.has(cacheKey)) {
    return sleeperStatsCache.get(cacheKey);
  }

  const url = SLEEPER_STATS_URL(season || leagueSettings.league.season);
  const data = await fetchSleeperJson(url);

  if (data) {
    sleeperStatsCache.set(cacheKey, data);
    return data;
  }

  return null;
}

function mapSleeperPlayerStats(playerId, metadata, rawStats) {
  const playerName =
    metadata?.full_name ||
    [metadata?.first_name, metadata?.last_name].filter(Boolean).join(" ") ||
    metadata?.search_full_name ||
    playerId;

  return {
    player_id: playerId,
    player_name: playerName,
    player_display_name: playerName,
    position: metadata?.position || rawStats.position || null,
    recent_team: metadata?.team || rawStats.team || null,
    sack_fumbles_lost: Number(rawStats.fum_lost || 0),
    rushing_fumbles_lost: 0,
    receiving_fumbles_lost: 0,
    fumble_recovery_tds: Number(rawStats.fum_rec_td || 0),
    passing_interceptions: Number(rawStats.pass_int || 0),
    passing_tds: Number(rawStats.pass_td || 0),
    passing_yards: Number(rawStats.pass_yd || 0),
    receiving_tds: Number(rawStats.rec_td || 0),
    receiving_yards: Number(rawStats.rec_yd || 0),
    receptions: Number(rawStats.rec || 0),
    rushing_tds: Number(rawStats.rush_td || 0),
    rushing_yards: Number(rawStats.rush_yd || 0),
    rushing_2pt_conversions: Number(rawStats.rush_2pt || 0),
    receiving_2pt_conversions: Number(rawStats.rec_2pt || 0),
    special_teams_tds:
      Number(rawStats.kr_td || 0) + Number(rawStats.pr_td || 0) + Number(rawStats.misc_td || 0),
  };
}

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
  "Z.Charbonet": "Zach Charbonnet",
  "T. Hill": "Tyreek Hill",
  "K. Williams": "Kyren Williams",
  "J. Mixon": "Joe Mixon",
  "T. Tagovailoa": "Tua Tagovailoa"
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

const resultsCache = new Map();

function normalizeName(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/\b(jr|sr|ii|iii|iv)\b/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function getLastName(value) {
  const trimmed = String(value || "").trim();

  if (!trimmed) {
    return value;
  }

  const parts = trimmed.split(/\s+/);

  if (parts.length === 1) {
    const dottedParts = trimmed.split(".");
    if (dottedParts.length > 1) {
      return dottedParts.slice(-1)[0];
    }

    return trimmed;
  }

  return parts.slice(-1)[0];
}

function getInitialLastName(value) {
  const normalized = String(value || "").trim();
  if (!normalized) {
    return normalized;
  }

  const parts = normalized.split(/\s+/);
  if (parts.length === 1) {
    const dottedParts = normalized.split(".");
    if (dottedParts.length > 1) {
      const initial = dottedParts[0].replace(/\.+$/, "");
      const lastName = dottedParts.slice(1).join("");
      return `${initial} ${lastName}`;
    }

    return normalized;
  }

  const firstPart = parts[0].replace(/\.+$/, "");
  const initial = /^[A-Za-z]{1,2}$/.test(firstPart)
    ? firstPart
    : firstPart[0];

  const lastName = normalized.includes(".")
    ? parts.map((part) => part.replace(/\.+$/, "")).slice(-1)[0]
    : parts.slice(-1)[0];

  return `${initial} ${lastName}`;
}

async function readPlayerStats(season = null) {
  const pathToUse = resolveSeasonDataPath(
    leagueSettings.dataSources.offense.file,
    season,
  );

  if (fs.existsSync(pathToUse)) {
    return parse(fs.readFileSync(pathToUse, "utf8"), {
      columns: true,
      skip_empty_lines: true,
    });
  }

  const sleeperStats = await fetchSleeperStats(season);
  const playerMetadata = await fetchSleeperPlayers(season);

  if (sleeperStats && playerMetadata) {
    return Object.entries(sleeperStats).map(([playerId, stats]) =>
      mapSleeperPlayerStats(playerId, playerMetadata[playerId], stats),
    );
  }

  throw new Error(
    `No available offense stats for season ${season || leagueSettings.league.season}`,
  );
}

async function readDefenseStats(season = null) {
  const pathToUse = resolveSeasonDataPath(
    leagueSettings.dataSources.defenseSpecialTeams.file,
    season,
  );

  if (fs.existsSync(pathToUse)) {
    return JSON.parse(fs.readFileSync(pathToUse, "utf8"));
  }

  const sleeperStats = await fetchSleeperStats(season);
  const playerMetadata = await fetchSleeperPlayers(season);

  if (sleeperStats && playerMetadata) {
    return Object.entries(playerMetadata).reduce((result, [playerId, metadata]) => {
      const position = metadata?.position;
      const team = metadata?.team;
      const stats = sleeperStats[playerId];

      if ((position === "DEF" || position === "DST") && team && stats) {
        result[team] = stats;
      }

      return result;
    }, {});
  }

  throw new Error(
    `No available defense stats for season ${season || leagueSettings.league.season}`,
  );
}

function buildPlayerIndexes(playerStats) {
  const byShortName = new Map();
  const byDisplayName = new Map();
  const byLastName = new Map();
  const byInitialName = new Map();

  playerStats
    .filter((player) => ["QB", "RB", "WR", "TE", "K"].includes(player.position))
    .forEach((player) => {
      const shortKey = normalizeName(player.player_name);
      const displayKey = normalizeName(player.player_display_name);
      const lastName = normalizeName(getLastName(player.player_name));
      const initialKey = normalizeName(getInitialLastName(player.player_name));

      if (!byShortName.has(shortKey)) {
        byShortName.set(shortKey, []);
      }

      byShortName.get(shortKey).push(player);
      byDisplayName.set(displayKey, player);

      if (lastName) {
        if (!byLastName.has(lastName)) {
          byLastName.set(lastName, []);
        }
        byLastName.get(lastName).push(player);
      }

      if (initialKey) {
        if (!byInitialName.has(initialKey)) {
          byInitialName.set(initialKey, []);
        }
        byInitialName.get(initialKey).push(player);
      }
    });

  return {
    byShortName,
    byDisplayName,
    byLastName,
    byInitialName,
  };
}

function selectHighestFantasyMatch(candidates) {
  if (!candidates || candidates.length === 0) {
    return null;
  }

  return candidates.reduce((best, candidate) => {
    const candidatePoints = calculateOffensePoints(
      candidate,
      leagueSettings.scoring.offense,
    );

    if (!best || candidatePoints > best.points) {
      return { candidate, points: candidatePoints };
    }

    return best;
  }, null)?.candidate;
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
  const normalizedPlayerName = normalizeName(playerName);
  const normalizedInitialName = normalizeName(getInitialLastName(playerName));
  const shortMatches = indexes.byShortName.get(normalizedPlayerName) || [];
  const initialMatches = indexes.byInitialName.get(normalizedInitialName) || [];
  let match = aliasMatch || (shortMatches.length === 1 ? shortMatches[0] : null);

  if (!match && initialMatches.length === 1) {
    match = initialMatches[0];
  }

  if (!match && playerName.includes(".")) {
    const lastName = normalizeName(getLastName(playerName));
    const prefixName = normalizeName(getInitialLastName(playerName));
    const candidates = indexes.byLastName.get(lastName) || [];

    const filtered = candidates.filter((candidate) => {
      const candidateName = normalizeName(candidate.player_name);
      return candidateName.includes(prefixName);
    });

    if (filtered.length === 1) {
      match = filtered[0];
    } else if (filtered.length > 1) {
      match = selectHighestFantasyMatch(filtered);
    }
  }

  if (!match && shortMatches.length > 1) {
    match = selectHighestFantasyMatch(shortMatches);
  }

  if (!match && initialMatches.length > 1) {
    match = selectHighestFantasyMatch(initialMatches);
  }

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

async function buildResultsData(season = null) {
  const leagueData = await getLeagueData(season);
  const playerStats = await readPlayerStats(season);
  const defenseStats = await readDefenseStats(season);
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
    league: {
      ...leagueSettings.league,
      season: leagueData.season || leagueSettings.league.season,
    },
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

export async function getResultsData(season = null) {
  const cacheKey = season ? String(season) : "default";

  if (!resultsCache.has(cacheKey)) {
    resultsCache.set(cacheKey, buildResultsData(season));
  }

  return resultsCache.get(cacheKey);
}
