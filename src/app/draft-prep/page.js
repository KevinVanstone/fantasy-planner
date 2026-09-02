import DraftableTable from '@/app/draft-prep/DraftableTable';
import {
  DEFAULT_DRAFT_PREP_LEAGUE,
  DRAFT_PREP_LEAGUES,
} from '@/app/draft-prep/leagues';
import playerRankings from '@/data/2026-player-rankings.json';
import styles from '@/app/results/results.module.scss';
import fs from 'fs/promises';
import path from 'path';
import Link from 'next/link';

export const metadata = {
  title: 'Draft Preparation'
};

function parseCSV(input) {
  const lines = input.split(/\r?\n/).filter(Boolean);
  if (lines.length === 0) return [];

  const splitRow = (row) => row
    .split(/,(?=(?:[^\"]*\"[^\"]*\")*[^\"]*$)/)
    .map((cell) => cell.replace(/^\"|\"$/g, '').trim());
  const header = splitRow(lines[0]);

  return lines.slice(1).map((line) => {
    const cols = splitRow(line);
    return Object.fromEntries(header.map((heading, index) => [heading, cols[index] ?? '']));
  });
}

function normalizePlayerName(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function parseKeepers(rows) {
  if (rows.length === 0) return [];

  const managers = Object.keys(rows[0]).filter(Boolean);
  return managers.flatMap((manager) => {
    return rows.slice(0, 7).flatMap((row) => {
      const abbreviatedName = row[manager]?.trim();
      return abbreviatedName ? [{ manager, abbreviatedName }] : [];
    });
  });
}

function resolveKeeper(keeper, players, rosterStatusByManager = {}) {
  const exact = players.find(
    (player) => normalizePlayerName(player.name) === normalizePlayerName(keeper.abbreviatedName),
  );
  if (exact) return exact;

  const suffixes = new Set(['jr', 'sr', 'ii', 'iii', 'iv']);
  const getNameParts = (name) => {
    const abbreviated = name.trim().match(/^([a-z]+)\.\s*(.+)$/i);
    const tokens = (abbreviated ? abbreviated[2] : name).trim().split(/\s+/);
    const firstName = (abbreviated ? abbreviated[1] : tokens.shift())
      .replace(/[^a-z]/gi, '')
      .toLowerCase();
    const lastName = tokens
      .map((token) => token.replace(/[^a-z]/gi, '').toLowerCase())
      .filter((token) => token && !suffixes.has(token))
      .join('');
    return { firstName, lastName };
  };
  const keeperName = getNameParts(keeper.abbreviatedName);
  const candidates = players.filter((player) => {
    const playerName = getNameParts(player.name);
    return playerName.firstName.startsWith(keeperName.firstName)
      && playerName.lastName === keeperName.lastName;
  });
  const expectedStatus = rosterStatusByManager[keeper.manager]?.toLowerCase();
  return candidates.find((player) => player.status?.toLowerCase() === expectedStatus)
    || candidates.sort((a, b) => (a.adp || Infinity) - (b.adp || Infinity))[0];
}

export default async function DraftPrepPage({ searchParams }) {
  const query = await searchParams;
  const requestedLeague = Array.isArray(query?.league) ? query.league[0] : query?.league;
  const leagueKey = DRAFT_PREP_LEAGUES[requestedLeague]
    ? requestedLeague
    : DEFAULT_DRAFT_PREP_LEAGUE;
  const league = DRAFT_PREP_LEAGUES[leagueKey];
  const { priorSeason } = league;

  const leagueSelector = (
    <section className={styles['results__league-selector']} aria-labelledby="league-selector-title">
      <div>
        <p className={styles['results__eyebrow']}>Data source</p>
        <h1 id="league-selector-title" className={styles['results__league-title']}>Choose a league</h1>
      </div>
      <div className={styles['results__league-toggle']} aria-label="Draft preparation league">
        {Object.entries(DRAFT_PREP_LEAGUES).map(([key, option]) => (
          <Link
            key={key}
            href={`/draft-prep?league=${key}`}
            className={`${styles['results__league-option']} ${key === leagueKey ? styles['results__league-option--active'] : ''}`}
            aria-current={key === leagueKey ? 'page' : undefined}
          >
            <span>{option.name}</span>
            {!option.dataSources && <small>Data coming soon</small>}
          </Link>
        ))}
      </div>
    </section>
  );

  if (!league.dataSources) {
    return (
      <main className={styles.results}>
        {leagueSelector}
        <section className={styles['results__panel']}>
          <p className={styles['results__eyebrow']}>{league.name}</p>
          <h2 className={styles['results__section-title']}>League data coming soon</h2>
          <p className={styles['results__empty-note']}>
            Add Empire&apos;s player, ADP, draft ID, and draft-pick sources to enable this view.
          </p>
        </section>
      </main>
    );
  }

  // Build a list of players from the 2025 ADP file, using ADP as source of truth
  const csvPath = path.join(process.cwd(), league.dataSources.adp);
  let playersArray = [];
  let csvRows = null;
  try {
    const csv = await fs.readFile(csvPath, 'utf8');
    const rows = parseCSV(csv);
    csvRows = rows;
    const map = new Map();
    for (const r of rows) {
      const name = (r['Player'] || r['player'] || r['player_name'] || '').trim();
      const fpRaw = (r['FPts'] || r['FPTS'] || r['fp'] || r['fantasy_points'] || '').toString();
      const fpPerGameRaw = (r['FP/G'] || r['fp/g'] || r['FPPerGame'] || '').toString();
      const adpRaw = (r['ADP'] || r['adp'] || r['overall_rank'] || '').toString();
      const status = (r['Status'] || r['status'] || r['roster_status'] || '').trim();
      const fp = parseFloat(fpRaw.replace(/[^0-9.\-]/g, '')) || 0;
      const gamesPlayed = Number.parseFloat(r['games_played']) || 0;
      const fpPerGame = parseFloat(fpPerGameRaw.replace(/[^0-9.\-]/g, '')) || (gamesPlayed ? fp / gamesPlayed : 0);
      const adp = parseFloat(adpRaw.replace(/[^0-9.\-]/g, '')) || 0;
      if (!name) continue;
      const existing = map.get(name);
      if (!existing || adp < (existing.adp || Infinity)) {
        map.set(name, {
          name,
          fantasyPoints: fp,
          fpPerGame,
          adp,
          status,
          position: r['Position'] || r['position'] || null,
          team: r['Team'] || r['team'] || null,
        });
      }
    }
    playersArray = Array.from(map.values()).sort((a, b) => (a.adp || Infinity) - (b.adp || Infinity));
    // remove DST entries from CSV-derived players
    playersArray = playersArray.filter((p) => !(p.position && String(p.position).toUpperCase() === 'DST'));
  } catch {
    // Stay within the selected league if its ADP export is temporarily unavailable.
    try {
      const playerCsv = await fs.readFile(
        path.join(process.cwd(), league.dataSources.playerData),
        'utf8',
      );
      csvRows = parseCSV(playerCsv);
      playersArray = csvRows
        .map((row) => ({
          name: (row.Player || row.player || row.player_name || '').trim(),
          fantasyPoints: Number.parseFloat(row.FPts || row.FPTS || row.fantasy_points || 0) || 0,
          fpPerGame: Number.parseFloat(row['FP/G'] || 0) || ((Number.parseFloat(row.fantasy_points) || 0) / (Number.parseFloat(row.games_played) || Infinity)),
          adp: Number.parseFloat(row.ADP || row.RkOv || row.overall_rank || 0) || 0,
          status: (row.Status || row.status || row.roster_status || '').trim(),
          position: row.Position || row.position || null,
          team: row.Team || row.team || null,
        }))
        .filter((player) => player.name && String(player.position).toUpperCase() !== 'DST')
        .sort((a, b) => (a.adp || Infinity) - (b.adp || Infinity));
    } catch {
      playersArray = [];
      csvRows = null;
    }
  }

  const rankingByName = new Map(
    playerRankings.map((player) => [normalizePlayerName(player.name), player.rank]),
  );
  playersArray = playersArray.map((player) => {
    const rank = rankingByName.get(normalizePlayerName(player.name));
    return {
      ...player,
      rank,
      versusAdp: rank !== undefined && player.adp ? player.adp - rank : undefined,
    };
  });

  let draftPicks = [];
  try {
    const draftPicksJson = await fs.readFile(
      path.join(process.cwd(), league.dataSources.draftPicks),
      'utf8',
    );
    draftPicks = JSON.parse(draftPicksJson);
  } catch {
    draftPicks = [];
  }

  // ADP removed from Draft Prep — not needed for the manual workflow

  let keeperSelections = [];
  try {
    const keeperCsv = await fs.readFile(
      path.join(process.cwd(), league.dataSources.keepers),
      'utf8',
    );
    keeperSelections = parseKeepers(parseCSV(keeperCsv));
  } catch {
    keeperSelections = [];
  }
  const hasKeeperSelections = keeperSelections.length > 0;
  const resolvedKeepers = keeperSelections.map((keeper) => ({
    ...keeper,
    player: resolveKeeper(keeper, playersArray, league.rosterStatusByManager),
  }));
  let excludedPlayers = new Set(
    resolvedKeepers.filter((keeper) => keeper.player).map((keeper) => normalizePlayerName(keeper.player.name)),
  );
  let managersProjections = [...new Set(keeperSelections.map((keeper) => keeper.manager))]
    .map((manager) => ({
      manager,
      projectedPicks: resolvedKeepers
        .filter((keeper) => keeper.manager === manager)
        .map((keeper) => keeper.player)
        .filter(Boolean),
    }));
  if (!hasKeeperSelections && csvRows) {
    const teamMap = new Map();
    for (const row of csvRows) {
      const status = (row.Status || row.status || row.roster_status || '').trim();
      const player = playersArray.find(
        (candidate) => normalizePlayerName(candidate.name)
          === normalizePlayerName(row.Player || row.player || row.player_name),
      );
      if (!status || ['fa', 'null'].includes(status.toLowerCase()) || !player) continue;
      if (!teamMap.has(status)) teamMap.set(status, []);
      teamMap.get(status).push(player);
    }
    managersProjections = [...teamMap.entries()].map(([manager, players]) => ({
      manager,
      projectedPicks: players.sort((a, b) => (a.adp || Infinity) - (b.adp || Infinity)).slice(0, 7),
    }));
    excludedPlayers = new Set(
      managersProjections.flatMap(({ projectedPicks }) => projectedPicks.map((player) => normalizePlayerName(player.name))),
    );
  }

  // Draftable players: players not currently in any manager's projected top 7
  let draftablePlayers = playersArray.filter(
    (player) => !excludedPlayers.has(normalizePlayerName(player.name)),
  );
  const draftPickPositions = [...new Set(draftPicks.map((p) => p.overallPick))];
  const maxDraftPick = draftPickPositions.length > 0 ? Math.max(...draftPickPositions) : 100;
  const visibleCount = Math.max(100, maxDraftPick);
  draftablePlayers = draftablePlayers.slice(0, visibleCount);

  return (
    <main className={styles["results"]}>
      {leagueSelector}

      <section className={styles["results__panel"]}>
        <div className={styles["results__panel-heading"]}>
          <div>
            <p className={styles["results__eyebrow"]}>Free Agents</p>
            <h2 className={styles["results__section-title"]}>Free Agents — sorted by 2026 ADP</h2>
          </div>
          <p className={styles["results__panel-note"]}>Sortable by player, status, preferred rank, ADP, versus ADP, total FPts, and FP / G</p>
        </div>

        <DraftableTable
          players={draftablePlayers}
          draftPicks={draftPicks}
          keptPlayerCount={league.keptPlayerCount}
        />
      </section>

      <section className={styles["results__panel"]}>
        <div className={styles["results__panel-heading"]}>
          <div>
            <p className={styles["results__eyebrow"]}>{hasKeeperSelections ? 'Final Keepers' : 'Team Projections'}</p>
            <h2 className={styles["results__section-title"]}>{hasKeeperSelections ? 'Final seven keepers per team' : 'Projected top 7 per team'}</h2>
          </div>
          <p className={styles["results__panel-note"]}>{hasKeeperSelections ? 'From the 2026 keeper selections' : 'Based on roster status and ADP'}</p>
        </div>

        <div style={{ marginTop: '1rem', overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={{ textAlign: 'left', padding: '0.5rem 0.75rem' }}>Team / GM</th>
                {[1,2,3,4,5,6,7].map((n) => (
                  <th key={n} style={{ textAlign: 'left', padding: '0.5rem 0.75rem' }}>Pick {n}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {managersProjections.map((m) => (
                <tr key={m.manager} style={{ borderTop: '1px solid rgba(255,255,255,0.03)' }}>
                  <td style={{ padding: '0.5rem 0.75rem', fontWeight: 700 }}>{m.manager}</td>
                  {[0,1,2,3,4,5,6].map((i) => {
                    const p = m.projectedPicks[i];
                    return (
                      <td key={i} style={{ padding: '0.5rem 0.75rem' }}>{p ? `${p.name} (${p.fantasyPoints?.toFixed?.(2) ?? p.fantasyPoints} pts)` : ''}</td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      
    </main>
  );
}
