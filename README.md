# EvoDex — Pokémon Evolution Advisor

EvoDex is a small static website that answers the question: **“Should I evolve this Pokémon?”**

The website uses the supplied `pokemon.csv` file to:

- search across all 811 rows in the dataset;
- find the next Pokémon in an evolution chain;
- compare six base stats;
- recommend the next evolution based on the user's goal;
- handle branched evolution paths such as Eevee; and
- display Pokémon artwork whenever image data is available.

## Live website

[https://aerontekle.github.io/pokemon-evolution-advisor/](https://aerontekle.github.io/pokemon-evolution-advisor/)

## Public GitHub repository

[https://github.com/AeronTekle/pokemon-evolution-advisor](https://github.com/AeronTekle/pokemon-evolution-advisor)

## Run locally

Because the website loads a CSV file, open it through a local web server instead of double-clicking `index.html`.

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## GitHub Pages setup

1. Upload all files to a public GitHub repository.
2. Open **Settings → Pages** in the repository.
3. Under **Build and deployment**, select **Deploy from a branch**.
4. Choose the `main` branch and the `/ (root)` folder, then click **Save**.

## Submission statement

**Time spent:** Approximately 3 hours were spent understanding the dataset, building the website, testing the recommendation logic and preparing the GitHub Pages deployment.

**Cost:** The direct additional cost was 0 DKK. ChatGPT/Codex was used to help plan the solution, write and debug code, and check edge cases. It was used through an existing ChatGPT subscription, so the project had no separate AI charge.

## Technology

The site uses plain HTML, CSS and JavaScript. It has no build step or third-party JavaScript dependencies.
