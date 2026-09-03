export const DRAFT_PREP_LEAGUES = {
  schoolsInSession: {
    name: "School's In Session",
    priorSeason: 2025,
    draftSeason: 2026,
    keptPlayerCount: 70,
    dataSources: {
      playerData: "src/data/School's In Session - Free Agents.csv",
      adp: 'src/data/2025-players-adp.csv',
      keepers: "src/data/School's in Session Keepers - 2026 Keepers.csv",
      adpDraftIds: 'src/data/adpDraftIds.json',
      draftPicks: 'src/data/draft-picks.json',
    },
    rosterStatusByManager: {
      Kev: 'Kev',
      Will: 'williede',
      Bull: 'Pbull',
      Tyson: 'TyCon',
      Tim: 'dubz',
      Craig: 'cstout13',
      Pat: 'RudyRudy',
      KP: 'KPEN15',
      Bill: 'Bill',
      Hartwell: 'Awsomo20',
    },
  },
  empire: {
    name: 'Empire',
    priorSeason: 2025,
    draftSeason: 2026,
    keptPlayerCount: 48,
    dataSources: {
      playerData: 'src/data/empire_available_players.csv',
      adp: 'src/data/empire_available_players.csv',
      adpDraftIds: 'src/data/adpDraftIds.json',
      draftPicks: 'src/data/empire-draft-picks.json',
    },
  },
};

export const DEFAULT_DRAFT_PREP_LEAGUE = 'schoolsInSession';
