import { getResultsData } from '@/lib/playerResults';
// Page is fixed to the 2026 draft and uses 2025 data provided by the user
import styles from '@/app/results/results.module.scss';
import fs from 'fs/promises';
import path from 'path';

export const metadata = {
  title: 'Draft Preparation — 2026 draft (uses 2025 data)'
};

export default async function DraftPrepPage() {
  // This page is intentionally decoupled from the app-wide season picker.
  // It always shows the 2026 draft prep based on 2025 scoring data.
  const draftSeason = 2026;
  const priorSeason = 2025;

  // Load prior-season computed results (uses local CSVs when available)
  const priorResults = await getResultsData(priorSeason).catch(() => null);

  // Build a list of players and their prior-season fantasy points
  // Prefer user-uploaded CSV scoring data if present
  const csvPath = path.join(process.cwd(), 'src', 'data', '2025-player-data.csv');
  let playersArray = [];
  let csvRows = null;
  try {
    const csv = await fs.readFile(csvPath, 'utf8');
    // Simple CSV parsing that handles quoted fields
    function parseCSV(input) {
      const lines = input.split(/\r?\n/).filter(Boolean);
      if (lines.length === 0) return [];
      const header = lines[0].split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(h => h.replace(/^"|"$/g, '').trim());
      return lines.slice(1).map((line) => {
        const cols = line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(c => c.replace(/^"|"$/g, '').trim());
        const obj = {};
        header.forEach((h, i) => { obj[h] = cols[i] ?? ''; });
        return obj;
      });
    }

    const rows = parseCSV(csv);
    csvRows = rows;
    const map = new Map();
    for (const r of rows) {
      const name = (r['Player'] || r['player'] || '').trim();
      const fpRaw = (r['FPts'] || r['FPTS'] || r['fp'] || '').toString();
      const fp = parseFloat(fpRaw.replace(/[^0-9.\-]/g, '')) || 0;
      if (!name) continue;
      if (!map.has(name) || fp > (map.get(name).fantasyPoints || 0)) {
        map.set(name, { name, fantasyPoints: fp, position: r['Position'] || r['position'] || null, team: r['Team'] || r['team'] || null });
      }
    }
    playersArray = Array.from(map.values()).sort((a, b) => (b.fantasyPoints || 0) - (a.fantasyPoints || 0));
    // remove DST entries from CSV-derived players
    playersArray = playersArray.filter((p) => !(p.position && String(p.position).toUpperCase() === 'DST'));
  } catch (err) {
    // Fallback to previous implementation if CSV not available
    const players = (priorResults && priorResults.picks ? priorResults.picks : [])
      .concat(
        priorResults && priorResults.managers
          ? priorResults.managers.flatMap((m) => m.keepers || [])
          : [],
      )
      .filter(Boolean)
      .reduce((map, p) => {
        const key = p.displayName || p.playerName;
        if (!map.has(key) || (p.fantasyPoints || 0) > (map.get(key).fantasyPoints || 0)) {
          map.set(key, { name: key, fantasyPoints: p.fantasyPoints || 0, position: p.position || null, team: p.team || null });
        }
        return map;
      }, new Map());

    playersArray = Array.from(players.values()).sort((a, b) => (b.fantasyPoints || 0) - (a.fantasyPoints || 0));
    // remove DST entries from fallback players
    playersArray = playersArray.filter((p) => !(p.position && String(p.position).toUpperCase() === 'DST'));
  }

  // ADP removed from Draft Prep — not needed for the manual workflow

  // For now, project each manager to select the top 7 players.
  // Keep manager keepers first (if any), then fill to 7 from the CSV-ranked players.
  const managers = priorResults && priorResults.managers ? priorResults.managers : [];
  // Normalization helper to compare names like "D. Achane" and "Devon Achane"
  const norm = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');

  // If CSV includes team/status assignments, treat those as current team rosters
  // and use them to build manager projections (top 7 per team by 2025 points).
  let csvTeamProjections = null;
  let excludedPlayers = new Set();
  if (csvRows && csvRows.length > 0) {
    const teamMap = new Map();
    for (const r of csvRows) {
      const status = (r['Status'] || r['status'] || '').trim();
      const name = (r['Player'] || r['player'] || '').trim();
      const pos = (r['Position'] || r['position'] || '').trim();
      if (!status) continue;
      const statusLower = status.toLowerCase();
      if (statusLower === 'fa' || statusLower === 'null') continue;
      if (pos && String(pos).toUpperCase() === 'DST') continue;
      const fpRaw = (r['FPts'] || r['FPTS'] || '').toString();
      const fp = parseFloat(fpRaw.replace(/[^0-9.\-]/g, '')) || 0;
      const entry = { name, fantasyPoints: fp, position: pos || null, team: r['Team'] || null };
      if (!teamMap.has(status)) teamMap.set(status, []);
      teamMap.get(status).push(entry);
    }

    csvTeamProjections = Array.from(teamMap.entries()).map(([status, players]) => {
      const sorted = players.sort((a, b) => (b.fantasyPoints || 0) - (a.fantasyPoints || 0));
      return { manager: status, projectedPicks: sorted.slice(0, 7) };
    });

    // Only exclude players who are in the CSV-derived top-7 projections.
    const csvProjectedSet = new Set();
    csvTeamProjections.forEach((tp) => {
      (tp.projectedPicks || []).forEach((p) => {
        if (p && p.name) csvProjectedSet.add(norm(p.name));
      });
    });
    excludedPlayers = csvProjectedSet;
  } else {
    const allKeepers = new Set();
    managers.forEach((m) => {
      (m.keepers || []).forEach((k) => {
        const kn = (k.displayName || k.playerName || '').trim();
        if (kn) allKeepers.add(kn);
      });
    });

    excludedPlayers = new Set(Array.from(allKeepers).map(norm));
    if (priorResults && priorResults.picks) {
      priorResults.picks.forEach((p) => {
        const n = (p.displayName || p.playerName || '').trim();
        if (n) excludedPlayers.add(norm(n));
      });
    }
    managers.forEach((m) => {
      (m.picks || []).forEach((p) => {
        const n = (p.displayName || p.playerName || '').trim();
        if (n) excludedPlayers.add(norm(n));
      });
    });
  }

  let managersProjections = [];
  if (csvTeamProjections) {
    managersProjections = csvTeamProjections;
  } else {
    managersProjections = managers.map((manager) => {
    const projected = [];
    const seen = new Set();
    // add keepers first
    (manager.keepers || []).forEach((k) => {
      const kn = (k.displayName || k.playerName || '').trim();
      if (!kn) return;
      const found = playersArray.find((p) => norm(p.name) === norm(kn));
      // Only include keepers that match a non-DST player from the CSV/ranked list
      if (found) {
        projected.push(found);
        seen.add(found.name);
      }
    });

    for (const p of playersArray) {
      if (projected.length >= 7) break;
      if (seen.has(p.name)) continue;
      projected.push(p);
      seen.add(p.name);
    }

    return { manager: manager.name, projectedPicks: projected };
    });
  }

  // Draftable players: players not currently kept or previously picked, sorted by fantasy points
  let draftablePlayers = playersArray.filter((p) => !excludedPlayers.has(norm(p.name)));
  // Limit to top 100 draftable players
  draftablePlayers = draftablePlayers.slice(0, 100);

  return (
    <main className={styles["results"]}>
      <header className={styles["results__hero"]}>
        <div>
          <p className={styles["results__eyebrow"]}>Draft Preparation</p>
          <h1 className={styles["results__title"]}>Draft Prep — {priorSeason} results</h1>
          <p className={styles["results__lede"]}>Use prior-season fantasy points to prepare for your upcoming draft.</p>
        </div>
      </header>

      <section className={styles["results__panel"]}>
        <div className={styles["results__panel-heading"]}>
          <div>
            <p className={styles["results__eyebrow"]}>Top Players</p>
            <h2 className={styles["results__section-title"]}>Top players by {priorSeason} fantasy points</h2>
          </div>
          <p className={styles["results__panel-note"]}>Showing top 50 by prior-season scoring</p>
        </div>

        <div style={{ marginTop: '1rem' }}>
          <ol>
            {playersArray.slice(0, 50).map((p) => (
              <li key={p.name}>{p.name} — {p.fantasyPoints?.toFixed?.(2) ?? p.fantasyPoints} pts {p.position ? `(${p.position})` : ''} {p.team ? `· ${p.team}` : ''}</li>
            ))}
          </ol>
        </div>
      </section>

      

      <section className={styles["results__panel"]}>
        <div className={styles["results__panel-heading"]}>
          <div>
            <p className={styles["results__eyebrow"]}>Draftable Players</p>
            <h2 className={styles["results__section-title"]}>Draftable Players — ranked by 2025 fantasy points</h2>
          </div>
          <p className={styles["results__panel-note"]}>Excludes confirmed keepers</p>
        </div>

        <div style={{ marginTop: '1rem' }}>
          <ol>
            {draftablePlayers.map((p) => (
              <li key={p.name}>{p.name} — {p.fantasyPoints?.toFixed?.(2) ?? p.fantasyPoints} pts {p.position ? `(${p.position})` : ''} {p.team ? `· ${p.team}` : ''}</li>
            ))}
          </ol>
        </div>
      </section>

      <section className={styles["results__panel"]}>
        <div className={styles["results__panel-heading"]}>
          <div>
            <p className={styles["results__eyebrow"]}>Team Projections</p>
            <h2 className={styles["results__section-title"]}>Projected top 7 per team (CSV roster)</h2>
          </div>
          <p className={styles["results__panel-note"]}>Status column in CSV is treated as team/GM assignment</p>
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
