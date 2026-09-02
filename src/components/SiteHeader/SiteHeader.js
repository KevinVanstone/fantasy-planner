"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import leagueSettings from "@/data/league.json";
import styles from "./SiteHeader.module.scss";

const MENU_ITEMS = [
  {
    href: "/",
    label: "Overview"
  },
  {
    href: "/results",
    label: "Results"
  },
  {
    href: "/draft-prep",
    label: "Draft Prep"
  },
  {
    href: "/settings",
    label: "League Settings"
  }
];

export default function SiteHeader({ seasons = [] }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const seasonOverride = searchParams?.get("season");

  const allSeasons = seasons.map(String);
  const currentSeason = seasonOverride || allSeasons[allSeasons.length - 1] || "";

  return (
    <header className={styles.header}>
      <div className={styles["header__inner"]}>
        <Link className={styles["header__brand"]} href="/">
          <span className={styles["header__brand-mark"]}>SIS</span>
          <span className={styles["header__brand-copy"]}>
            <span className={styles["header__league-name"]}>
              {leagueSettings.league.name}
            </span>
            <span className={styles["header__season"]}>
              {seasonOverride || leagueSettings.league.season} season
            </span>
          </span>
        </Link>

        <nav className={styles["header__nav"]} aria-label="Primary navigation">
          {MENU_ITEMS.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === item.href
                : pathname.startsWith(item.href);

            const href = seasonOverride
              ? `${item.href}?season=${encodeURIComponent(seasonOverride)}`
              : item.href;

            return (
              <Link
                className={`${styles["header__nav-link"]} ${
                  isActive ? styles["header__nav-link--active"] : ""
                }`}
                href={href}
                key={item.href}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className={styles["header__season-picker"]}>
          <label className={styles["header__season-picker-label"]} htmlFor="season-selector">
            Season
          </label>
          <form action={pathname} method="get">
            <select
              id="season-selector"
              name="season"
              className={styles["header__season-picker-select"]}
              defaultValue={currentSeason}
              onChange={(event) => event.currentTarget.form?.requestSubmit()}
            >
              {allSeasons.length === 0 ? (
                <option value="">Loading…</option>
              ) : (
                allSeasons.map((season) => (
                  <option key={season} value={season}>
                    {season}
                  </option>
                ))
              )}
            </select>
          </form>
        </div>
      </div>
    </header>
  );
}
