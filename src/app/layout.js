import "./globals.scss";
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

  return (
    <html lang="en">
      <body>
        <SiteHeader seasons={seasons} />
        {children}
      </body>
    </html>
  );
}
