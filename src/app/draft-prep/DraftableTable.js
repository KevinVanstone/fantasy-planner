"use client";

import { useMemo, useState } from 'react';
import styles from '@/app/results/results.module.scss';

const columns = [
  { key: 'pick', label: 'Overall Pick', sortValue: (p) => p.overallPick || Infinity },
  { key: 'name', label: 'Player', sortValue: (p) => p.name || '' },
  { key: 'status', label: 'Status', sortValue: (p) => p.status || '' },
  { key: 'rank', label: 'Rank', sortValue: (p) => p.rank ?? Infinity },
  { key: 'adp', label: 'ADP', sortValue: (p) => p.adp || Infinity },
  { key: 'versusAdp', label: 'Versus ADP', sortValue: (p) => p.versusAdp ?? Infinity },
  { key: 'fantasyPoints', label: 'FPts', sortValue: (p) => p.fantasyPoints || 0 },
  { key: 'fpPerGame', label: 'FP / G', sortValue: (p) => p.fpPerGame || 0 },
  { key: 'position', label: 'Pos', sortValue: (p) => p.position || '' },
  { key: 'team', label: 'Team', sortValue: (p) => p.team || '' },
];

export default function DraftableTable({ players, draftPicks, keptPlayerCount = 0 }) {
  const [sortKey, setSortKey] = useState('adp');
  const [sortDirection, setSortDirection] = useState('asc');

  const adpOrderedPlayers = useMemo(() => {
    return [...players].sort((a, b) => (a.adp || Infinity) - (b.adp || Infinity));
  }, [players]);

  const draftPickSet = useMemo(() => {
    return new Set(draftPicks.map((p) => p.overallPick));
  }, [draftPicks]);

  const playersWithDraftPick = useMemo(() => {
    const rankMap = new Map();
    adpOrderedPlayers.forEach((player, index) => {
      rankMap.set(player.name, index + 1);
    });

    return players.map((player) => {
      const rank = rankMap.get(player.name);
      return {
        ...player,
        draftPick: draftPickSet.has(rank) ? rank : undefined,
        overallPick: draftPickSet.has(rank) ? rank + keptPlayerCount : undefined,
      };
    });
  }, [adpOrderedPlayers, draftPickSet, keptPlayerCount, players]);

  const sortedPlayers = useMemo(() => {
    const column = columns.find((col) => col.key === sortKey) || columns[0];
    return [...playersWithDraftPick].sort((a, b) => {
      const aValue = column.sortValue(a);
      const bValue = column.sortValue(b);
      if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [playersWithDraftPick, sortKey, sortDirection]);

  const toggleSort = (key) => {
    if (key === sortKey) {
      setSortDirection((current) => (current === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDirection('desc');
    }
  };

  return (
    <div style={{ marginTop: '1rem', overflowX: 'auto' }}>
      <table className={styles['results__sortable-table']}>
        <thead>
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                onClick={() => toggleSort(col.key)}
                className={sortKey === col.key ? styles['results__sort-headerActive'] : ''}
              >
                {col.label}
                <span className={styles['results__sort-arrow']}>
                  {sortKey === col.key ? (sortDirection === 'asc' ? ' ▲' : ' ▼') : ' ↕'}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sortedPlayers.map((player) => (
            <tr
              key={player.name}
              className={player.draftPick ? styles['results__pick-highlight'] : ''}
            >
              <td>
                {player.draftPick ? (
                  <span className={styles['results__pick-badge']}>#{player.overallPick}</span>
                ) : null}
              </td>
              <td>{player.name}</td>
              <td>{player.status || 'TBD'}</td>
              <td>{player.rank ?? '-'}</td>
              <td>{player.adp || '-'}</td>
              <td
                className={
                  player.versusAdp > 0
                    ? styles['results__versus-adp--positive']
                    : player.versusAdp < 0
                      ? styles['results__versus-adp--negative']
                      : undefined
                }
              >
                {player.versusAdp === undefined
                  ? '-'
                  : `${player.versusAdp > 0 ? '+' : ''}${player.versusAdp}`}
              </td>
              <td>{player.fantasyPoints?.toFixed?.(2) ?? player.fantasyPoints}</td>
              <td>{player.fpPerGame?.toFixed?.(2) ?? player.fpPerGame}</td>
              <td>{player.position || '-'}</td>
              <td>{player.team || '-'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
