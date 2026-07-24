const urlUser = "https://lichess.org/api/user/patokusnir";
const since = new Date("2020-07-23").getTime();
const urlGames = `https://lichess.org/api/games/user/patokusnir?clocks=true&since=${since}&opening=true`;
const gameList = document.getElementById("gameList");
const openingStats = {};
const statsTable = document.getElementById("statsTable")
const chessComUser = "patokusnir";

const SUPABASE_URL = "https://nheigntibkdforfeyiba.supabase.co";
const SUPABASE_KEY = "sb_publishable_K5nbhKrdkWJ_Z3MScnBFQw_CgMCe-7t";

supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)




// helper functions
function getMyColor(game, userName) {
  if (game.players.white.user?.name === userName) return "white";
  if (game.players.black.user?.name === userName) return "black";
}

function getMyClocks(clocks, color) {
  return clocks.filter((_, index) => {
    if (color === "white") return index % 2 === 0;
    if (color === "black") return index % 2 !== 0;
  });
}

function getTimeSpent(myClocks, initialTime) {
  let totalSpent = 0;
  let previous = initialTime;

  myClocks.forEach((current) => {
    const spent = previous - current; // how much clock dropped
    if (spent > 0) totalSpent += spent;
    previous = current;
  });

  return totalSpent;
}

async function getUser() {
  const response = await fetch(urlUser);
  const data = await response.json();
  return data.username
}

getUser().then(userName => {
  document.getElementById("userName").textContent = userName;
})

async function getGames() {
  const response = await fetch(urlGames, {
    headers: {
      Accept: "application/x-ndjson",
    },
  });
  const text = await response.text();
  const games = text
  .split("\n")
  .filter(line => line)
  .map(line => JSON.parse(line))

  return games;
}


async function getChessComArchives() {
  const response = await fetch(
    `https://api.chess.com/pub/player/${chessComUser}/games/archives`
  );
  const data = await response.json();
  return data.archives; // array of urls, one per month
}

async function getChessComGames() {
  const archives = await getChessComArchives();
  
  let allGames = [];

  for (const archiveUrl of archives) {
    const response = await fetch(archiveUrl);
    const data = await response.json();
    allGames = allGames.concat(data.games);
  }

  return allGames;
}

function getChessComResult(game, username) {
  const isWhite = game.white.username.toLowerCase() === username.toLowerCase();
  const me = isWhite ? game.white : game.black;
  const opponent = isWhite ? game.black : game.white;

  let result;
  if (me.result === "win") result = "win";
  else if (["agreed", "repetition", "stalemate", "insufficient", "50move", "timevsinsufficient"].includes(me.result)) {
    result = "draw";
  } else {
    result = "loss"
  }

  return { color: isWhite ? "white" : "black", result, opponent: opponent.username };
}

function getChessComOpening(game) {
  const match = game.pgn?.match(
    /\[ECOUrl "https:\/\/www\.chess\.com\/openings\/([^"]+)"\]/
  );
  if (!match) return "Unknown";

  return match[1].replace(/-/g, " ");
}

async function updateGameAnalysis(gameId, field, value) {
  const { error } = await supabase
    .from("game_analysis")
    .upsert( {game_id: gameId, [field]: value }, {onConflict: "game_id"});

    if (error) console.error("Error saving analysis:", error)
}

async function getAnalysisData() {
  const { data, error } = await supabase.from("game_analysis").select("*");

  if (error) {
    console.error("Error loading analysis:", error);
    return {};
  }

  // convert array of rows into an object keyed by game_id
  const result = {};
  data.forEach((row) => {
    result[row.game_id] = { analyzed: row.analyzed, cause: row.cause };
  });
  return result;
}






getGames(games => {
  const userName = "patokusnir"
  const gameList = document.getElementById("game")
  


  const filteredGames = games.filter(game => {
    const color = getMyColor(game, userName);
    const myClocks = getMyClocks(game.clocks, color);
    const initialTime = game.clock.initial * 100; // centiseconds
    const timeSpent = getTimeSpent(myClocks, initialTime);
    const totalTime = game.clock.initial * 100 // full starting time

    return timeSpent >= totalTime * 0.5;
    // console.log(filteredGames.length);

  })

  filteredGames.forEach(game => {
    const color = getMyColor(game, userName);
    const result = game.winner === color ? "win" : game.winner ? "loss" : "draw";
    const opening = game.opening?.name ?? "Unknown";

    if(!openingStats[opening]) {
      openingStats[opening] = {win: 0, loss: 0, draw: 0};
    }
    openingStats[opening][result]++
    // create a row
    const row = document.createElement("tr");

    // create each cell
    const idCell = document.createElement("td");
    const link = document.createElement("a");
    link.href = "https://lichess.org/" + game.id;
    link.target = "_blank"
    link.textContent = game.id;
    idCell.append(link);

    const resultCell = document.createElement("td");
    resultCell.textContent = result;
    if (result === "WIN") resultCell.style.color = "green"
    if (result === "LOSS") resultCell.style.color = "red"
    if (result === "DRAW") resultCell.style.color = "orange"

    const openingCell = document.createElement("td");
    openingCell.textContent = opening ?? "Unknown Opening";

    const colorCell = document.createElement("td");
    colorCell.textContent = color;

    const date = new Date(game.createdAt);
    const dateCell = document.createElement("td");
    dateCell.textContent = date.toLocaleDateString("ru-RU");

    // add cells to row
    row.append(idCell, resultCell, openingCell, colorCell, dateCell);

    // add row to the table
    gameList.append(row)

    // item.textContent = `${game.id} - ${result} - ${
    //   game.opening?.name ?? "Unknown opening"
    // }`;
    // gameList.append(item);
  });

  // console.log("Total games:", games.length);
  // console.log("Filtered games:", filteredGames.length)
  // console.log(openingStats)
  // document.getElementById("game").textContent = games.id;

  const wins = filteredGames.filter(game => {
    const color = getMyColor(game, userName);
    return game.winner === color;
  }).length;

  const loses = filteredGames.filter((game) => {
    const color = getMyColor(game, userName);
    return game.winner && game.winner !== color;
  }).length;

  const draws = filteredGames.length - wins - loses;

  const summary = document.getElementById("summary");
  summary.textContent = `I have won ${wins} games, lost ${loses} games and drawn ${draws} games.`
})



function normalizeLichessGame(game, userName) {
  const color = getMyColor(game, userName);
  const result  = game.winner === color ? "win" : game.winner ? "loss" : "draw";

  return {
    id: game.id,
    link: "https://lichess.org/" + game.id,
    result,
    opening: game.opening?.name ?? "Unknown",
    color,
    date: new Date(game.createdAt),
    source: "lichess"
  };
}
// Normalize each source into the same shape

function normalizeChessComGame(game, userName) {
    const isWhite = game.white.username.toLowerCase() === userName.toLowerCase();
    const me = isWhite ? game.white : game.black;

    let result;
    if (me.result === "win") result = "win";
    else if (
      [
        "agreed",
        "repetition",
        "stalemate",
        "insufficient",
        "50move",
        "timevsinsufficient",
      ].includes(me.result)
    ) {
      result = "draw";
    } else {
      result = "loss";
    }
    return {
      id: game.url.split("/").pop(),
      link: game.url,
      result,
      opening: getChessComOpening(game),
      color: isWhite ? "white" : "black",
      date: new Date(game.end_time * 1000),
      source: "chess.com"
    };
}

// Combine, filter losses, sort by date
async function buildCombinedTable() {
  const userName = "patokusnir";

  const lichessGames = await getGames();
  const chessComGamesRaw = await getChessComGames();



  const normalizedLichess = lichessGames
    .filter(g => g.opening?.name)
    .map(g => normalizeLichessGame(g, userName))


  const normalizedChessCom = chessComGamesRaw.map(g => normalizeChessComGame(g, userName));

  const allGames = [...normalizedLichess, ...normalizedChessCom];

  const losses = allGames.filter(g => g.result === "loss");

  await renderTable(losses)
}

// render table

async function renderTable(games) {
  const gameList = document.getElementById("gameList");
  gameList.innerHTML = ""; // clear old rows

  const analysisData = await getAnalysisData(); // load once outside the loop

  games.forEach(game => {
    const row = document.createElement("tr");

    const idCell = document.createElement("td")
    const link = document.createElement("a");
    link.href = game.link;
    link.target = "_blank";
    link.textContent = game.id;
    idCell.append(link);

    const resultCell = document.createElement("td");
    resultCell.textContent = game.result;
    resultCell.style.color = "red";

    const openingCell = document.createElement("td");
    openingCell.textContent = game.opening;

    const colorCell = document.createElement("td");
    colorCell.textContent = game.color;

    const dateCell = document.createElement("td");
    dateCell.textContent = game.date.toLocaleDateString("ru-RU");

    const sourceCell = document.createElement("td");
    sourceCell.textContent = game.source;

    // existing saved data or default
    const existing = analysisData[game.id] || {analyzed: false, cause: ""};

    // analyzed checkbox
    const analyzedCell = document.createElement("td");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = existing.analyzed;
    checkbox.addEventListener("change", () => {
      updateGameAnalysis(game.id, "analyzed", checkbox.checked);
    });
    analyzedCell.append(checkbox)

    // Cause of loss dropdown
    const causeCell = document.createElement("td");
    const select = document.createElement("select");
    const causes = ["", "Tactical blunder", "Hanging pieces", "Time trouble", "Bad Opening", "Endgame", "Missed Tactic", "Other"]
    causes.forEach(causeOption => {
      const option = document.createElement("option");
      option.value = causeOption;
      option.textContent = causeOption || "--select--";
      if (causeOption === existing.cause) option.selected = true;
      select.append(option)
    });
    select.addEventListener("change", () => {
      updateGameAnalysis(game.id, "cause", select.value)
    });
    causeCell.append(select);

    row.append(idCell, resultCell, openingCell, colorCell, dateCell, sourceCell,analyzedCell, causeCell);
    gameList.append(row);
  })
}

buildCombinedTable();












