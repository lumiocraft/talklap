# Talklap

Paste your presentation script and see how long each slide takes at your speaking speed. Set a time limit to see how many words to cut. Then rehearse against the clock and get a per-slide result. One HTML page, no install, nothing uploaded.

![Talklap estimate with a 1 minute limit](docs/step2.png)

The screenshots below are real captures of the page in headless Chrome using the built-in example script and a 1 minute limit. The rehearsal laps in step 3 and 4 were short scripted waits of about 2 seconds each, so the result is well under the 1 minute limit and every slide shows a few seconds.

## Start here

1. Open https://lumiocraft.github.io/talklap/ in any browser. Nothing to install, no account.

2. Or download `talklap-1.0.0-offline.zip` from the [latest release](https://github.com/lumiocraft/talklap/releases/latest), unzip it and open `index.html`. The page runs offline with no build step and no server.

3. Follow the numbered steps on the page; [Use it](#use-it) explains what each one is for.

## Why this exists

A GitHub search finds stage timers and word-count time estimators, but I found none that combines per-slide targets from your own script, a "cut about N words" answer, and a rehearsal that compares each slide with its target. That is the whole difference, and it is a small one.

## Use it

1. Open `index.html` in a browser.
2. Paste the script. Separate slides with a line that contains only `---`. An optional first line `# Title` names a slide.
3. Set words per minute, the pause per slide and the time limit.
4. Check the table. Over the limit, it shows how many words to cut and from which slide.
5. Press **Start** under Rehearse. Speak, then press **Next slide** (or Space) at the end of each slide.

### Step by step

1. Open the page. Empty script, nothing uploaded. ![Step 1: empty page](docs/step1.png)
2. Press **Load example** (or paste your script) and set a limit. The table shows time, target and words to cut per slide. ![Step 2: estimate with a 1 minute limit](docs/step2.png)
3. Press **Start**. Speak the slide, then press **Next slide** (or Space). ![Step 3: rehearsing slide 1 of 5](docs/step3.png)
4. After the last slide you get the result per slide. ![Step 4: rehearsal result](docs/step4.png)

Script format:

```
# Opening
Good morning everyone. Today I will show...
---
# The problem
Before the change, every student planned alone...
```

## How the numbers work

- Talk time = words divided by words per minute, plus the pause after every slide except the last.
- With a limit, each slide's **target** is its share of the talk time, scaled so the targets plus pauses add up to your limit.
- **Cut** words are shared over slides in proportion to their talk time. It is a starting point. You choose what to cut.
- Rehearsal compares your time on each slide with its target, or with the estimate when no limit is set.

![Script text is shown as plain text, never as HTML](docs/escaped.svg)

The image above is an illustration drawn for this README, not a capture.

## Tests

```
node --test
```

Needs Node 20 or newer. 19 tests cover splitting, word counts, estimates, limits, targets, cuts, review, formatting, setting errors and the size limits. The clock code in the page is not part of the tests.

## Honest limits

- Words are counted by splitting on spaces. Scripts in languages written without spaces (Chinese, Japanese, Thai) will be undercounted. Numbers, abbreviations and long words are not weighted.
- Speaking speed is yours to set. The 140 default is a guess, and real speed changes with the room, nerves and the material. Time one real run and enter it.
- It does not hear you. The rehearsal is you pressing a button. It cannot tell if you skipped text.
- The timer uses the browser's monotonic clock. It was checked in desktop Chrome (headless) with a real clock over a few seconds (a 2 s and a 3 s lap read 0:02 and 0:03). Not checked over a long run, on phones, or with screen readers.
- If you change the script or a setting during a rehearsal, the rehearsal stops and says so, because the targets no longer match.
- If the pauses alone are as long as your limit, it says so and gives no word-cut advice, because cutting words cannot fix that.
- A rehearsal clicked through almost instantly (under 3 seconds, or under a tenth of the target) is reported as too fast to judge instead of a result.
- A talk that is under half a second over your limit counts as fitting.
- Up to 200 slides and 200,000 characters. Speed 60 to 300 wpm, pause 0 to 60 s, limit 30 s to 4 hours.
- Your last script and settings are saved in this browser (localStorage) after a successful estimate. Nothing leaves your device.

## Design

Orange accent: orange draws attention to time pressure. Green means on time, red means over. Warm charcoal background, solid fills, no gradients or glows.

## License

MIT, see `LICENSE`.

---

Made by Lumiocraft - https://github.com/lumiocraft
