# Voice Feminization Trainer

A browser-based real-time pitch and volume trainer to help you develop and practice a feminine vocal range. No installation required beyond a browser — just open `index.html` over a local server.

## Features

- **Live pitch detection** using autocorrelation on the microphone input
- **Color-coded meter** showing low / target / high pitch zones
- **Live graph** of pitch over time with a configurable time window, plus a pop-out graph window
- **Configurable thresholds** for low alert, target, and high pitch; minimum volume; reward timing; and graph window size
- **Audio feedback** — positive reward sound when you hold your target pitch, and a low-pitch alert when you drop below your threshold. Switchable between voice clips and simple beeps.
- **Calibration wizard** — guides you through capturing voice samples and automatically sets your thresholds
- **Input filter presets** — Natural, Focused speech, and Strong filtering, with a tunable detection strictness slider
- **Session review** — after stopping, replay the recording, see average pitch, target/low percentages, and play back individual spoken lines
- **Responsive layout** — works on mobile

## Usage

Because the app uses `getUserMedia`, browsers require a secure context (HTTPS or localhost). The easiest way to run it locally:

```bash
# Python
python -m http.server 8766

# Node (npx)
npx serve .
```

Then open `http://localhost:8766` in your browser and click **Start mic**.

### Controls

| Control | Purpose |
|---|---|
| Low alert below | Pitch below this triggers an alert sound |
| Target starts at | Pitch at or above this counts as target range |
| High alert above | Upper boundary of the target band |
| Minimum volume | Readings below this dB level are treated as silence |
| Reward after | Seconds of on-target speech before a reward sound plays |
| Graph window | How many seconds of history the live graph shows |
| Sound style | Voice clips or simple beeps |
| Input filter | Pre-processing applied before pitch detection |
| Detection strictness | How much clarity the signal needs before a pitch is accepted |

### Calibration

Click **Start wizard** in the Calibration section. The wizard walks you through seven short captures (too soft, good volume, too low, target, too high, non-passing, passing) and automatically sets the sliders based on your voice.

## Privacy

All audio processing happens in your browser. Nothing is sent to any server.

## License

MIT — see [LICENSE](LICENSE).
