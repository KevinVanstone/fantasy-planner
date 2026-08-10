import { getAvailableLeagueSeasons, getLeagueData } from "@/lib/leagueData";
import styles from "./page.module.scss";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }) {
  const resolvedSearchParams = await searchParams;
  const seasons = await getAvailableLeagueSeasons();
  const selectedSeason = resolvedSearchParams?.season
    ? Number(resolvedSearchParams.season)
    : null;
  const season = seasons.includes(selectedSeason)
    ? selectedSeason
    : seasons[seasons.length - 1];
  const leagueData = await getLeagueData(season);

  return (
    <main className={styles.planner}>
      <section className={styles["planner__hero"]}>
        <p className={styles["planner__eyebrow"]}>Fantasy Planner</p>

        <div className={styles["planner__status-grid"]}>
          <article className={styles["planner__status-card"]}>
            <p className={styles["planner__status-label"]}>Source file</p>
            <p className={styles["planner__status-value"]}>
              {leagueData.sourceFileName}
            </p>
          </article>
          <article className={styles["planner__status-card"]}>
            <p className={styles["planner__status-label"]}>Managers</p>
            <p className={styles["planner__status-value"]}>
              {leagueData.managerCount} teams loaded
            </p>
          </article>
          <article className={styles["planner__status-card"]}>
            <p className={styles["planner__status-label"]}>Trade tracking</p>
            <p className={styles["planner__status-value"]}>
              {leagueData.tradedPickCount} traded picks found
            </p>
          </article>
          <article className={styles["planner__status-card"]}>
            <p className={styles["planner__status-label"]}>Season</p>
            <p className={styles["planner__status-value"]}>
              {leagueData.season || "Unknown"}
            </p>
          </article>
        </div>
      </section>

      <section className={styles["planner__section"]}>
        <div className={styles["planner__section-heading"]}>
          <p className={styles["planner__section-kicker"]}>League summary</p>
          <h2 className={styles["planner__section-title"]}>
            Current import totals.
          </h2>
        </div>

        <div className={styles["planner__metrics"]}>
          <article className={styles["planner__metric-card"]}>
            <p className={styles["planner__metric-label"]}>Keepers per team</p>
            <p className={styles["planner__metric-value"]}>
              {leagueData.keepersPerManager}
            </p>
          </article>
          <article className={styles["planner__metric-card"]}>
            <p className={styles["planner__metric-label"]}>Draft rounds</p>
            <p className={styles["planner__metric-value"]}>
              {leagueData.roundCount}
            </p>
          </article>
          <article className={styles["planner__metric-card"]}>
            <p className={styles["planner__metric-label"]}>Loaded picks</p>
            <p className={styles["planner__metric-value"]}>
              {leagueData.totalDraftPicks}
            </p>
          </article>
          <article className={styles["planner__metric-card"]}>
            <p className={styles["planner__metric-label"]}>Traded picks</p>
            <p className={styles["planner__metric-value"]}>
              {leagueData.tradedPickCount}
            </p>
          </article>
        </div>
      </section>

      <section className={styles["planner__section"]}>
        <div className={styles["planner__section-heading"]}>
          <p className={styles["planner__section-kicker"]}>Managers</p>
          <h2 className={styles["planner__section-title"]}>
            Draft columns, acquired picks, and sent-away slots.
          </h2>
        </div>

        <div className={styles["planner__manager-grid"]}>
          {leagueData.managers.map((manager) => (
            <article
              className={styles["planner__manager-card"]}
              key={manager.name}
            >
              <div className={styles["planner__manager-header"]}>
                <div>
                  <p className={styles["planner__manager-slot"]}>
                    Slot {manager.slot}
                  </p>
                  <h3 className={styles["planner__manager-name"]}>
                    {manager.name}
                  </h3>
                </div>
                <div className={styles["planner__manager-meta-group"]}>
                  <p className={styles["planner__manager-meta"]}>
                    {manager.ownedPicks.length} slots
                  </p>
                  <p className={styles["planner__manager-meta"]}>
                    {manager.madePicks.length} made
                  </p>
                  <p className={styles["planner__manager-meta"]}>
                    {manager.acquiredPickCount} acquired
                  </p>
                </div>
              </div>

              <div className={styles["planner__manager-block"]}>
                <p className={styles["planner__manager-label"]}>Keepers</p>
                <ul className={styles["planner__player-list"]}>
                  {manager.keepers.map((keeper) => (
                    <li
                      className={styles["planner__player-list-item"]}
                      key={`${manager.name}-${keeper.playerName}`}
                    >
                      <span className={styles["planner__player-name"]}>
                        {keeper.playerName}
                      </span>
                      <span className={styles["planner__player-tag"]}>
                        Years Kept {keeper.keeperCost || "-"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className={styles["planner__manager-block"]}>
                <p className={styles["planner__manager-label"]}>
                  Pick slots owned by {manager.name}
                </p>
                <ul className={styles["planner__pick-list"]}>
                  {manager.ownedPicks.map((pick) => (
                    <li
                      className={styles["planner__pick-list-item"]}
                      key={`${manager.name}-owned-${pick.overallPick}`}
                    >
                      <div className={styles["planner__pick-copy"]}>
                        <span className={styles["planner__player-name"]}>
                          {pick.playerName}
                        </span>
                        <span className={styles["planner__pick-note"]}>
                          Round {pick.round} • picked by {pick.draftingManager}
                        </span>
                      </div>
                      <span
                        className={
                          pick.draftingManager !== manager.name
                            ? styles["planner__trade-tag"]
                            : styles["planner__pick-round"]
                        }
                      >
                        {pick.draftingManager !== manager.name
                          ? `To ${pick.draftingManager}`
                          : "Used here"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className={styles["planner__manager-block"]}>
                <p className={styles["planner__manager-label"]}>
                  Picks made by {manager.name}
                </p>
                <ul className={styles["planner__pick-list"]}>
                  {manager.madePicks.map((pick) => (
                    <li
                      className={styles["planner__pick-list-item"]}
                      key={`${manager.name}-made-${pick.overallPick}`}
                    >
                      <div className={styles["planner__pick-copy"]}>
                        <span className={styles["planner__player-name"]}>
                          {pick.playerName}
                        </span>
                        <span className={styles["planner__pick-note"]}>
                          Round {pick.round} • overall {pick.overallPick}
                        </span>
                      </div>
                      <span
                        className={
                          pick.originalPickOwner !== manager.name
                            ? styles["planner__trade-tag"]
                            : styles["planner__pick-round"]
                        }
                      >
                        {pick.originalPickOwner !== manager.name
                          ? `From ${pick.originalPickOwner}`
                          : "Own slot"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className={styles["planner__section"]}>
        <div className={styles["planner__section-heading"]}>
          <p className={styles["planner__section-kicker"]}>Round board</p>
          <h2 className={styles["planner__section-title"]}>
            Round-by-round picks with original owner attribution.
          </h2>
        </div>

        <div className={styles["planner__round-grid"]}>
          {leagueData.rounds.map((round) => (
            <article className={styles["planner__round-card"]} key={round.round}>
              <div className={styles["planner__round-header"]}>
                <h3 className={styles["planner__round-title"]}>
                  Round {round.round}
                </h3>
                <p className={styles["planner__round-meta"]}>
                  {round.picks.length} picks
                </p>
              </div>

              <ul className={styles["planner__round-list"]}>
                {round.picks.map((pick) => (
                  <li
                    className={styles["planner__round-list-item"]}
                    key={`${round.round}-${pick.overallPick}`}
                  >
                    <span className={styles["planner__round-manager"]}>
                      {pick.originalPickOwner}
                    </span>
                    <span className={styles["planner__round-player"]}>
                      {pick.playerName}
                    </span>
                    <span className={styles["planner__round-drafter"]}>
                      used by {pick.draftingManager}
                    </span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
