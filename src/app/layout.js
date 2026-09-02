import "./globals.scss";
import { Suspense } from "react";
import SiteHeader from "@/components/SiteHeader/SiteHeader";
import { getAvailableLeagueSeasons } from "@/lib/leagueData";

export const metadata = {
  title: {
    default: "School's In Session",
    template: "%s | School's In Session"
  },
  description: "Open-data fantasy football draft analysis."
};

export default async function RootLayout({ children }) {
  const seasons = await getAvailableLeagueSeasons();
  // Ensure 2026 is available in the season picker
  if (!seasons.includes(2026)) {
    seasons.push(2026);
  }

  return (
    <html lang="en">
      <body>
        <Suspense fallback={null}>
          <SiteHeader seasons={seasons} />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
