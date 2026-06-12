function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function roundPoints(points) {
  return Math.round((points + Number.EPSILON) * 100) / 100;
}

export function calculateOffensePoints(stats, scoring) {
  const fumblesLost =
    toNumber(stats.sack_fumbles_lost) +
    toNumber(stats.rushing_fumbles_lost) +
    toNumber(stats.receiving_fumbles_lost);
  const twoPointConversions =
    toNumber(stats.rushing_2pt_conversions) +
    toNumber(stats.receiving_2pt_conversions);

  const points =
    (fumblesLost * scoring.fumblesLost.points) +
    (toNumber(stats.fumble_recovery_tds) *
      scoring.fumbleRecoveryTouchdowns.points) +
    (toNumber(stats.passing_interceptions) *
      scoring.passingInterceptions.points) +
    (toNumber(stats.passing_tds) * scoring.passingTouchdowns.points) +
    (toNumber(stats.passing_yards) * scoring.passingYards.points) +
    (toNumber(stats.receiving_tds) * scoring.receivingTouchdowns.points) +
    (toNumber(stats.receiving_yards) * scoring.receivingYards.points) +
    (toNumber(stats.receptions) * scoring.receptions.points) +
    (toNumber(stats.rushing_tds) * scoring.rushingTouchdowns.points) +
    (toNumber(stats.rushing_yards) * scoring.rushingYards.points) +
    (twoPointConversions * scoring.twoPointRushesAndReceptions.points) +
    (toNumber(stats.special_teams_tds) * scoring.returnTouchdowns.points);

  return roundPoints(points);
}

export function calculateDefensePoints(stats, scoring) {
  const takeaways =
    toNumber(stats.int) +
    toNumber(stats.fum_rec) +
    toNumber(stats.def_st_fum_rec);
  const touchdowns = toNumber(stats.def_td) + toNumber(stats.def_st_td);
  const blockedKicksAndPunts = toNumber(stats.blk_kick);

  const pointsAllowed =
    (toNumber(stats.pts_allow_0) * 10) +
    (toNumber(stats.pts_allow_1_6) * 7) +
    (toNumber(stats.pts_allow_7_13) * 4) +
    (toNumber(stats.pts_allow_14_20) * 1) +
    (toNumber(stats.pts_allow_21_27) * 0) +
    (toNumber(stats.pts_allow_28_34) * -1) +
    (toNumber(stats.pts_allow_35p) * -4);

  const points =
    (blockedKicksAndPunts * scoring.blockedKicks.points) +
    (toNumber(stats.sack) * scoring.sacks.points) +
    (toNumber(stats.safe) * scoring.safeties.points) +
    (takeaways * scoring.takeaways.points) +
    (touchdowns * scoring.touchdowns.points) +
    pointsAllowed;

  return roundPoints(points);
}
