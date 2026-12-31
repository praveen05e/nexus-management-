import { google, type sheets_v4 } from "googleapis";
import {
  createOAuth2Client,
  getAuthorizedGoogleClientForLeader,
  GoogleConnectionError,
} from "@/lib/google/oauth";
import {
  SHEET_TAB_NAME,
  SPREADSHEET_HEADERS,
  type SheetTeamRecord,
} from "@/lib/google/constants";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export { SHEET_TAB_NAME, SPREADSHEET_HEADERS, type SheetTeamRecord };

type OAuth2Client = ReturnType<typeof createOAuth2Client>;

export interface NexusSheetRowInput {
  name: string;
  nexusUsername: string;
  nexusPassword: string;
  email: string;
  emailPassword: string;
  entryDate: string;
  coinStaking: number;
  planName: string;
  durationLabel: string;
  monthlyReward: number;
  lastReward: number;
  sponsorName: string;
  idClosingDate: string;
  stakingEndDate: string;
  planVersion: number;
  appliedPercentages: string;
}

function getSheetsApi(auth: OAuth2Client): sheets_v4.Sheets {
  return google.sheets({ version: "v4", auth });
}

/**
 * Verifies an existing spreadsheet is still accessible by the Leader's OAuth client.
 */
export async function verifySpreadsheetAccess(
  auth: OAuth2Client,
  spreadsheetId: string
): Promise<{ accessible: boolean; spreadsheetUrl?: string }> {
  try {
    const sheets = getSheetsApi(auth);
    const res = await sheets.spreadsheets.get({
      spreadsheetId,
      fields: "spreadsheetId,spreadsheetUrl,sheets.properties",
    });
    return {
      accessible: Boolean(res.data.spreadsheetId),
      spreadsheetUrl: res.data.spreadsheetUrl ?? undefined,
    };
  } catch {
    return { accessible: false };
  }
}

/**
 * Creates a formatted Google Spreadsheet inside the Leader's own Google Drive.
 */
export async function createLeaderSpreadsheet(
  auth: OAuth2Client,
  leaderName: string
): Promise<{ spreadsheetId: string; spreadsheetUrl: string }> {
  const sheets = getSheetsApi(auth);
  const title = `NEXUS MANAGEMENT - ${leaderName.trim().toUpperCase()}`;

  const created = await sheets.spreadsheets.create({
    requestBody: {
      properties: { title },
      sheets: [
        {
          properties: {
            title: SHEET_TAB_NAME,
            gridProperties: {
              frozenRowCount: 1,
              columnCount: SPREADSHEET_HEADERS.length,
            },
          },
        },
      ],
    },
    fields: "spreadsheetId,spreadsheetUrl,sheets.properties.sheetId",
  });

  const spreadsheetId = created.data.spreadsheetId;
  const spreadsheetUrl = created.data.spreadsheetUrl;
  const sheetId = created.data.sheets?.[0]?.properties?.sheetId ?? 0;

  if (!spreadsheetId || !spreadsheetUrl) {
    throw new GoogleConnectionError(
      "API_ERROR",
      "Failed to create Google Spreadsheet in your Drive."
    );
  }

  // Write header row A1:Q1
  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: `'${SHEET_TAB_NAME}'!A1:Q1`,
    valueInputOption: "RAW",
    requestBody: {
      values: [[...SPREADSHEET_HEADERS]],
    },
  });

  // Apply formatting: bold dark-navy header, column widths, number/date formats, basic filter
  const columnWidths = [
    70, 180, 160, 150, 220, 150, 120, 140, 150, 120, 150, 150, 170, 130, 130,
    110, 200,
  ];

  const requests: sheets_v4.Schema$Request[] = [
    {
      repeatCell: {
        range: {
          sheetId,
          startRowIndex: 0,
          endRowIndex: 1,
          startColumnIndex: 0,
          endColumnIndex: SPREADSHEET_HEADERS.length,
        },
        cell: {
          userEnteredFormat: {
            backgroundColor: { red: 0.058, green: 0.09, blue: 0.165 },
            horizontalAlignment: "CENTER",
            verticalAlignment: "MIDDLE",
            textFormat: {
              foregroundColor: { red: 1, green: 1, blue: 1 },
              bold: true,
              fontSize: 10,
            },
          },
        },
        fields:
          "userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment)",
      },
    },
    {
      setBasicFilter: {
        filter: {
          range: {
            sheetId,
            startRowIndex: 0,
            startColumnIndex: 0,
            endColumnIndex: SPREADSHEET_HEADERS.length,
          },
        },
      },
    },
    // Date format for G (col 6), N (col 13), O (col 14)
    ...[6, 13, 14].map(
      (colIndex): sheets_v4.Schema$Request => ({
        repeatCell: {
          range: {
            sheetId,
            startRowIndex: 1,
            startColumnIndex: colIndex,
            endColumnIndex: colIndex + 1,
          },
          cell: {
            userEnteredFormat: {
              numberFormat: { type: "DATE", pattern: "yyyy-mm-dd" },
            },
          },
          fields: "userEnteredFormat.numberFormat",
        },
      })
    ),
    // Numeric format for H (col 7), K (col 10), L (col 11)
    ...[7, 10, 11].map(
      (colIndex): sheets_v4.Schema$Request => ({
        repeatCell: {
          range: {
            sheetId,
            startRowIndex: 1,
            startColumnIndex: colIndex,
            endColumnIndex: colIndex + 1,
          },
          cell: {
            userEnteredFormat: {
              numberFormat: { type: "NUMBER", pattern: "#,##0.00" },
            },
          },
          fields: "userEnteredFormat.numberFormat",
        },
      })
    ),
    ...columnWidths.map(
      (pixelSize, idx): sheets_v4.Schema$Request => ({
        updateDimensionProperties: {
          range: {
            sheetId,
            dimension: "COLUMNS",
            startIndex: idx,
            endIndex: idx + 1,
          },
          properties: { pixelSize },
          fields: "pixelSize",
        },
      })
    ),
  ];

  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: { requests },
  });

  return { spreadsheetId, spreadsheetUrl };
}

/**
 * Appends a single Nexus user row to the Leader's assigned Google Spreadsheet.
 * Automatically computes S.No from existing rows and never overwrites data.
 */
export async function appendNexusUserToLeaderSheet(
  leaderId: string,
  row: NexusSheetRowInput
): Promise<{ sNo: number; updatedRange: string }> {
  const { client, connection } =
    await getAuthorizedGoogleClientForLeader(leaderId);

  if (!connection.spreadsheet_id) {
    throw new GoogleConnectionError(
      "SHEET_UNREACHABLE",
      "Your assigned spreadsheet could not be accessed. Please reconnect Google."
    );
  }

  const sheets = getSheetsApi(client);

  // Verify spreadsheet still exists and count existing rows for S.No
  let existingCount = 0;
  try {
    const existing = await sheets.spreadsheets.values.get({
      spreadsheetId: connection.spreadsheet_id,
      range: `'${SHEET_TAB_NAME}'!A:A`,
    });
    const rows = existing.data.values ?? [];
    // Row 1 is the header
    existingCount = Math.max(0, rows.length - 1);
  } catch {
    throw new GoogleConnectionError(
      "SHEET_UNREACHABLE",
      "Your assigned spreadsheet could not be accessed. Please reconnect Google."
    );
  }

  const sNo = existingCount + 1;
  const values = [
    [
      sNo,
      row.name,
      row.nexusUsername,
      row.nexusPassword,
      row.email,
      row.emailPassword,
      row.entryDate,
      row.coinStaking,
      row.planName,
      row.durationLabel,
      row.monthlyReward,
      row.lastReward,
      row.sponsorName,
      row.idClosingDate,
      row.stakingEndDate,
      `v${row.planVersion}`,
      row.appliedPercentages,
    ],
  ];

  const appendRes = await sheets.spreadsheets.values.append({
    spreadsheetId: connection.spreadsheet_id,
    range: `'${SHEET_TAB_NAME}'!A:Q`,
    valueInputOption: "USER_ENTERED",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values },
  });

  const supabase = getSupabaseAdmin();
  await supabase
    .from("google_connections")
    .update({
      last_verified_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("leader_id", leaderId);

  return {
    sNo,
    updatedRange: appendRes.data.updates?.updatedRange ?? "",
  };
}

/**
 * Reads a Leader's own team records (omitting sensitive passwords) for display in their dashboard.
 */
export async function readLeaderTeamRecords(
  leaderId: string
): Promise<SheetTeamRecord[]> {
  const { client, connection } =
    await getAuthorizedGoogleClientForLeader(leaderId);

  if (!connection.spreadsheet_id) {
    throw new GoogleConnectionError(
      "SHEET_UNREACHABLE",
      "Your assigned spreadsheet could not be accessed. Please reconnect Google."
    );
  }

  const sheets = getSheetsApi(client);
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: connection.spreadsheet_id,
    range: `'${SHEET_TAB_NAME}'!A2:Q`,
  });

  const rows = res.data.values ?? [];
  return rows
    .filter((r) => r.length > 0 && r[1])
    .map((r, index) => ({
      sNo: Number(r[0]) || index + 1,
      name: String(r[1] ?? ""),
      nexusUsername: String(r[2] ?? ""),
      // Note: r[3] (Nexus Password) and r[5] (Email Password) are intentionally omitted from UI readouts
      email: String(r[4] ?? ""),
      entryDate: String(r[6] ?? ""),
      coinStaking: Number(String(r[7] ?? "0").replace(/,/g, "")) || 0,
      plan: String(r[8] ?? ""),
      duration: String(r[9] ?? ""),
      monthlyReward: Number(String(r[10] ?? "0").replace(/,/g, "")) || 0,
      lastReward: Number(String(r[11] ?? "0").replace(/,/g, "")) || 0,
      sponsorName: String(r[12] ?? ""),
      idClosingDate: String(r[13] ?? ""),
      stakingEndDate: String(r[14] ?? ""),
      planVersion: String(r[15] ?? "v1"),
    }));
}

/**
 * Reads only Column I (Plan) from a connected Leader's sheet for Admin plan-wise user counts.
 */
export async function readLeaderPlanCounts(leaderId: string): Promise<{
  swp: number;
  bvs: number;
  bvsFd: number;
  total: number;
}> {
  const { client, connection } =
    await getAuthorizedGoogleClientForLeader(leaderId);

  if (!connection.spreadsheet_id) {
    throw new GoogleConnectionError(
      "SHEET_UNREACHABLE",
      "Spreadsheet ID missing."
    );
  }

  const sheets = getSheetsApi(client);
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: connection.spreadsheet_id,
    range: `'${SHEET_TAB_NAME}'!I2:I`,
  });

  const rows = res.data.values ?? [];
  let swp = 0;
  let bvs = 0;
  let bvsFd = 0;

  for (const row of rows) {
    const planLabel = String(row[0] ?? "").trim().toUpperCase();
    if (!planLabel) continue;
    if (planLabel.includes("BVS-FD") || planLabel.includes("FIXED DEPOSIT")) {
      bvsFd += 1;
    } else if (planLabel.includes("BVS")) {
      bvs += 1;
    } else if (planLabel.includes("SWP")) {
      swp += 1;
    }
  }

  return { swp, bvs, bvsFd, total: swp + bvs + bvsFd };
}
