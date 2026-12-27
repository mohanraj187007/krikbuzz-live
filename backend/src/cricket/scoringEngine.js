export const BALLS_PER_OVER = 6;
export const DEFAULT_OVERS_PER_INNINGS = 20;
export const MAX_WICKETS = 10;
export const RECENT_BALLS_LIMIT = 12;

export function formatOvers(legalBalls) {
  const safeBalls = Math.max(0, Number(legalBalls) || 0);
  const completedOvers = Math.floor(safeBalls / BALLS_PER_OVER);
  const ballsInCurrentOver = safeBalls % BALLS_PER_OVER;
  return `${completedOvers}.${ballsInCurrentOver}`;
}

export function calculateRunRate(runs, legalBalls) {
  if (!legalBalls || legalBalls <= 0) {
    return "0.00";
  }
  return ((runs * BALLS_PER_OVER) / legalBalls).toFixed(2);
}

export function calculateRequiredRunRate(target, runs, legalBalls, maxBalls) {
  if (target == null) {
    return null;
  }
  const runsNeeded = Math.max(0, target - runs);
  const ballsRemaining = Math.max(0, maxBalls - legalBalls);
  if (runsNeeded === 0) {
    return "0.00";
  }
  if (ballsRemaining === 0) {
    return null;
  }
  return ((runsNeeded * BALLS_PER_OVER) / ballsRemaining).toFixed(2);
}

export function calculateStrikeRate(runs, ballsFaced) {
  if (!ballsFaced || ballsFaced <= 0) {
    return "0.00";
  }
  return ((runs * 100) / ballsFaced).toFixed(2);
}

export function calculateEconomy(runsConceded, legalBalls) {
  if (!legalBalls || legalBalls <= 0) {
    return "0.00";
  }
  return ((runsConceded * BALLS_PER_OVER) / legalBalls).toFixed(2);
}

function createEmptyBatterStats(player) {
  return {
    id: player.id,
    name: player.name,
    role: player.role,
    battingOrder: player.battingOrder,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    isOut: false,
    dismissal: null,
  };
}

function createEmptyBowlerStats(player) {
  return {
    id: player.id,
    name: player.name,
    legalBalls: 0,
    runsConceded: 0,
    wickets: 0,
    wides: 0,
    noBalls: 0,
  };
}

function createInningsState({
  inningsNumber,
  battingTeam,
  bowlingTeam,
  battingPlayers,
  bowlingPlayers,
  oversPerInnings,
  target = null,
}) {
  const orderedBatters = [...battingPlayers].sort((a, b) => a.battingOrder - b.battingOrder);
  const bowlers = bowlingPlayers.filter((p) => p.canBowl);
  if (orderedBatters.length < 2) {
    throw new Error(`Team "${battingTeam.id}" requires at least 2 players.`);
  }
  if (bowlers.length < 2) {
    throw new Error(`Team "${bowlingTeam.id}" requires at least 2 bowlers.`);
  }

  const battingStats = {};
  for (const p of orderedBatters) {
    battingStats[p.id] = createEmptyBatterStats(p);
  }

  const bowlingStats = {};
  for (const p of bowlers) {
    bowlingStats[p.id] = createEmptyBowlerStats(p);
  }

  return {
    innings: inningsNumber,
    battingTeamId: battingTeam.id,
    battingTeamName: battingTeam.name,
    battingTeamShortName: battingTeam.shortName,
    bowlingTeamId: bowlingTeam.id,
    bowlingTeamName: bowlingTeam.name,
    bowlingTeamShortName: bowlingTeam.shortName,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    maxBalls: oversPerInnings * BALLS_PER_OVER,
    extras: {
      total: 0,
      wides: 0,
      noBalls: 0,
    },
    target,
    isCompleted: false,
    strikerId: orderedBatters[0].id,
    nonStrikerId: orderedBatters[1].id,
    nextBatterIndex: 2,
    batterOrderIds: orderedBatters.map((p) => p.id),
    bowlerOrderIds: bowlers.map((p) => p.id),
    currentBowlerIndex: 0,
    bowlerId: bowlers[0].id,
    isFreeHit: false,
    battingStats,
    bowlingStats,
  };
}

export function createInitialMatchState({
  match,
  teams,
  players,
  cycleId,
  cycleNumber,
  battingFirstTeamId,
  chasingTeamId,
  lastSeq = 0,
}) {
  const teamMap = Object.fromEntries(teams.map((t) => [t.id, t]));
  const battingFirst = teamMap[battingFirstTeamId];
  const chasing = teamMap[chasingTeamId];

  const battingFirstPlayers = players.filter((p) => p.teamId === battingFirstTeamId);
  const chasingPlayers = players.filter((p) => p.teamId === chasingTeamId);

  const innings1 = createInningsState({
    inningsNumber: 1,
    battingTeam: battingFirst,
    bowlingTeam: chasing,
    battingPlayers: battingFirstPlayers,
    bowlingPlayers: chasingPlayers,
    oversPerInnings: match.oversPerInnings,
    target: null,
  });

  return {
    matchId: match.id,
    title: match.title,
    format: match.format,
    oversPerInnings: match.oversPerInnings,
    isDemo: Boolean(match.isDemo),
    cycleId: Number(cycleId),
    cycleNumber: Number(cycleNumber),
    lastSeq: Number(lastSeq),
    status: "live",
    currentInnings: 1,
    winnerTeamId: null,
    resultText: null,
    teams: {
      [battingFirst.id]: battingFirst,
      [chasing.id]: chasing,
    },
    playersById: Object.fromEntries(players.map((p) => [p.id, p])),
    battingFirstTeamId,
    chasingTeamId,
    innings: {
      1: innings1,
      2: null,
    },
    recentBalls: [],
    lastDelivery: null,
  };
}

/**
 * Generates a realistic, rule-consistent next delivery event.
 * Unsupported rare events (byes, leg-byes, wide+runs, no-ball+bat runs, retired hurt)
 * are intentionally never generated.
 */
export function chooseNextDeliveryEvent(state, rng = Math.random) {
  const innings = state.innings[state.currentInnings];
  if (!innings || innings.isCompleted || state.status === "completed") {
    throw new Error("Cannot choose delivery event for a completed innings or match.");
  }

  const r = rng();

  // Keep event probabilities lively yet realistic for T20.
  if (innings.isFreeHit) {
    if (r < 0.16) return { batterRuns: 0, extraType: "none", extraRuns: 0, isWicket: false, dismissalType: null };
    if (r < 0.42) return { batterRuns: 1, extraType: "none", extraRuns: 0, isWicket: false, dismissalType: null };
    if (r < 0.54) return { batterRuns: 2, extraType: "none", extraRuns: 0, isWicket: false, dismissalType: null };
    if (r < 0.77) return { batterRuns: 4, extraType: "none", extraRuns: 0, isWicket: false, dismissalType: null };
    if (r < 0.94) return { batterRuns: 6, extraType: "none", extraRuns: 0, isWicket: false, dismissalType: null };
    if (r < 0.97) return { batterRuns: 0, extraType: "wide", extraRuns: 1, isWicket: false, dismissalType: null };
    return { batterRuns: 0, extraType: "none", extraRuns: 0, isWicket: true, dismissalType: "run_out" };
  }

  if (r < 0.28) return { batterRuns: 0, extraType: "none", extraRuns: 0, isWicket: false, dismissalType: null };
  if (r < 0.58) return { batterRuns: 1, extraType: "none", extraRuns: 0, isWicket: false, dismissalType: null };
  if (r < 0.70) return { batterRuns: 2, extraType: "none", extraRuns: 0, isWicket: false, dismissalType: null };
  if (r < 0.72) return { batterRuns: 3, extraType: "none", extraRuns: 0, isWicket: false, dismissalType: null };
  if (r < 0.84) return { batterRuns: 4, extraType: "none", extraRuns: 0, isWicket: false, dismissalType: null };
  if (r < 0.90) return { batterRuns: 6, extraType: "none", extraRuns: 0, isWicket: false, dismissalType: null };
  if (r < 0.93) return { batterRuns: 0, extraType: "wide", extraRuns: 1, isWicket: false, dismissalType: null };
  if (r < 0.95) return { batterRuns: 0, extraType: "noball", extraRuns: 1, isWicket: false, dismissalType: null };

  const dismissalRoll = rng();
  const dismissalType =
    dismissalRoll < 0.35
      ? "bowled"
      : dismissalRoll < 0.75
        ? "caught"
        : dismissalRoll < 0.92
          ? "lbw"
          : "run_out";
  return { batterRuns: 0, extraType: "none", extraRuns: 0, isWicket: true, dismissalType };
}

function formatDismissalLabel(dismissalType, bowlerName) {
  switch (dismissalType) {
    case "bowled":
      return `b ${bowlerName}`;
    case "caught":
      return `c & b ${bowlerName}`;
    case "lbw":
      return `lbw b ${bowlerName}`;
    case "run_out":
      return "run out";
    default:
      return "out";
  }
}

function buildDeliveryChip(event) {
  if (event.extraType === "wide") return "Wd";
  if (event.extraType === "noball") return "Nb";
  if (event.isWicket) return "W";
  if (event.batterRuns === 0) return "•";
  return String(event.batterRuns);
}

function buildDeliveryDescription({ overDisplay, strikerName, bowlerName, event }) {
  if (event.extraType === "wide") {
    return `${overDisplay}: ${bowlerName} bowls a wide (+1 extra).`;
  }
  if (event.extraType === "noball") {
    return `${overDisplay}: No-ball by ${bowlerName} (+1 extra, free hit next ball).`;
  }
  if (event.isWicket) {
    const method =
      event.dismissalType === "run_out"
        ? "run out"
        : `${event.dismissalType} by ${bowlerName}`;
    return `${overDisplay}: WICKET! ${strikerName} is ${method}.`;
  }
  if (event.batterRuns === 6) {
    return `${overDisplay}: SIX! ${strikerName} launches ${bowlerName} over the rope.`;
  }
  if (event.batterRuns === 4) {
    return `${overDisplay}: FOUR! ${strikerName} drives ${bowlerName} to the boundary.`;
  }
  if (event.batterRuns === 0) {
    return `${overDisplay}: Dot ball. ${bowlerName} to ${strikerName}.`;
  }
  const unit = event.batterRuns === 1 ? "run" : "runs";
  return `${overDisplay}: ${strikerName} takes ${event.batterRuns} ${unit} off ${bowlerName}.`;
}

export function buildPublicScoreState(state) {
  const activeInnings = state.innings[state.currentInnings];
  const innings1 = state.innings[1];
  const innings2 = state.innings[2];
  const maxBalls = state.oversPerInnings * BALLS_PER_OVER;

  const formatInningsSummary = (inn) => {
    if (!inn) return null;
    return {
      innings: inn.innings,
      battingTeamId: inn.battingTeamId,
      battingTeamName: inn.battingTeamName,
      battingTeamShortName: inn.battingTeamShortName,
      bowlingTeamId: inn.bowlingTeamId,
      bowlingTeamName: inn.bowlingTeamName,
      bowlingTeamShortName: inn.bowlingTeamShortName,
      runs: inn.runs,
      wickets: inn.wickets,
      legalBalls: inn.legalBalls,
      overs: formatOvers(inn.legalBalls),
      maxOvers: state.oversPerInnings,
      runRate: calculateRunRate(inn.runs, inn.legalBalls),
      target: inn.target,
      runsNeeded: inn.target != null ? Math.max(0, inn.target - inn.runs) : null,
      ballsRemaining: inn.target != null ? Math.max(0, maxBalls - inn.legalBalls) : null,
      requiredRunRate: calculateRequiredRunRate(inn.target, inn.runs, inn.legalBalls, maxBalls),
      extras: { ...inn.extras },
      isCompleted: inn.isCompleted,
      isFreeHit: inn.isFreeHit,
    };
  };

  const currentBatters = activeInnings
    ? [activeInnings.strikerId, activeInnings.nonStrikerId]
        .filter(Boolean)
        .map((id) => {
          const stat = activeInnings.battingStats[id];
          if (!stat) return null;
          return {
            ...stat,
            onStrike: id === activeInnings.strikerId,
            strikeRate: calculateStrikeRate(stat.runs, stat.balls),
          };
        })
        .filter(Boolean)
    : [];

  const currentBowlerRaw = activeInnings ? activeInnings.bowlingStats[activeInnings.bowlerId] : null;
  const currentBowler = currentBowlerRaw
    ? {
        ...currentBowlerRaw,
        overs: formatOvers(currentBowlerRaw.legalBalls),
        economy: calculateEconomy(currentBowlerRaw.runsConceded, currentBowlerRaw.legalBalls),
      }
    : null;

  const battingScorecard = activeInnings
    ? activeInnings.batterOrderIds
        .map((id) => {
          const stat = activeInnings.battingStats[id];
          if (!stat) return null;
          const isAtCrease =
            id === activeInnings.strikerId || id === activeInnings.nonStrikerId;
          if (!isAtCrease && stat.balls === 0 && !stat.isOut) return null;
          return {
            ...stat,
            onStrike: id === activeInnings.strikerId && !activeInnings.isCompleted,
            strikeRate: calculateStrikeRate(stat.runs, stat.balls),
          };
        })
        .filter(Boolean)
    : [];

  const bowlingScorecard = activeInnings
    ? activeInnings.bowlerOrderIds
        .map((id) => {
          const stat = activeInnings.bowlingStats[id];
          if (!stat || (stat.legalBalls === 0 && stat.wides === 0 && stat.noBalls === 0)) {
            return null;
          }
          return {
            ...stat,
            overs: formatOvers(stat.legalBalls),
            economy: calculateEconomy(stat.runsConceded, stat.legalBalls),
            isCurrent: id === activeInnings.bowlerId && !activeInnings.isCompleted,
          };
        })
        .filter(Boolean)
    : [];

  return {
    matchId: state.matchId,
    title: state.title,
    format: state.format,
    oversPerInnings: state.oversPerInnings,
    isDemo: state.isDemo,
    cycleId: state.cycleId,
    cycleNumber: state.cycleNumber,
    lastSeq: state.lastSeq,
    status: state.status,
    currentInnings: state.currentInnings,
    winnerTeamId: state.winnerTeamId,
    resultText: state.resultText,
    score: formatInningsSummary(activeInnings),
    innings1: formatInningsSummary(innings1),
    innings2: formatInningsSummary(innings2),
    currentBatters,
    currentBowler,
    battingScorecard,
    bowlingScorecard,
    recentBalls: state.recentBalls || [],
  };
}

/**
 * Pure, deterministic ball application.
 * Returns { nextState, delivery } without mutating the input state.
 */
export function applyDelivery(prevState, rawEvent, { seq, createdAt = new Date().toISOString() }) {
  const nextState = structuredClone(prevState);
  if (nextState.status === "completed") {
    throw new Error("Cannot apply delivery to a completed match cycle.");
  }

  const innings = nextState.innings[nextState.currentInnings];
  if (!innings || innings.isCompleted) {
    throw new Error("Current innings is already completed.");
  }

  const extraType = rawEvent.extraType || "none";
  if (!["none", "wide", "noball"].includes(extraType)) {
    throw new Error(`Unsupported extraType: "${extraType}".`);
  }

  const isLegalBall = extraType === "none";
  const extraRuns = isLegalBall ? 0 : Number(rawEvent.extraRuns ?? 1);
  const batterRuns = isLegalBall ? Number(rawEvent.batterRuns ?? 0) : 0;
  const isWicket = Boolean(rawEvent.isWicket);
  const dismissalType = isWicket ? rawEvent.dismissalType || "bowled" : null;

  // Enforce free-hit rule: only run_out is allowed on a free hit.
  if (isWicket && innings.isFreeHit && dismissalType !== "run_out") {
    throw new Error(`Dismissal "${dismissalType}" is not permitted on a free hit.`);
  }
  if (isWicket && !isLegalBall) {
    throw new Error("Wickets on wides/no-balls are not generated in this demo format.");
  }

  const totalRuns = batterRuns + extraRuns;
  const strikerId = innings.strikerId;
  const nonStrikerId = innings.nonStrikerId;
  const bowlerId = innings.bowlerId;

  const strikerStats = innings.battingStats[strikerId];
  const bowlerStats = innings.bowlingStats[bowlerId];
  const strikerName = nextState.playersById[strikerId]?.name || strikerStats.name;
  const bowlerName = nextState.playersById[bowlerId]?.name || bowlerStats.name;

  const overNumber = Math.floor(innings.legalBalls / BALLS_PER_OVER);
  const ballInOver = isLegalBall
    ? (innings.legalBalls % BALLS_PER_OVER) + 1
    : Math.min(BALLS_PER_OVER, (innings.legalBalls % BALLS_PER_OVER) + 1);

  const wasFreeHit = innings.isFreeHit;

  // Update team totals.
  innings.runs += totalRuns;
  if (extraType === "wide") {
    innings.extras.wides += extraRuns;
    innings.extras.total += extraRuns;
    bowlerStats.wides += 1;
    bowlerStats.runsConceded += extraRuns;
  } else if (extraType === "noball") {
    innings.extras.noBalls += extraRuns;
    innings.extras.total += extraRuns;
    bowlerStats.noBalls += 1;
    bowlerStats.runsConceded += extraRuns;
    innings.isFreeHit = true;
  } else {
    innings.legalBalls += 1;
    strikerStats.balls += 1;
    strikerStats.runs += batterRuns;
    if (batterRuns === 4) strikerStats.fours += 1;
    if (batterRuns === 6) strikerStats.sixes += 1;
    bowlerStats.legalBalls += 1;
    bowlerStats.runsConceded += batterRuns;
    innings.isFreeHit = false;
  }

  const overDisplay = formatOvers(innings.legalBalls);

  let dismissedPlayerId = null;
  if (isWicket) {
    innings.wickets += 1;
    dismissedPlayerId = strikerId;
    strikerStats.isOut = true;
    strikerStats.dismissal = formatDismissalLabel(dismissalType, bowlerName);

    // Run-outs are not credited to the bowler.
    if (dismissalType !== "run_out") {
      bowlerStats.wickets += 1;
    }

    if (innings.wickets < MAX_WICKETS && innings.nextBatterIndex < innings.batterOrderIds.length) {
      innings.strikerId = innings.batterOrderIds[innings.nextBatterIndex];
      innings.nextBatterIndex += 1;
    }
  } else if (isLegalBall && batterRuns % 2 === 1) {
    // Rotate strike on odd batter runs.
    const prevStriker = innings.strikerId;
    innings.strikerId = innings.nonStrikerId;
    innings.nonStrikerId = prevStriker;
  }

  // Check innings / match completion.
  const isAllOut = innings.wickets >= MAX_WICKETS;
  const isOversComplete = innings.legalBalls >= innings.maxBalls;
  const isChaseComplete = innings.innings === 2 && innings.target != null && innings.runs >= innings.target;

  if (isChaseComplete) {
    innings.isCompleted = true;
    nextState.status = "completed";
    const wicketsRemaining = MAX_WICKETS - innings.wickets;
    nextState.winnerTeamId = innings.battingTeamId;
    nextState.resultText = `${innings.battingTeamName} won by ${wicketsRemaining} wicket${
      wicketsRemaining === 1 ? "" : "s"
    }`;
  } else if (isAllOut || isOversComplete) {
    innings.isCompleted = true;
    if (innings.innings === 1) {
      const target = innings.runs + 1;
      const chasingTeam = nextState.teams[nextState.chasingTeamId];
      const bowlingTeam = nextState.teams[nextState.battingFirstTeamId];
      const chasingPlayers = Object.values(nextState.playersById).filter(
        (p) => p.teamId === chasingTeam.id
      );
      const bowlingPlayers = Object.values(nextState.playersById).filter(
        (p) => p.teamId === bowlingTeam.id
      );

      nextState.innings[2] = createInningsState({
        inningsNumber: 2,
        battingTeam: chasingTeam,
        bowlingTeam,
        battingPlayers: chasingPlayers,
        bowlingPlayers,
        oversPerInnings: nextState.oversPerInnings,
        target,
      });
      nextState.currentInnings = 2;
    } else {
      nextState.status = "completed";
      const inn1Runs = nextState.innings[1].runs;
      const inn2Runs = innings.runs;
      if (inn2Runs === inn1Runs) {
        nextState.winnerTeamId = null;
        nextState.resultText = "Match tied";
      } else {
        const margin = inn1Runs - inn2Runs;
        nextState.winnerTeamId = nextState.innings[1].battingTeamId;
        nextState.resultText = `${nextState.innings[1].battingTeamName} won by ${margin} run${
          margin === 1 ? "" : "s"
        }`;
      }
    }
  } else if (isLegalBall && innings.legalBalls % BALLS_PER_OVER === 0) {
    // End of over: swap strike and rotate bowler.
    const prevStriker = innings.strikerId;
    innings.strikerId = innings.nonStrikerId;
    innings.nonStrikerId = prevStriker;

    innings.currentBowlerIndex = (innings.currentBowlerIndex + 1) % innings.bowlerOrderIds.length;
    innings.bowlerId = innings.bowlerOrderIds[innings.currentBowlerIndex];
  }

  nextState.lastSeq = Number(seq);

  const description = buildDeliveryDescription({
    overDisplay,
    strikerName,
    bowlerName,
    event: { batterRuns, extraType, extraRuns, isWicket, dismissalType },
  });

  const chip = buildDeliveryChip({ batterRuns, extraType, isWicket });

  nextState.recentBalls = [
    ...(nextState.recentBalls || []).slice(-(RECENT_BALLS_LIMIT - 1)),
    {
      seq: Number(seq),
      cycleId: nextState.cycleId,
      innings: innings.innings,
      overDisplay,
      label: chip,
      isWicket,
      isBoundary: batterRuns === 4 || batterRuns === 6,
      extraType,
      totalRuns,
    },
  ];

  const stateSnapshot = buildPublicScoreState(nextState);

  const delivery = {
    type: "ball",
    matchId: nextState.matchId,
    cycleId: nextState.cycleId,
    cycleNumber: nextState.cycleNumber,
    innings: innings.innings,
    seq: Number(seq),
    overNumber,
    ballInOver,
    overDisplay,
    isLegalBall,
    isFreeHit: wasFreeHit,
    battingTeamId: innings.battingTeamId,
    bowlingTeamId: innings.bowlingTeamId,
    strikerId,
    nonStrikerId,
    bowlerId,
    batterRuns,
    extraType,
    extraRuns,
    totalRuns,
    isWicket,
    dismissalType,
    dismissedPlayerId,
    label: chip,
    description,
    createdAt,
    state: stateSnapshot,
  };

  nextState.lastDelivery = delivery;

  return { nextState, delivery };
}
