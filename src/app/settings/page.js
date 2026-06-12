import leagueSettings from "@/data/league.json";
import styles from "./settings.module.scss";

export const metadata = {
  title: "League Settings"
};

function formatPoints(points) {
  return points > 0 ? `+${points}` : String(points);
}

function ScoringGroup({ title, settings }) {
  return (
    <section className={styles["settings__group"]}>
      <div className={styles["settings__group-header"]}>
        <p className={styles["settings__eyebrow"]}>Scoring group</p>
        <h2 className={styles["settings__group-title"]}>{title}</h2>
      </div>

      <div className={styles["settings__rules"]}>
        {Object.entries(settings)
          .filter(([, rule]) => !rule.ranges)
          .map(([key, rule]) => (
            <article className={styles["settings__rule"]} key={key}>
              <div>
                <p className={styles["settings__rule-name"]}>{rule.label}</p>
                <p className={styles["settings__rule-code"]}>
                  {rule.abbreviation}
                </p>
              </div>
              <p className={styles["settings__rule-points"]}>
                {formatPoints(rule.points)}
              </p>
            </article>
          ))}
      </div>

      {Object.entries(settings)
        .filter(([, rule]) => rule.ranges)
        .map(([key, rule]) => (
          <article className={styles["settings__range-card"]} key={key}>
            <div className={styles["settings__range-heading"]}>
              <div>
                <p className={styles["settings__rule-name"]}>{rule.label}</p>
                <p className={styles["settings__rule-code"]}>
                  {rule.abbreviation} · per scoring period
                </p>
              </div>
            </div>

            <div className={styles["settings__ranges"]}>
              {rule.ranges.map((range) => (
                <div
                  className={styles["settings__range"]}
                  key={`${range.minimum}-${range.maximum}`}
                >
                  <span>
                    {range.minimum === range.maximum
                      ? range.minimum
                      : `${range.minimum}-${range.maximum}`}{" "}
                    allowed
                  </span>
                  <strong>{formatPoints(range.points)}</strong>
                </div>
              ))}
            </div>
          </article>
        ))}
    </section>
  );
}

export default function SettingsPage() {
  return (
    <main className={styles.settings}>
      <header className={styles["settings__hero"]}>
        <p className={styles["settings__eyebrow"]}>Global league settings</p>
        <h1 className={styles["settings__title"]}>
          {leagueSettings.league.name}
        </h1>
        <p className={styles["settings__lede"]}>
          These rules are the single source of truth for every fantasy-point
          total shown in the {leagueSettings.league.season} results.
        </p>

        <div className={styles["settings__meta"]}>
          <span>{leagueSettings.league.season} season</span>
          <span>{leagueSettings.league.keeperCount} keepers</span>
          <span>Half-PPR</span>
        </div>
      </header>

      <ScoringGroup
        settings={leagueSettings.scoring.offense}
        title="Offense"
      />
      <ScoringGroup
        settings={leagueSettings.scoring.defenseSpecialTeams}
        title="Defense / Special Teams"
      />

      <section className={styles["settings__sources"]}>
        <p className={styles["settings__eyebrow"]}>Public data snapshots</p>
        <div className={styles["settings__source-grid"]}>
          {Object.values(leagueSettings.dataSources).map((source) => (
            <article className={styles["settings__source"]} key={source.name}>
              <strong>{source.name}</strong>
              <span>{source.seasonType} season data</span>
              <code>{source.file}</code>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
