import { getAvailableLeagueSeasons } from "@/lib/leagueData";

export async function GET() {
  const seasons = await getAvailableLeagueSeasons();

  return new Response(JSON.stringify({ seasons }), {
    status: 200,
    headers: {
      "content-type": "application/json"
    }
  });
}
