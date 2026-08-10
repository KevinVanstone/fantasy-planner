import { getResultsData } from "@/lib/playerResults";
import styles from "./results.module.scss";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Draft Results"
};

const BAND_LABELS = {
  worst: "Bottom 10%",
  poor: "Low",
  below: "Below average",
  average: "Middle",
  above: "Above average",
  good: "High",
  best: "Top 10%"
};

function formatPoints(points) {
  if (points === null || points === undefined) {
    return "No match";
  }

  return `${points.toFixed(2)} pts`;
}

function PlayerResult({ player, compact = false }) {
  const band = player.performanceBand || "unmatched";

  return (
    <div
      className={`${styles["results__player"]} ${
        styles[`results__player--${band}`]
      } ${compact ? styles["results__player--compact"] : ""}`}
    >
      <div className={styles["results__player-main"]}>
        <strong className={styles["results__player-name"]}>
          {player.playerName}
        </strong>
        <span className={styles["results__player-points"]}>
          {formatPoints(player.fantasyPoints)}
        </span>
      </div>

      <div className={styles["results__player-meta"]}>
        <span>
          {player.position && player.team
            ? `${player.position} · ${player.team}`
            : "Unresolved player"}
        </span>
        {player.displayName !== player.playerName && player.status === "matched" ? (
          <span>{player.displayName}</span>
        ) : null}
      </div>
    </div>
  );
}

export default async function ResultsPage({ searchParams }) {
  const resolvedSearchParams = await searchParams;
  const selectedSeason = resolvedSearchParams?.season
    ? Number(resolvedSearchParams.season)
    : null;
  const results = await getResultsData(selectedSeason);
  const managersByPoints = [...results.managers].sort(
    (left, right) =>
      (right.draftedPoints + right.keeperPoints) -
      (left.draftedPoints + left.keeperPoints),
  );

  return (
    <main className={styles.results}>
      <header className={styles["results__hero"]}>
        <div>
          <p className={styles["results__eyebrow"]}>Draft complete</p>
          <h1 className={styles["results__title"]}>
            {results.league.name} results room
          </h1>
          <p className={styles["results__lede"]}>
            Every selection is scored against the league&apos;s global{" "}
            {results.league.season} rules. Colors compare players within their
            position group, from dark red at the bottom to dark green at the
            top.
          </p>
        </div>

        <div className={styles["results__status"]}>
          <span className={styles["results__status-dot"]} />
          Final
        </div>
      </header>

      <section className={styles["results__summary"]}>
        <article className={styles["results__summary-card"]}>
          <span>Selections scored</span>
          <strong>
            {results.matchedSelectionCount}/{results.totalSelectionCount}
          </strong>
        </article>
        <article className={styles["results__summary-card"]}>
          <span>Draft picks</span>
          <strong>{results.totalDraftPicks}</strong>
        </article>
        <article className={styles["results__summary-card"]}>
          <span>Traded picks</span>
          <strong>{results.tradedPickCount}</strong>
        </article>
        <article className={styles["results__summary-card"]}>
          <span>Season</span>
          <strong>{results.league.season}</strong>
        </article>
      </section>

      <section className={styles["results__panel"]}>
        <div className={styles["results__panel-heading"]}>
          <div>
            <p className={styles["results__eyebrow"]}>Scoreboard</p>
            <h2 className={styles["results__section-title"]}>
              Total selected-player output
            </h2>
          </div>
          <p className={styles["results__panel-note"]}>
            Keeper and drafted-player points combined
          </p>
        </div>

        <div className={styles["results__leaderboard"]}>
          {managersByPoints.map((manager, index) => (
            <article
              className={styles["results__leader"]}
              key={manager.name}
            >
              <span className={styles["results__leader-rank"]}>
                {String(index + 1).padStart(2, "0")}
              </span>
              <div className={styles["results__leader-copy"]}>
                <strong>{manager.name}</strong>
                <span>
                  {manager.draftedPoints.toFixed(2)} draft ·{" "}
                  {manager.keeperPoints.toFixed(2)} keeper
                </span>
              </div>
              <strong className={styles["results__leader-points"]}>
                {(manager.draftedPoints + manager.keeperPoints).toFixed(2)}
              </strong>
            </article>
          ))}
        </div>
      </section>

      <section className={styles["results__panel"]}>
        <div className={styles["results__panel-heading"]}>
          <div>
            <p className={styles["results__eyebrow"]}>Keeper room</p>
            <h2 className={styles["results__section-title"]}>
              Seven-player foundations
            </h2>
          </div>
          <p className={styles["results__panel-note"]}>
            Years kept and {results.league.season} points
          </p>
        </div>

        <div className={styles["results__keeper-grid"]}>
          {results.managers.map((manager) => (
            <article
              className={styles["results__keeper-card"]}
              key={manager.name}
            >
              <div className={styles["results__keeper-header"]}>
                <strong>{manager.name}</strong>
                <span>{manager.keeperPoints.toFixed(2)} pts</span>
              </div>
              <div className={styles["results__keeper-list"]}>
                {manager.keepers.map((keeper) => (
                  <div
                    className={styles["results__keeper-item"]}
                    key={`${manager.name}-${keeper.keeperNumber}`}
                  >
                    <PlayerResult compact player={keeper} />
                    <span className={styles["results__years-kept"]}>
                      {keeper.keeperCost || "0"} yr
                    </span>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className={styles["results__draft-room"]}>
        <div className={styles["results__draft-header"]}>
          <div>
            <p className={styles["results__eyebrow"]}>Completed draft board</p>
            <h2 className={styles["results__section-title"]}>
              Round-by-round results
            </h2>
          </div>

          <div className={styles["results__legend"]}>
            {results.performanceBands.map((band) => (
              <span
                className={`${styles["results__legend-item"]} ${
                  styles[`results__legend-item--${band}`]
                }`}
                key={band}
              >
                {BAND_LABELS[band]}
              </span>
            ))}
          </div>
        </div>

        <div className={styles["results__board-scroll"]}>
          <div className={styles["results__board"]}>
            <div
              className={`${styles["results__board-cell"]} ${styles["results__board-corner"]}`}
            >
              Round
            </div>
            {results.managers.map((manager) => (
              <div
                className={`${styles["results__board-cell"]} ${styles["results__manager-cell"]}`}
                key={manager.name}
              >
                <strong>{manager.name}</strong>
                <span>
                  {(manager.draftedPoints + manager.keeperPoints).toFixed(2)} pts
                </span>
              </div>
            ))}

            {results.rounds.map((round) => (
              <div className={styles["results__board-row"]} key={round.round}>
                <div
                  className={`${styles["results__board-cell"]} ${styles["results__round-cell"]}`}
                >
                  <span>Round</span>
                  <strong>{round.round}</strong>
                </div>

                {results.managers.map((manager) => {
                  const pick = round.picks.find(
                    (item) => item.originalPickOwner === manager.name,
                  );

                  return (
                    <div
                      className={`${styles["results__board-cell"]} ${styles["results__pick-cell"]}`}
                      key={`${round.round}-${manager.name}`}
                    >
                      {pick ? (
                        <>
                          <PlayerResult player={pick} />
                          {pick.draftingManager !== manager.name ? (
                            <span className={styles["results__trade-note"]}>
                              Pick used by {pick.draftingManager}
                            </span>
                          ) : null}
                        </>
                      ) : (
                        <span className={styles["results__empty-pick"]}>
                          No selection
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </section>

      {results.unmatchedSelections.length ? (
        <section className={styles["results__unmatched"]}>
          <div>
            <p className={styles["results__eyebrow"]}>Needs review</p>
            <h2 className={styles["results__section-title"]}>
              Unresolved player names
            </h2>
          </div>
          <div className={styles["results__unmatched-list"]}>
            {results.unmatchedSelections.map((selection) => (
              <span key={selection.resultKey}>{selection.playerName}</span>
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}
