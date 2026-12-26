const DATA_FILE = "pokemon.csv";
const IMAGE_BASE = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/";

const STAT_CONFIG = [
  ["hp", "HP"],
  ["attack", "Attack"],
  ["defense", "Defense"],
  ["specialAttack", "Sp. Attack"],
  ["specialDefense", "Sp. Defense"],
  ["speed", "Speed"],
];

const TYPE_COLORS = {
  normal: "#A8A878", fire: "#F08030", water: "#6890F0", electric: "#F8D030",
  grass: "#78C850", ice: "#98D8D8", fighting: "#C03028", poison: "#A040A0",
  ground: "#E0C068", flying: "#A890F0", psychic: "#F85888", bug: "#A8B820",
  rock: "#B8A038", ghost: "#705898", dragon: "#7038F8", dark: "#705848",
  steel: "#B8B8D0", fairy: "#EE99AC",
};

const elements = {
  form: document.querySelector("#pokemon-form"),
  input: document.querySelector("#pokemon-search"),
  datalist: document.querySelector("#pokemon-list"),
  goal: document.querySelector("#goal-select"),
  random: document.querySelector("#random-button"),
  message: document.querySelector("#form-message"),
  result: document.querySelector("#result"),
  count: document.querySelector("#pokemon-count"),
};

let pokemon = [];
let basePokemon = [];
let selectedPokemon = null;

function parseCSV(text) {
  const rows = [];
  let row = [];
  let value = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    const next = text[index + 1];

    if (character === '"' && quoted && next === '"') {
      value += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === "," && !quoted) {
      row.push(value);
      value = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && next === "\n") index += 1;
      row.push(value);
      if (row.some((cell) => cell !== "")) rows.push(row);
      row = [];
      value = "";
    } else {
      value += character;
    }
  }

  if (value || row.length) {
    row.push(value);
    rows.push(row);
  }

  const [headers, ...records] = rows;
  return records.map((record) => Object.fromEntries(headers.map((header, index) => [header, record[index] ?? ""])));
}

function numberOrNull(value) {
  return !value || value === "NA" ? null : Number(value);
}

function textOrNull(value) {
  return !value || value === "NA" ? null : value;
}

function normaliseRecord(row) {
  return {
    id: Number(row.id),
    speciesId: Number(row.species_id),
    name: row.pokemon,
    displayName: formatName(row.pokemon),
    height: numberOrNull(row.height),
    weight: numberOrNull(row.weight),
    experience: numberOrNull(row.base_experience),
    types: [textOrNull(row.type_1), textOrNull(row.type_2)].filter(Boolean),
    hp: Number(row.hp),
    attack: Number(row.attack),
    defense: Number(row.defense),
    specialAttack: Number(row.special_attack),
    specialDefense: Number(row.special_defense),
    speed: Number(row.speed),
    imageFile: textOrNull(row.url_image),
    evolvesFrom: numberOrNull(row.evolves_from_species_id),
    evolutionChain: numberOrNull(row.evolution_chain_id),
    generation: numberOrNull(row.generation_id),
    shape: textOrNull(row.shape),
    primaryColor: textOrNull(row.color_1) || TYPE_COLORS[row.type_1] || "#FFD84D",
  };
}

function formatName(name) {
  return name
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function statTotal(entry) {
  return STAT_CONFIG.reduce((total, [key]) => total + entry[key], 0);
}

function goalScore(entry, goal) {
  if (goal === "offense") return entry.attack + entry.specialAttack;
  if (goal === "defense") return entry.hp + entry.defense + entry.specialDefense;
  if (goal === "speed") return entry.speed;
  return statTotal(entry);
}

function getImageUrl(entry) {
  return entry.imageFile ? `${IMAGE_BASE}${encodeURIComponent(entry.imageFile)}` : null;
}

function getNextEvolutions(entry) {
  if (entry.id !== entry.speciesId) return [];

  const seen = new Set();
  return basePokemon.filter((candidate) => {
    if (candidate.evolvesFrom !== entry.speciesId || seen.has(candidate.speciesId)) return false;
    seen.add(candidate.speciesId);
    return true;
  });
}

function chooseBestEvolution(options, goal) {
  return [...options].sort((a, b) => {
    const goalDifference = goalScore(b, goal) - goalScore(a, goal);
    return goalDifference || statTotal(b) - statTotal(a) || a.speciesId - b.speciesId;
  })[0] || null;
}

function buildRecommendation(entry, options, goal) {
  const target = chooseBestEvolution(options, goal);

  if (!options.length) {
    const isSpecialForm = entry.id !== entry.speciesId;
    return {
      answer: "NO",
      color: "var(--red)",
      title: isSpecialForm ? "This is a special or alternate form" : "This Pokémon is already fully evolved",
      detail: isSpecialForm
        ? "The supplied data does not list a regular next evolution for this form."
        : "There is no next Pokémon connected to it in the supplied evolution data.",
      target: null,
    };
  }

  const goalLabels = {
    balanced: "the strongest all-round stat total",
    offense: "the best combined attacking stats",
    defense: "the best combined defensive stats",
    speed: "the highest Speed",
    collection: "continuing the evolution chain",
  };

  // The best next evolution can still be worse than the current Pokémon at the
  // chosen goal (for example Scyther into Scizor for Speed), so compare the two.
  const goalNames = { offense: "attacking power", defense: "defensive strength", speed: "Speed" };
  const before = goalScore(entry, goal);
  const after = goalScore(target, goal);

  if (after < before) {
    const change = statTotal(target) - statTotal(entry);
    return {
      answer: "NO",
      color: "var(--red)",
      title: `No — ${entry.displayName} is better at your goal now`,
      detail: `Evolving into ${target.displayName} lowers its ${goalNames[goal] || "total stats"} from ${before} to ${after}. Its total stats ${change > 0 ? `go up by ${change}` : change < 0 ? `go down by ${-change}` : "stay the same"}.`,
      target,
    };
  }

  return {
    answer: "YES",
    color: "var(--green)",
    title: options.length > 1 ? `Yes — ${target.displayName} best matches your goal` : `Yes — evolve into ${target.displayName}`,
    detail: `Among the available next evolutions, this choice gives you ${goalLabels[goal]}.`,
    target,
  };
}

function typePills(entry) {
  return entry.types.map((type) => (
    `<span class="type-pill" style="--type-color:${TYPE_COLORS[type] || entry.primaryColor}">${type}</span>`
  )).join("");
}

function imageMarkup(entry, className = "pokemon-image") {
  const url = getImageUrl(entry);
  if (!url) return '<div class="image-placeholder">No image data<br />available</div>';
  return `<img class="${className}" src="${url}" alt="${entry.displayName}" loading="eager" onerror="this.outerHTML='<div class=&quot;image-placeholder&quot;>Image unavailable</div>'" />`;
}

function renderStats(entry) {
  return STAT_CONFIG.map(([key, label]) => {
    const width = Math.min((entry[key] / 180) * 100, 100);
    return `
      <div class="stat-row">
        <span class="stat-name">${label}</span>
        <div class="stat-track" role="meter" aria-label="${label}" aria-valuemin="0" aria-valuemax="180" aria-valuenow="${entry[key]}">
          <div class="stat-fill" style="width:${width}%;--stat-color:${entry.primaryColor}"></div>
        </div>
        <span class="stat-value">${entry[key]}</span>
      </div>`;
  }).join("");
}

function renderEvolutionOptions(options, recommended) {
  if (!options.length) return '<div class="no-evolution">No further evolution is listed in the dataset.</div>';

  return options.map((option) => {
    const url = getImageUrl(option);
    const thumbnail = url
      ? `<img src="${url}" alt="" loading="lazy" onerror="this.style.visibility='hidden'" />`
      : '<div aria-hidden="true"></div>';
    return `
      <button class="evolution-option ${recommended?.id === option.id ? "recommended" : ""}" type="button" data-pokemon-id="${option.id}">
        ${thumbnail}
        <span><strong>${option.displayName}</strong><small>Total stats ${statTotal(option)}</small></span>
      </button>`;
  }).join("");
}

function renderResult(entry) {
  selectedPokemon = entry;
  elements.input.value = entry.displayName;
  elements.message.textContent = "";

  const options = getNextEvolutions(entry);
  const recommendation = buildRecommendation(entry, options, elements.goal.value);
  const currentScore = statTotal(entry);
  const targetScore = recommendation.target ? statTotal(recommendation.target) : currentScore;
  const change = targetScore - currentScore;

  elements.result.innerHTML = `
    <div class="result-grid">
      <article class="pokemon-card" data-index="#${String(entry.speciesId).padStart(3, "0")}" style="--poke-color:${entry.primaryColor}">
        <div class="pokemon-topline">
          <span class="dex-number">#${String(entry.speciesId).padStart(3, "0")} · GEN ${entry.generation || "?"}</span>
          <div class="type-list">${typePills(entry)}</div>
        </div>
        <div class="image-frame">${imageMarkup(entry)}</div>
        <div>
          <h2>${entry.displayName}</h2>
          <p class="pokemon-meta">${entry.height !== null ? `${(entry.height / 10).toFixed(1)} m` : "Unknown height"} · ${entry.weight !== null ? `${(entry.weight / 10).toFixed(1)} kg` : "Unknown weight"}</p>
        </div>
      </article>

      <article class="analysis-card">
        <div class="verdict">
          <div class="verdict-badge" style="--badge-color:${recommendation.color}">${recommendation.answer}</div>
          <div>
            <h2>${recommendation.title}</h2>
            <p>${recommendation.detail}</p>
          </div>
        </div>

        <div class="score-row">
          <div class="score-item"><span>Current total</span><strong>${currentScore}</strong></div>
          <div class="score-item"><span>${recommendation.target ? "Next total" : "Evolution status"}</span><strong>${recommendation.target ? targetScore : "Final"}</strong></div>
          <div class="score-item"><span>Stat change</span><strong class="${change > 0 ? "positive" : ""}">${change > 0 ? "+" : ""}${change}</strong></div>
        </div>

        <p class="section-label">Current base stats</p>
        <div class="stat-list">${renderStats(entry)}</div>

        <p class="section-label">${options.length > 1 ? "Choose a next evolution" : "Next evolution"}</p>
        <div class="evolution-list">${renderEvolutionOptions(options, recommendation.answer === "YES" ? recommendation.target : null)}</div>
      </article>
    </div>`;

  elements.result.setAttribute("aria-busy", "false");
  elements.result.querySelectorAll("[data-pokemon-id]").forEach((button) => {
    button.addEventListener("click", () => {
      const next = pokemon.find((item) => item.id === Number(button.dataset.pokemonId));
      if (next) {
        renderResult(next);
        elements.result.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });
}

function findPokemon(query) {
  const cleaned = query.trim().toLowerCase().replace(/\s+/g, "-");
  return pokemon.find((entry) => entry.name === cleaned)
    || pokemon.find((entry) => entry.displayName.toLowerCase() === query.trim().toLowerCase());
}

async function initialise() {
  try {
    const response = await fetch(DATA_FILE);
    if (!response.ok) throw new Error(`Could not load ${DATA_FILE}`);
    const rawRows = parseCSV(await response.text());
    pokemon = rawRows.map(normaliseRecord);
    basePokemon = pokemon.filter((entry) => entry.id === entry.speciesId);

    elements.count.textContent = pokemon.length;
    elements.datalist.innerHTML = pokemon
      .map((entry) => `<option value="${entry.displayName}"></option>`)
      .join("");

    renderResult(pokemon.find((entry) => entry.name === "bulbasaur") || pokemon[0]);
  } catch (error) {
    elements.result.setAttribute("aria-busy", "false");
    elements.result.innerHTML = `
      <div class="loading-card">
        <p><strong>The Pokémon data could not be loaded.</strong><br />Please refresh the page or open it through a web server.</p>
      </div>`;
    console.error(error);
  }
}

elements.form.addEventListener("submit", (event) => {
  event.preventDefault();
  const match = findPokemon(elements.input.value);
  if (!match) {
    elements.message.textContent = "Choose a Pokémon name from the list.";
    return;
  }
  renderResult(match);
  elements.result.scrollIntoView({ behavior: "smooth", block: "start" });
});

elements.goal.addEventListener("change", () => {
  if (selectedPokemon) {
    const pendingSearch = elements.input.value;
    renderResult(selectedPokemon);
    elements.input.value = pendingSearch;
  }
});

elements.random.addEventListener("click", () => {
  if (!basePokemon.length) return;
  renderResult(basePokemon[Math.floor(Math.random() * basePokemon.length)]);
  elements.result.scrollIntoView({ behavior: "smooth", block: "start" });
});

initialise();
