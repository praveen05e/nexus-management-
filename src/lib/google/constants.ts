export const SHEET_TAB_NAME = "Nexus Users";

export const SPREADSHEET_HEADERS = [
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
  "Plan Version",
  "Applied Percentages",
] as const;

export interface SheetTeamRecord {
  sNo: number;
  name: string;
  nexusUsername: string;
  email: string;
  entryDate: string;
  coinStaking: number;
  plan: string;
  duration: string;
  monthlyReward: number;
  lastReward: number;
  sponsorName: string;
  idClosingDate: string;
  stakingEndDate: string;
  planVersion: string;
}
