// ADP provider helpers and example responses
// This module defines a common shape for ADP data and stubs for providers.
// Providers to consider:
// - fantasypros (commercial, offers API/data product)
// - rtsports / mocks (various sources aggregated by FantasyPros)
// - sleeper (community draft data; may require aggregating recent drafts)

export const ADP_PROVIDERS = {
  FANTASYPROS: 'fantasypros',
  SLEEPER: 'sleeper',
};

// Example ADP record shape returned by providers
// {
//   playerId: '12345',    // provider-specific id when available
//   playerName: 'Joe Player',
//   adp: 12.3,            // average draft position
//   rank: 24,             // overall rank inferred from adp
//   source: 'fantasypros' // provider id
// }

// fetchADP is a stubbed interface. Implement provider-specific logic here.
import fs from 'fs';
import path from 'path';

export async function fetchADP(provider = ADP_PROVIDERS.FANTASYPROS, season = null) {
  // NOTE: many ADP sources require API keys or paid access.
  // For Sleeper we can compute ADP by aggregating public draft picks if draft IDs are provided.
  if (provider === ADP_PROVIDERS.SLEEPER) {
    try {
      // configurable list of public Sleeper draft IDs (place in src/data/adpDraftIds.json)
      const configPath = path.join(process.cwd(), 'src', 'data', 'adpDraftIds.json');
      if (!fs.existsSync(configPath)) return null;

      const draftIds = JSON.parse(fs.readFileSync(configPath, 'utf8')) || [];
      if (!Array.isArray(draftIds) || draftIds.length === 0) return null;

      const picksByPlayer = new Map();

      for (const draftId of draftIds) {
        try {
          const url = `https://api.sleeper.app/v1/draft/${draftId}/picks`;
          const resp = await fetch(url);
          if (!resp.ok) continue;
          const picks = await resp.json();

          // picks is typically an array of pick objects with pick_number or overall pick
          picks.forEach((pick) => {
            const playerName = pick?.metadata?.player_name || pick?.player_name || pick?.display_name || pick?.player_id || null;
            const overall = pick?.overall_pick || pick?.pick || pick?.pick_number || pick?.pick_no || null;

            if (!playerName) return;

            const key = String(playerName).trim();
            if (!picksByPlayer.has(key)) picksByPlayer.set(key, []);
            const numeric = Number(overall);
            picksByPlayer.get(key).push(Number.isFinite(numeric) ? numeric : null);
          });
        } catch (e) {
          // ignore failures for individual drafts
        }
      }

      // compute ADP average for players with at least one pick
      const adpList = [];
      for (const [playerName, positions] of picksByPlayer.entries()) {
        const valid = positions.filter((p) => typeof p === 'number' && !Number.isNaN(p));
        if (valid.length === 0) continue;
        const adp = valid.reduce((a, b) => a + b, 0) / valid.length;
        adpList.push({ playerId: null, playerName, adp: Math.round(adp * 100) / 100, rank: null, source: 'sleeper' });
      }

      // sort and assign ranks
      adpList.sort((a, b) => a.adp - b.adp);
      adpList.forEach((item, i) => (item.rank = i + 1));

      return adpList;
    } catch (err) {
      return null;
    }
  }

  // default: no live ADP available
  return null;
}

// Example mock response you can use during development:
export function exampleAdpResponse() {
  return [
    { playerId: '1', playerName: 'Christian McCaffrey', adp: 1.2, rank: 1, source: 'example' },
    { playerId: '2', playerName: 'Bijan Robinson', adp: 2.1, rank: 2, source: 'example' },
    { playerId: '3', playerName: "Ja'Marr Chase", adp: 3.0, rank: 3, source: 'example' },
  ];
}
