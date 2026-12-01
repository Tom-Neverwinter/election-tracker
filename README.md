# Election Tracker

[![Site](https://img.shields.io/website?url=https%3A%2F%2Ftom-neverwinter.github.io%2Felection-tracker%2F&label=site)](https://tom-neverwinter.github.io/election-tracker/)
[![Pages deploy](https://github.com/Tom-Neverwinter/election-tracker/actions/workflows/pages/pages-build-deployment/badge.svg)](https://github.com/Tom-Neverwinter/election-tracker/actions/workflows/pages/pages-build-deployment)
[![Data updated](https://img.shields.io/github/last-commit/Tom-Neverwinter/election-tracker?label=data%20updated)](https://github.com/Tom-Neverwinter/election-tracker/commits/main)
[![Commit activity](https://img.shields.io/github/commit-activity/w/Tom-Neverwinter/election-tracker)](https://github.com/Tom-Neverwinter/election-tracker/commits/main)
[![Open issues](https://img.shields.io/github/issues/Tom-Neverwinter/election-tracker)](https://github.com/Tom-Neverwinter/election-tracker/issues)
[![Repo size](https://img.shields.io/github/repo-size/Tom-Neverwinter/election-tracker)](https://github.com/Tom-Neverwinter/election-tracker)

[![Senate](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FTom-Neverwinter%2Felection-tracker%2Fmain%2Fbadges%2Fsenate.json)](https://tom-neverwinter.github.io/election-tracker/#results)
[![House](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FTom-Neverwinter%2Felection-tracker%2Fmain%2Fbadges%2Fhouse.json)](https://tom-neverwinter.github.io/election-tracker/#results)
[![Governors](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FTom-Neverwinter%2Felection-tracker%2Fmain%2Fbadges%2Fgovernors.json)](https://tom-neverwinter.github.io/election-tracker/#results)
[![Votes counted](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FTom-Neverwinter%2Felection-tracker%2Fmain%2Fbadges%2Fvotes.json)](https://tom-neverwinter.github.io/election-tracker/#early)
[![Ballot measures](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FTom-Neverwinter%2Felection-tracker%2Fmain%2Fbadges%2Fmeasures.json)](https://tom-neverwinter.github.io/election-tracker/#measures)
[![States certified](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FTom-Neverwinter%2Felection-tracker%2Fmain%2Fbadges%2Fcertified.json)](https://tom-neverwinter.github.io/election-tracker/#results)
[![Who voted](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FTom-Neverwinter%2Felection-tracker%2Fmain%2Fbadges%2Fwhovoted.json)](https://tom-neverwinter.github.io/election-tracker/#demo)

The Election Tracker is a public record of elections in the United States. It documents the 2026 midterm elections as they were forecast, cast and counted, and preserves the electoral history of the Republic from 1789 to the present.

**The tracker is published at <https://tom-neverwinter.github.io/election-tracker/>.**

Each badge above reflects current conditions. The first row reports the availability of the site, the status of its GitHub Pages deployment and the activity of this repository, as recorded by GitHub. "Data updated" gives the time of the most recent commit, which is ordinarily the hourly data capture. The second row reports on the election itself: seats called (including seats not contested in 2026), votes counted, measures decided, states certified, and the states whose 2026 who-voted files have been posted. `badges.js` revises these figures in `badges/` each hour; shields.io may cache them for several minutes.

## Contents of the tracker

| Tab | What it shows |
| --- | --- |
| President | 2028 state and national market odds, and every presidential election since 1788 |
| Senate, House, Governor | 2026 forecasts (consensus of the published race ratings plus Polymarket odds), and past results by year |
| Results | Nov 3, 2026 results for Senate, House, Governor and other statewide races, plus each state's certification deadline |
| Timeline | Hour-by-hour captures of odds, projected seats, early votes and race calls |
| Early vote | Ballots cast before Election Day by state, per eligible voter and against 2022 |
| Measures | Statewide ballot measures: 2026 with results, and past years |
| Who voted | Every state: 2026 turnout of eligible citizens, who could vote (Census: citizens 18+ by age, sex and race), and who voted in 2016–2024 by age, sex and race (Census survey). Full 2026 turnout by age, race, party and sex, statewide and by county, where the state publishes it (North Carolina, Louisiana, Colorado; Washington after certification) |
| Recounts | Every 2026 race decided by under 1%, each state's recount law, and the status of each recount, with sources |
| States | Party control of each state government and trifectas, 1776 to today |
| History | Turnout by state for any two elections from 1980 to 2024, and national turnout since 1789 |

Every view may be cited by its address, which records the open tab and year, for example `#president/1860`. Appending `?day=YYYY-MM-DD` opens the forecasts as they were preserved on that date.

## Method of operation

The tracker requires neither a build step nor a server. `index.html` constitutes the entire application. It loads D3 and the data files listed below as plain scripts, and may therefore be served from GitHub Pages or opened directly from disk.

- **Retrieved upon opening.** `data.js` obtains forecast ratings from Wikipedia, odds from Polymarket and the early-vote feed directly within the visitor's browser. Should any retrieval fail, the page relies upon the most recent preserved snapshot.
- **Recorded on a fixed schedule.** Because results cannot be retrieved from the browser, Node scripts record them in data files committed to this repository. `hourly.js` executes each of these scripts, preserves a capture in `hourly/`, and publishes the changes.

| Script | Writes | Source |
| --- | --- | --- |
| `snapshot.js` | `history.js` (one forecast snapshot per day) | everything `data.js` loads |
| `results.js` | `results-data.js` | NBC News results (Associated Press vote data) |
| `results.js` | `county-results-data.js` | Same NBC pages: Senate and Governor results by county (by town in New England, by state House district in Alaska) |
| `county-demo.js` (yearly, after `results.js`) | `county-demo-data.js` | Census Bureau American Community Survey 2020–2024: population, citizens 18+, race, age, education and income for each county, town or Alaska district |
| `exitpoll.js` (once) | `exit-poll-data.js` | NBC News 2026 national exit poll (SSRS): U.S. House vote by group |
| `measures-results.js` | `measures-results-data.js` | Wikipedia's 2026 ballot measures table, NBC News, and each measure's Wikipedia page |
| `legislature-results.js` | `legislature-results-data.js` | Wikipedia, 2026 state legislative elections |
| `state-demo.js` | `state-demo-data.js` | State election offices: North Carolina, Louisiana, Colorado; Washington, Pennsylvania and Delaware switch on when they post 2026 |
| `state-demo.js --past` (once) | `state-past-data.js` | Same state files for past general elections: North Carolina 2020–2024, Washington 2010–2024, Pennsylvania 2024, Delaware 2020–2024; California 2022–2024 from UC Berkeley's Statewide Database |
| — | `recount-rules.js` (by hand) | Recount laws (NASS summary and state statutes) and the status of close races, each with a source |
| `eligible.js` (yearly, not hourly) | `eligible-data.js` | Census Bureau American Community Survey 2020–2024 |
| `cps.js` (after each Census release) | `cps-data.js` | Census Current Population Survey voting supplement, 2016–2024: turnout by age, sex and race for every state |
| `badges.js` | `badges/*.json` (README badges) | the data files above |
| `hourly-index.js` | `hourly/index.js` (compact summary of every capture) | `hourly/*.json` |
| `hourly.js` | runs all of the above, then commits and pushes | |

Permanent records are kept in `past/` (president, Senate, House, governor, turnout, state control, ballot measures), `measures.js` and `certification.js`.

## Operating the tracker locally

Open `index.html` in any web browser. No installation is required.

Refreshing the recorded data requires Node 18 or later. The scripts rely on the built-in `fetch` and carry no dependencies.

```sh
node snapshot.js   # save today's forecasts
node results.js    # pull current results
node hourly.js     # run everything, save an hourly capture, commit and push
```

## Records maintained by hand

Certain records have no dependable feed and are therefore maintained by hand:

- **Early-vote corrections** in `data.js`, for states in which the feed trails official or reported totals. Each correction cites its source and is identified on the page as hand-entered.
- **Certification dates** in `certification.js`. The page states each state's legal deadline. A state is designated "Certified" only once its `certified` date has been recorded.
- **Ballot-measure summaries** in `measures.js`, composed for this tracker.

## Sources

- Race ratings: Wikipedia's 2026 Senate, House and gubernatorial ratings tables
- Market odds: [Polymarket](https://polymarket.com)
- Results: [NBC News](https://www.nbcnews.com/politics/2026-elections), with vote data from the Associated Press
- Early vote: [Who Shows Up](https://whoshowsup.net/early-vote), plus state election offices for corrections
- Past results: [MIT Election Lab](https://electionlab.mit.edu/data), [Voteview](https://voteview.com/data), Wikipedia
- Turnout: [UF Election Lab](https://election.lab.ufl.edu/voter-turnout/)
- Certification deadlines: [USAFacts](https://usafacts.org/articles/the-viz-lab/election-certification/), compiled from NCSL and state election offices
- Population and eligible voters: US Census Bureau

## Limitations

This is a private undertaking and not an official source of election results. Race calls remain media projections until the state concerned certifies its results. The "consensus" rating is a simple average of published ratings and market odds, not a statistical model. Market odds for 2028 rest on thin trading and should be read accordingly.
