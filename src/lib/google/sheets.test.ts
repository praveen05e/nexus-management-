import { describe, expect, it } from "vitest";
import { SPREADSHEET_HEADERS } from "./sheets";

describe("Google Spreadsheet Structure", () => {
  it("matches exact required A-O column headers in order", () => {
    const requiredAO = [
      "S.No",
      "Name",
      "Nexus Username",
      "Nexus Password",
      "Email",
      "Email Password",
      "Entry Date",
      "Coin Staking",
      "Plan",
      "Duration",
      "Monthly Reward",
      "Last Reward",
      "Sponsor Name",
      "ID Closing Date",
      "Staking End Date",
    ];

    expect(SPREADSHEET_HEADERS.slice(0, 15)).toEqual(requiredAO);
  });

  it("does not include a separate Self-Staking Balance column", () => {
    const hasSelfStakingCol = SPREADSHEET_HEADERS.some((h) =>
      h.toLowerCase().includes("self-staking")
    );
    expect(hasSelfStakingCol).toBe(false);
  });
});
