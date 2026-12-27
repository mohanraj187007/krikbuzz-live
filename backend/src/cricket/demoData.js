export const DEMO_MATCH_ID = "demo";

export const DEMO_TEAMS = [
  {
    id: "team_mum",
    name: "Mumbai Mavericks",
    shortName: "MUM",
    accentColor: "#E9622F",
  },
  {
    id: "team_che",
    name: "Chennai Chargers",
    shortName: "CHE",
    accentColor: "#FFC995",
  },
];

export const DEMO_PLAYERS = [
  // Mumbai Mavericks (11 players, 5 bowlers)
  { id: "mum_p1", teamId: "team_mum", name: "R. Sharma", role: "batter", battingOrder: 1, canBowl: false },
  { id: "mum_p2", teamId: "team_mum", name: "I. Kishan", role: "keeper", battingOrder: 2, canBowl: false },
  { id: "mum_p3", teamId: "team_mum", name: "S. Yadav", role: "batter", battingOrder: 3, canBowl: false },
  { id: "mum_p4", teamId: "team_mum", name: "T. Varma", role: "batter", battingOrder: 4, canBowl: false },
  { id: "mum_p5", teamId: "team_mum", name: "H. Pandya", role: "allrounder", battingOrder: 5, canBowl: true },
  { id: "mum_p6", teamId: "team_mum", name: "T. David", role: "batter", battingOrder: 6, canBowl: false },
  { id: "mum_p7", teamId: "team_mum", name: "N. Dhir", role: "allrounder", battingOrder: 7, canBowl: false },
  { id: "mum_p8", teamId: "team_mum", name: "G. Coetzee", role: "bowler", battingOrder: 8, canBowl: true },
  { id: "mum_p9", teamId: "team_mum", name: "P. Chawla", role: "bowler", battingOrder: 9, canBowl: true },
  { id: "mum_p10", teamId: "team_mum", name: "J. Bumrah", role: "bowler", battingOrder: 10, canBowl: true },
  { id: "mum_p11", teamId: "team_mum", name: "T. Boult", role: "bowler", battingOrder: 11, canBowl: true },

  // Chennai Chargers (11 players, 5 bowlers)
  { id: "che_p1", teamId: "team_che", name: "R. Gaikwad", role: "batter", battingOrder: 1, canBowl: false },
  { id: "che_p2", teamId: "team_che", name: "D. Conway", role: "batter", battingOrder: 2, canBowl: false },
  { id: "che_p3", teamId: "team_che", name: "A. Rahane", role: "batter", battingOrder: 3, canBowl: false },
  { id: "che_p4", teamId: "team_che", name: "S. Dube", role: "allrounder", battingOrder: 4, canBowl: false },
  { id: "che_p5", teamId: "team_che", name: "R. Jadeja", role: "allrounder", battingOrder: 5, canBowl: true },
  { id: "che_p6", teamId: "team_che", name: "M. Dhoni", role: "keeper", battingOrder: 6, canBowl: false },
  { id: "che_p7", teamId: "team_che", name: "S. Curran", role: "allrounder", battingOrder: 7, canBowl: true },
  { id: "che_p8", teamId: "team_che", name: "D. Chahar", role: "bowler", battingOrder: 8, canBowl: true },
  { id: "che_p9", teamId: "team_che", name: "M. Theekshana", role: "bowler", battingOrder: 9, canBowl: true },
  { id: "che_p10", teamId: "team_che", name: "M. Pathirana", role: "bowler", battingOrder: 10, canBowl: true },
  { id: "che_p11", teamId: "team_che", name: "T. Deshpande", role: "batter", battingOrder: 11, canBowl: false },
];

export const DEMO_MATCH = {
  id: DEMO_MATCH_ID,
  title: "Demo Match: Mumbai Mavericks vs Chennai Chargers",
  format: "T20",
  oversPerInnings: 20,
  teamAId: "team_mum",
  teamBId: "team_che",
  isDemo: true,
};
