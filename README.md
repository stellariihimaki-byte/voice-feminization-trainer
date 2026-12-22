# Voice Feminization Trainer

A browser-based real-time pitch and volume trainer for voice feminization practice. Works on desktop and mobile — no account, no install, no data leaves your device.

## Quickest way to use it

**Just open this link in any browser:**
👉 **https://stellariihimaki-byte.github.io/voice-feminization-trainer/**

Tap **Start mic**, allow microphone access when the browser asks, and you're ready. That's it.

> Works best in Chrome or Edge. Safari on iPhone works too. The mic permission prompt only appears once per browser.

---

## Running it locally (optional)

If you want a local copy — for example to use offline — you have two options.

### Option A — Double-click launcher (Windows, easiest)

1. Make sure [Node.js](https://nodejs.org) is installed (download the **LTS** version, run the installer, click through the defaults)
2. Download this repo: click the green **Code** button on this page → **Download ZIP**, then unzip it somewhere
3. Double-click **`start.bat`** inside the unzipped folder
4. A browser tab opens at `http://localhost:8766` automatically

To stop it, close the small black window that appeared.

### Option B — Python (if you already have it)

```
python -m http.server 8766
```

Then open `http://localhost:8766` in your browser.

---

## Features

- Live pitch detection with a smoothed real-time graph
- Color-coded low / target / high zones with a moving marker
- Positive reward sound after sustained time in your target range, fires at the end of a sentence so it never cuts you off
- Low-pitch alert only triggers on a genuine sustained drop, not momentary spikes
- Calibration wizard — speak seven short samples and the app sets your thresholds automatically
- Session review — replay your recording, see average pitch and target percentage, play back individual spoken lines
- Configurable everything: pitch thresholds, volume floor, reward timing, graph window, filter preset, detection strictness
- Fully offline after first load — nothing is sent to any server

## Controls

| Control | What it does |
|---|---|
| Low alert below | Pitch below this triggers an alert sound |
| Target starts at | Pitch at or above this counts as your target range |
| High alert above | Upper boundary of the target band |
| Minimum volume | Readings quieter than this are ignored |
| Reward after | Seconds of on-target speech before a reward plays |
| Graph window | How many seconds of history the graph shows |
| Sound style | Switch between voice clips and simple beeps |
| Input filter | Pre-processing before pitch detection (try Focused speech first) |
| Detection strictness | How clear the signal needs to be before a pitch is accepted |

## Calibration

Click **Start wizard** in the Calibration section. You'll be guided through seven four-second captures: too quiet, good volume, too low, target pitch, too high, non-passing voice, passing voice. The app then sets all sliders based on what it heard.

## Privacy

All audio stays in your browser. Nothing is recorded to a server or sent anywhere.

## License

MIT — see [LICENSE](LICENSE).
