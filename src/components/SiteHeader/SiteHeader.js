"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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
    href: "/settings",
    label: "League Settings"
  }
];

export default function SiteHeader() {
  const pathname = usePathname();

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
              {leagueSettings.league.season} season
            </span>
          </span>
        </Link>

        <nav className={styles["header__nav"]} aria-label="Primary navigation">
          {MENU_ITEMS.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === item.href
                : pathname.startsWith(item.href);

            return (
              <Link
                className={`${styles["header__nav-link"]} ${
                  isActive ? styles["header__nav-link--active"] : ""
                }`}
                href={item.href}
                key={item.href}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
