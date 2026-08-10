import fs from "fs";
import path from "path";
import ExcelJS from "exceljs";

const PLAYER_CSV_PATH = path.join(process.cwd(), "public", "players.csv");
const PLAYER_XLSX_PATH = path.join(process.cwd(), "public", "players.xlsx");

const SEASON_SHEET_REGEX = /^(?:Copy of\s*)?(\d{4})\s+Keeper(?:s)?$/i;

function parseCsvRows(content) {
  return content
    .split(/\r?\n/)
    .map((row) => row.split(",").map((cell) => cell.trim()));
}

function isBlankRow(row) {
  return row.every((cell) => cell === "");
}

function isRoundRow(row) {
  return /^\d+$/.test(row[0] || "");
}

function formatManager(managerName, columnIndex, color = null) {
  return {
    name: managerName,
    slot: Math.floor((columnIndex + 1) / 2),
    playerColumnIndex: columnIndex,
    metaColumnIndex: columnIndex + 1,
    color,
  };
}

function normalizeCellValue(value) {
  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "string") {
    return value.trim();
  }

  if (typeof value === "number") {
    return String(value);
  }

  if (value.richText) {
    return value.richText.map((part) => part.text || "").join("").trim();
  }

  if (value.text) {
    return String(value.text).trim();
  }

  if (value.result !== undefined && value.result !== null) {
    return String(value.result).trim();
  }

  return String(value).trim();
}

function normalizeRoundValue(value) {
  let text = normalizeCellValue(value);

  if (/^round\s+/i.test(text)) {
    text = text.replace(/^round\s+/i, "");
  }

  return /^\d+(\.0+)?$/.test(text) ? Number(text) : null;
}

function getCellColor(cell) {
  return cell.fill?.fgColor?.argb || null;
}

function hexToRgb(argb) {
  if (!argb || argb.length < 8) {
    return null;
  }

  const hex = argb.slice(-6);

  return [
    Number.parseInt(hex.slice(0, 2), 16),
    Number.parseInt(hex.slice(2, 4), 16),
    Number.parseInt(hex.slice(4, 6), 16),
  ];
}

function getColorDistance(left, right) {
  const leftRgb = hexToRgb(left);
  const rightRgb = hexToRgb(right);

  if (!leftRgb || !rightRgb) {
    return Number.POSITIVE_INFINITY;
  }

  return Math.sqrt(
    ((leftRgb[0] - rightRgb[0]) ** 2) +
      ((leftRgb[1] - rightRgb[1]) ** 2) +
      ((leftRgb[2] - rightRgb[2]) ** 2),
  );
}

function resolveManagerByColor(color, colorToManager) {
  if (!color) {
    return null;
  }

  if (colorToManager.has(color)) {
    return colorToManager.get(color);
  }

  let bestMatch = null;
  let bestDistance = Number.POSITIVE_INFINITY;

  colorToManager.forEach((managerName, managerColor) => {
    const distance = getColorDistance(color, managerColor);

    if (distance < bestDistance) {
      bestDistance = distance;
      bestMatch = managerName;
    }
  });

  return bestDistance <= 70 ? bestMatch : null;
}

function buildLeagueData({
  fileName,
  season,
  managerColumns,
  keepersByManager,
  rounds,
}) {
  const picks = rounds.flatMap((round) => round.picks);

  const picksOwnedByManager = new Map(
    managerColumns.map((manager) => [manager.name, []]),
  );
  const picksMadeByManager = new Map(
    managerColumns.map((manager) => [manager.name, []]),
  );

  picks.forEach((pick) => {
    if (!picksOwnedByManager.has(pick.originalPickOwner)) {
      picksOwnedByManager.set(pick.originalPickOwner, []);
    }

    if (!picksMadeByManager.has(pick.draftingManager)) {
      picksMadeByManager.set(pick.draftingManager, []);
    }

    picksOwnedByManager.get(pick.originalPickOwner).push(pick);
    picksMadeByManager.get(pick.draftingManager).push(pick);
  });

  const managers = managerColumns.map((manager) => {
    const ownedPicks = picksOwnedByManager.get(manager.name) || [];
    const madePicks = picksMadeByManager.get(manager.name) || [];

    return {
      name: manager.name,
      slot: manager.slot,
      color: manager.color || null,
      keepers: keepersByManager.get(manager.name) || [],
      ownedPicks,
      madePicks,
      acquiredPickCount: madePicks.filter(
        (pick) => pick.originalPickOwner !== manager.name,
      ).length,
      ownedPickCount: ownedPicks.length,
      sentAwayPickCount: ownedPicks.filter(
        (pick) => pick.draftingManager !== manager.name,
      ).length,
    };
  });

  return {
    sourceFileName: fileName,
    season,
    managerCount: managers.length,
    keepersPerManager: Math.max(...managers.map((manager) => manager.keepers.length)),
    totalKeepers: managers.reduce(
      (total, manager) => total + manager.keepers.length,
      0,
    ),
    roundCount: rounds.length,
    totalDraftPicks: picks.length,
    tradedPickCount: picks.filter((pick) => pick.isTradedPick).length,
    managers,
    rounds,
    picks,
  };
}

function getLeagueDataFromCsv() {
  const content = fs.readFileSync(PLAYER_CSV_PATH, "utf8").trimEnd();
  const rows = parseCsvRows(content);
  const managerColumns = rows[0]
    .map((cell, index) => ({ cell, index }))
    .filter(({ cell, index }) => index > 0 && cell !== "")
    .map(({ cell, index }) => formatManager(cell, index));

  const firstBlankRowIndex = rows.findIndex(
    (row, index) => index > 0 && isBlankRow(row),
  );
  const keeperRows = rows.slice(1, firstBlankRowIndex);
  const draftRows = rows.slice(firstBlankRowIndex + 1).filter((row) => isRoundRow(row));

  const keepersByManager = new Map();

  managerColumns.forEach((manager) => {
    const keepers = keeperRows
      .map((row, keeperIndex) => {
        const playerName = row[manager.playerColumnIndex] || "";
        const keeperCost = row[manager.metaColumnIndex] || "";

        if (!playerName) {
          return null;
        }

        return {
          keeperNumber: keeperIndex + 1,
          playerName,
          keeperCost: keeperCost || null,
        };
      })
      .filter(Boolean);

    keepersByManager.set(manager.name, keepers);
  });

  const rounds = draftRows.map((row) => ({
    round: Number(row[0]),
    picks: [],
  }));

  let overallPick = 0;

  draftRows.forEach((row, roundIndex) => {
    const round = Number(row[0]);

    managerColumns.forEach((manager) => {
      const playerName = row[manager.playerColumnIndex] || "";

      if (!playerName) {
        return;
      }

      overallPick += 1;

      const pick = {
        round,
        overallPick,
        playerName,
        draftingManager: manager.name,
        originalPickOwner: manager.name,
        ownerColor: null,
        isTradedPick: false,
      };

      rounds[roundIndex].picks.push(pick);
    });
  });

  return buildLeagueData({
    fileName: "players.csv",
    managerColumns,
    keepersByManager,
    rounds,
  });
}

function availableSeasonsFromWorkbook(workbook) {
  return Array.from(
    new Set(
      workbook.worksheets
        .map((worksheet) => {
          const match = worksheet.name.match(SEASON_SHEET_REGEX);
          return match ? Number(match[1]) : null;
        })
        .filter(Boolean),
    ),
  ).sort((left, right) => left - right);
}

function sheetNameForSeason(workbook, season) {
  const normalizedSeason = Number(season);

  const direct = workbook.getWorksheet(`${normalizedSeason} Keepers`);
  if (direct) {
    return direct.name;
  }

  return workbook.worksheets
    .find((worksheet) => {
      const match = worksheet.name.match(SEASON_SHEET_REGEX);
      return match && Number(match[1]) === normalizedSeason;
    })
    ?.name;
}

export async function getAvailableLeagueSeasons() {
  if (!fs.existsSync(PLAYER_XLSX_PATH)) {
    return [];
  }

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(PLAYER_XLSX_PATH);

  return availableSeasonsFromWorkbook(workbook);
}

async function getLeagueDataFromWorkbook(season = null) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(PLAYER_XLSX_PATH);

  const sheetName = sheetNameForSeason(workbook, season) || workbook.worksheets[0].name;
  const worksheet = workbook.getWorksheet(sheetName);
  const headerRow = worksheet.getRow(1);
  const managerColumns = [];

  for (let columnIndex = 2; columnIndex <= worksheet.columnCount; columnIndex += 2) {
    const managerName = normalizeCellValue(headerRow.getCell(columnIndex).value);

    if (!managerName) {
      continue;
    }

    const color = getCellColor(worksheet.getCell(2, columnIndex));
    managerColumns.push(formatManager(managerName, columnIndex, color));
  }

  const colorToManager = new Map(
    managerColumns
      .filter((manager) => manager.color)
      .map((manager) => [manager.color, manager.name]),
  );

  let firstRoundRowNumber = null;

  for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber += 1) {
    const round = normalizeRoundValue(worksheet.getCell(rowNumber, 1).value);

    if (round !== null) {
      firstRoundRowNumber = rowNumber;
      break;
    }
  }

  const keeperRowNumbers = [];

  for (let rowNumber = 2; rowNumber < firstRoundRowNumber; rowNumber += 1) {
    const hasKeeperValue = managerColumns.some((manager) =>
      normalizeCellValue(
        worksheet.getCell(rowNumber, manager.playerColumnIndex).value,
      ) !== "",
    );

    if (hasKeeperValue) {
      keeperRowNumbers.push(rowNumber);
    }
  }

  const keepersByManager = new Map();

  managerColumns.forEach((manager) => {
    const keepers = keeperRowNumbers
      .map((rowNumber, keeperIndex) => {
        const playerName = normalizeCellValue(
          worksheet.getCell(rowNumber, manager.playerColumnIndex).value,
        );
        const keeperCost = normalizeCellValue(
          worksheet.getCell(rowNumber, manager.metaColumnIndex).value,
        );

        if (!playerName) {
          return null;
        }

        return {
          keeperNumber: keeperIndex + 1,
          playerName,
          keeperCost: keeperCost || null,
        };
      })
      .filter(Boolean);

    keepersByManager.set(manager.name, keepers);
  });

  const roundRows = [];

  for (let rowNumber = firstRoundRowNumber; rowNumber <= worksheet.rowCount; rowNumber += 1) {
    const round = normalizeRoundValue(worksheet.getCell(rowNumber, 1).value);

    if (round === null) {
      continue;
    }

    roundRows.push({
      rowNumber,
      round,
    });
  }

  let overallPick = 0;

  const rounds = roundRows.map(({ rowNumber, round }) => {
    const roundPicks = [];

    managerColumns.forEach((manager) => {
      const playerCell = worksheet.getCell(rowNumber, manager.playerColumnIndex);
      const playerName = normalizeCellValue(playerCell.value);

      if (!playerName) {
        return;
      }

      overallPick += 1;

      const ownerColor = getCellColor(playerCell);
      const draftingManager =
        resolveManagerByColor(ownerColor, colorToManager) || manager.name;

      const pick = {
        round,
        overallPick,
        playerName,
        draftingManager,
        originalPickOwner: manager.name,
        ownerColor,
        isTradedPick: draftingManager !== manager.name,
      };

      roundPicks.push(pick);
    });

    return {
      round,
      picks: roundPicks,
    };
  });

  return buildLeagueData({
    fileName: path.basename(PLAYER_XLSX_PATH),
    season: sheetName ? Number(sheetName.match(SEASON_SHEET_REGEX)?.[1]) : null,
    managerColumns,
    keepersByManager,
    rounds,
  });
}

export async function getLeagueData(season = null) {
  if (fs.existsSync(PLAYER_XLSX_PATH)) {
    return getLeagueDataFromWorkbook(season);
  }

  return getLeagueDataFromCsv();
}
