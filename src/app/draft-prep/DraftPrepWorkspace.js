"use client";

import { useEffect, useMemo, useState } from 'react';
import DraftableTable from '@/app/draft-prep/DraftableTable';
import styles from '@/app/results/results.module.scss';

const PRIORITY_COUNT = 6;

function playerKey(player) {
  return player.id || player.name;
}

export default function DraftPrepWorkspace({
  players,
  draftPicks,
  keptPlayerCount,
  usesSuperflexRankings,
  leagueKey,
}) {
  const slotCount = draftPicks.length * PRIORITY_COUNT;
  const [slots, setSlots] = useState(() => Array(slotCount).fill(null));
  const [draggedSlot, setDraggedSlot] = useState(null);
  const [draftedPlayerKeys, setDraftedPlayerKeys] = useState(() => new Set());
  const [hasLoadedSavedQueue, setHasLoadedSavedQueue] = useState(false);
  const storageKey = `fantasy-planner:draft-queue:${leagueKey}`;
  const draftedStorageKey = `fantasy-planner:drafted-players:${leagueKey}`;

  useEffect(() => {
    const playersByKey = new Map(players.map((player) => [playerKey(player), player]));
    try {
      const savedPlayerKeys = JSON.parse(localStorage.getItem(storageKey) || '[]');
      setSlots(Array.from({ length: slotCount }, (_, index) => {
        const savedPlayerKey = savedPlayerKeys[index];
        return savedPlayerKey ? playersByKey.get(savedPlayerKey) || null : null;
      }));
    } catch {
      setSlots(Array(slotCount).fill(null));
    }
    try {
      const savedDraftedPlayerKeys = JSON.parse(localStorage.getItem(draftedStorageKey) || '[]');
      setDraftedPlayerKeys(new Set(savedDraftedPlayerKeys.filter((key) => playersByKey.has(key))));
    } catch {
      setDraftedPlayerKeys(new Set());
    }
    setHasLoadedSavedQueue(true);
  }, [draftedStorageKey, players, slotCount, storageKey]);

  useEffect(() => {
    if (!hasLoadedSavedQueue) return;
    localStorage.setItem(
      storageKey,
      JSON.stringify(slots.map((player) => player ? playerKey(player) : null)),
    );
  }, [hasLoadedSavedQueue, slots, storageKey]);

  useEffect(() => {
    if (!hasLoadedSavedQueue) return;
    localStorage.setItem(draftedStorageKey, JSON.stringify([...draftedPlayerKeys]));
  }, [draftedPlayerKeys, draftedStorageKey, hasLoadedSavedQueue]);

  const queuedPlayerKeys = useMemo(
    () => new Set(slots.filter(Boolean).map(playerKey)),
    [slots],
  );

  const queuePlayer = (player) => {
    setSlots((current) => {
      if (current.some((queuedPlayer) => queuedPlayer && playerKey(queuedPlayer) === playerKey(player))) {
        return current;
      }
      const emptySlot = current.findIndex((queuedPlayer) => !queuedPlayer);
      if (emptySlot === -1) return current;
      const next = [...current];
      next[emptySlot] = player;
      return next;
    });
  };

  const movePlayer = (targetSlot) => {
    if (draggedSlot === null || draggedSlot === targetSlot) return;
    setSlots((current) => {
      const next = [...current];
      [next[draggedSlot], next[targetSlot]] = [next[targetSlot], next[draggedSlot]];
      return next;
    });
    setDraggedSlot(null);
  };

  const removePlayer = (slotIndex) => {
    setSlots((current) => current.map((player, index) => (index === slotIndex ? null : player)));
  };

  const toggleDrafted = (player) => {
    const key = playerKey(player);
    setDraftedPlayerKeys((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <>
      <section className={`${styles['results__panel']} ${styles['results__draft-picks-panel']}`}>
        <div className={styles['results__panel-heading']}>
          <div>
            <p className={styles['results__eyebrow']}>Draft Picks</p>
            <h2 className={styles['results__section-title']}>Draft pick planner</h2>
          </div>
          <div className={styles['results__draft-picks-actions']}>
            <p className={styles['results__panel-note']}>Drag players between picks and priority rows</p>
            <button
              type="button"
              className={styles['results__queue-button']}
              onClick={() => setSlots(Array(slotCount).fill(null))}
              disabled={!slots.some(Boolean)}
            >
              Clear Queue
            </button>
          </div>
        </div>

        <div className={styles['results__draft-picks-scroll']}>
          <table className={`${styles['results__sortable-table']} ${styles['results__draft-picks-table']}`}>
            <thead>
              <tr>
                {draftPicks.map((draftPick) => (
                  <th key={`${draftPick.round}-${draftPick.overallPick}`}>
                    Pick #{draftPick.overallPick + keptPlayerCount}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: PRIORITY_COUNT }, (_, priorityIndex) => (
                <tr key={priorityIndex}>
                  {draftPicks.map((draftPick, pickIndex) => {
                    const slotIndex = (pickIndex * PRIORITY_COUNT) + priorityIndex;
                    const player = slots[slotIndex];
                    return (
                      <td
                        key={`${draftPick.round}-${draftPick.overallPick}-${priorityIndex}`}
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={() => movePlayer(slotIndex)}
                      >
                        {player ? (
                          <div
                            className={`${styles['results__queued-player']} ${draftedPlayerKeys.has(playerKey(player)) ? styles['results__queued-player--drafted'] : ''}`}
                            draggable
                            onDragStart={() => setDraggedSlot(slotIndex)}
                            onDragEnd={() => setDraggedSlot(null)}
                          >
                            <span><small>{priorityIndex + 1}</small>{player.name}</span>
                            <button type="button" onClick={() => removePlayer(slotIndex)} aria-label={`Remove ${player.name} from queue`}>×</button>
                          </div>
                        ) : (
                          <span className={styles['results__empty-slot']}>{priorityIndex + 1}</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={styles['results__panel']}>
        <div className={styles['results__panel-heading']}>
          <div>
            <p className={styles['results__eyebrow']}>Free Agents</p>
            <h2 className={styles['results__section-title']}>Free Agents — sorted by 2026 ADP</h2>
          </div>
          <p className={styles['results__panel-note']}>Sortable by player, rankings, ADP, total FPts, and FP / G</p>
        </div>

        <DraftableTable
          players={players}
          draftPicks={draftPicks}
          keptPlayerCount={keptPlayerCount}
          usesSuperflexRankings={usesSuperflexRankings}
          queuedPlayerKeys={queuedPlayerKeys}
          draftedPlayerKeys={draftedPlayerKeys}
          onQueue={queuePlayer}
          onToggleDrafted={toggleDrafted}
        />
      </section>
    </>
  );
}
