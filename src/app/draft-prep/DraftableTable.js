"use client";

import { useMemo, useState } from 'react';
import styles from '@/app/results/results.module.scss';

const baseColumns = [
  { key: 'pick', label: 'Overall Pick', sortValue: (p) => p.overallPick || Infinity },
  { key: 'name', label: 'Player', sortValue: (p) => p.name || '' },
  { key: 'status', label: 'Status', sortValue: (p) => p.status || '' },
  { key: 'fantasyPoints', label: 'FPts', sortValue: (p) => p.fantasyPoints || 0 },
  { key: 'fpPerGame', label: 'FP / G', sortValue: (p) => p.fpPerGame || 0 },
  { key: 'position', label: 'Pos', sortValue: (p) => p.position || '' },
  { key: 'team', label: 'Team', sortValue: (p) => p.team || '' },
];

function VersusAdpCell({ value }) {
  return (
    <td
      className={
        value > 0
          ? styles['results__versus-adp--positive']
          : value < 0
            ? styles['results__versus-adp--negative']
            : undefined
      }
    >
      {value === undefined ? '-' : `${value > 0 ? '+' : ''}${value}`}
    </td>
  );
}

export default function DraftableTable({
  players,
  draftPicks,
  keptPlayerCount = 0,
  usesSuperflexRankings = false,
  queuedPlayerKeys = new Set(),
  draftedPlayerKeys = new Set(),
  onQueue,
  onToggleDrafted,
}) {
  const [sortKey, setSortKey] = useState('adp');
  const [sortDirection, setSortDirection] = useState('asc');
  const columns = useMemo(() => {
    const rankingColumns = [
      { key: 'rank', label: 'Rank', sortValue: (p) => p.rank ?? Infinity },
      { key: 'adp', label: 'ADP', sortValue: (p) => p.adp || Infinity },
      { key: 'versusAdp', label: 'Versus ADP', sortValue: (p) => p.versusAdp ?? Infinity },
      ...(usesSuperflexRankings ? [
        { key: 'superflexRank', label: 'SuperFlex Rank', sortValue: (p) => p.superflexRank ?? Infinity },
        { key: 'superflexVsAdp', label: 'VS_ADP', sortValue: (p) => p.superflexVsAdp ?? Infinity },
      ] : []),
    ];
    return [...baseColumns.slice(0, 3), ...rankingColumns, ...baseColumns.slice(3)];
  }, [usesSuperflexRankings]);

  const draftPickSet = useMemo(() => {
    return new Set(draftPicks.map((p) => p.overallPick));
  }, [draftPicks]);

  const sortedPlayers = useMemo(() => {
    const column = columns.find((col) => col.key === sortKey) || columns[0];
    return [...players].sort((a, b) => {
      const aValue = column.sortValue(a);
      const bValue = column.sortValue(b);
      if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [players, sortKey, sortDirection]);

  const displayedPlayers = useMemo(() => sortedPlayers.map((player, index) => {
    const draftPosition = index + 1;
    const isDraftPick = draftPickSet.has(draftPosition);
    return {
      ...player,
      draftPick: isDraftPick ? draftPosition : undefined,
      overallPick: isDraftPick ? draftPosition + keptPlayerCount : undefined,
    };
  }), [draftPickSet, keptPlayerCount, sortedPlayers]);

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
          {displayedPlayers.map((player) => (
            <tr
              key={player.id || player.name}
              className={player.draftPick ? styles['results__pick-highlight'] : ''}
            >
              <td>
                {player.draftPick ? (
                  <span className={styles['results__pick-badge']}>#{player.overallPick}</span>
                ) : null}
              </td>
              <td>
                <div className={styles['results__player-with-action']}>
                  <div className={styles['results__player-name-actions']}>
                    {onToggleDrafted ? (
                      <button
                        type="button"
                        className={`${styles['results__drafted-button']} ${draftedPlayerKeys.has(player.id || player.name) ? styles['results__drafted-button--active'] : ''}`}
                        onClick={() => onToggleDrafted(player)}
                        aria-label={`Mark ${player.name} as ${draftedPlayerKeys.has(player.id || player.name) ? 'available' : 'drafted'}`}
                        aria-pressed={draftedPlayerKeys.has(player.id || player.name)}
                      >
                        ×
                      </button>
                    ) : null}
                    <span className={draftedPlayerKeys.has(player.id || player.name) ? styles['results__player-name--drafted'] : undefined}>
                      {player.name}
                    </span>
                  </div>
                  {onQueue ? (
                    <button
                      type="button"
                      className={styles['results__queue-button']}
                      onClick={() => onQueue(player)}
                      disabled={queuedPlayerKeys.has(player.id || player.name) || draftedPlayerKeys.has(player.id || player.name)}
                    >
                      {draftedPlayerKeys.has(player.id || player.name)
                        ? 'Drafted'
                        : queuedPlayerKeys.has(player.id || player.name) ? 'Queued' : '+ Queue'}
                    </button>
                  ) : null}
                </div>
              </td>
              <td>{player.status || 'TBD'}</td>
              <td>{player.rank ?? '-'}</td>
              <td>{player.adp || '-'}</td>
              <VersusAdpCell value={player.versusAdp} />
              {usesSuperflexRankings ? (
                <>
                  <td>{player.superflexRank ?? '-'}</td>
                  <VersusAdpCell value={player.superflexVsAdp} />
                </>
              ) : null}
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
