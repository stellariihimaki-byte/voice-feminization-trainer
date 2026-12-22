// ── Module dock / detach / drag / resize / collapse ───────────────────────

const STORAGE_KEY = 'vft-modules-v2';

function loadStates() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; } catch { return {}; }
}
function saveStates(s) { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); }

let zTop = 100;
function bringToFront(el) { el.style.zIndex = ++zTop; }

function persistMod(mod) {
  const key = mod.dataset.module;
  const s = loadStates();
  s[key] = {
    detached:  mod.classList.contains('detached'),
    collapsed: mod.classList.contains('collapsed'),
    top:   parseFloat(mod.style.top)   || 80,
    left:  parseFloat(mod.style.left)  || 24,
    width: parseFloat(mod.style.width) || mod.offsetWidth,
    height: mod.classList.contains('collapsed') ? (s[key]?.height || 240) : mod.offsetHeight,
  };
  saveStates(s);
}

function attachDragToBar(mod) {
  const bar = mod.querySelector('.module-bar');
  bar.addEventListener('mousedown', (e) => {
    if (!mod.classList.contains('detached')) return;
    if (e.target.closest('button')) return;
    e.preventDefault();
    bringToFront(mod);

    const startX = e.clientX, startY = e.clientY;
    const origLeft = parseFloat(mod.style.left) || 0;
    const origTop  = parseFloat(mod.style.top)  || 0;

    const onMove = (ev) => {
      mod.style.left = `${Math.max(0, origLeft + ev.clientX - startX)}px`;
      mod.style.top  = `${Math.max(0, origTop  + ev.clientY - startY)}px`;
    };
    const onUp = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      persistMod(mod);
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  });
}

function attachResize(mod) {
  const grip = mod.querySelector('.mod-resize-grip');
  if (!grip) return;
  grip.addEventListener('mousedown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX, startY = e.clientY;
    const origW = mod.offsetWidth, origH = mod.offsetHeight;

    const onMove = (ev) => {
      mod.style.width  = `${Math.max(280, origW + ev.clientX - startX)}px`;
      mod.style.height = `${Math.max(60,  origH + ev.clientY - startY)}px`;
      if (mod.id === 'mod-graph') drawGraph();
    };
    const onUp = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      persistMod(mod);
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  });
}

function detachModule(mod) {
  const rect = mod.getBoundingClientRect();
  const s = loadStates();
  const saved = s[mod.dataset.module] || {};

  mod.classList.add('detached');

  // Position: use saved position if it exists, otherwise snap to current screen position
  mod.style.top   = `${saved.top  ?? Math.max(8, rect.top  + window.scrollY)}px`;
  mod.style.left  = `${saved.left ?? Math.max(8, rect.left + window.scrollX)}px`;
  mod.style.width = `${saved.width ?? Math.max(380, rect.width)}px`;
  if (saved.height && !mod.classList.contains('collapsed')) {
    mod.style.height = `${saved.height}px`;
  }

  bringToFront(mod);

  // Swap detach button to a dock button
  const detachBtn = mod.querySelector('.mod-detach');
  detachBtn.textContent = '⤡';
  detachBtn.title = 'Dock back';

  // Move out of stack into app root so it isn't clipped
  document.querySelector('.app').appendChild(mod);

  persistMod(mod);
}

function dockModule(mod) {
  mod.classList.remove('detached');
  mod.style.top = mod.style.left = mod.style.width = mod.style.height = mod.style.zIndex = '';

  const detachBtn = mod.querySelector('.mod-detach');
  detachBtn.textContent = '⤢';
  detachBtn.title = 'Detach';

  // Put back into the stack in the original DOM order
  const stack = document.getElementById('moduleStack');
  const order = ['mod-header','mod-graph','mod-controls','mod-calibration','mod-review'];
  const myIdx = order.indexOf(mod.id);

  let inserted = false;
  for (const child of [...stack.children]) {
    const childIdx = order.indexOf(child.id);
    if (childIdx > myIdx) {
      stack.insertBefore(mod, child);
      inserted = true;
      break;
    }
  }
  if (!inserted) stack.appendChild(mod);

  persistMod(mod);
  if (mod.id === 'mod-graph') drawGraph();
}

function initModules() {
  const states = loadStates();

  document.querySelectorAll('.module').forEach((mod) => {
    const key = mod.dataset.module;
    const saved = states[key] || {};

    // Restore collapsed state before anything moves
    if (saved.collapsed) {
      mod.classList.add('collapsed');
      const cb = mod.querySelector('.mod-collapse');
      if (cb) cb.textContent = '+';
    }

    // Collapse button
    const collapseBtn = mod.querySelector('.mod-collapse');
    if (collapseBtn) {
      collapseBtn.addEventListener('click', () => {
        const isCollapsing = !mod.classList.contains('collapsed');
        mod.classList.toggle('collapsed');
        collapseBtn.textContent = isCollapsing ? '+' : '−';
        persistMod(mod);
      });
    }

    // Detach / dock button
    const detachBtn = mod.querySelector('.mod-detach');
    if (detachBtn) {
      detachBtn.addEventListener('click', () => {
        if (mod.classList.contains('detached')) {
          dockModule(mod);
        } else {
          detachModule(mod);
        }
      });

      // Restore detached state from previous session
      if (saved.detached) {
        detachModule(mod);
      }
    }

    attachDragToBar(mod);
    attachResize(mod);

    // Bring to front on any click
    mod.addEventListener('mousedown', () => {
      if (mod.classList.contains('detached')) bringToFront(mod);
    });
  });
}

initModules();

// ── App wiring ─────────────────────────────────────────────────────────────

const startButton = document.querySelector('#startButton');
const pitchValue = document.querySelector('#pitchValue');
const volumeValue = document.querySelector('#volumeValue');
const statusValue = document.querySelector('#statusValue');
const message = document.querySelector('#message');
const pitchMarker = document.querySelector('#pitchMarker');
const liveGraph = document.querySelector('#liveGraph');
const graphWindowLabel = document.querySelector('#graphWindowLabel');
const popoutGraph = document.querySelector('#popoutGraph');
const playback = document.querySelector('#playback');
const reviewStatus = document.querySelector('#reviewStatus');
const summary = document.querySelector('#summary');
const lineReview = document.querySelector('#lineReview');
const startCalibration = document.querySelector('#startCalibration');
const calibrationPanel = document.querySelector('#calibrationPanel');
const calibrationStep = document.querySelector('#calibrationStep');
const calibrationPrompt = document.querySelector('#calibrationPrompt');
const calibrationHint = document.querySelector('#calibrationHint');
const calibrationTimer = document.querySelector('#calibrationTimer');
const captureCalibration = document.querySelector('#captureCalibration');
const cancelCalibration = document.querySelector('#cancelCalibration');
const calibrationResults = document.querySelector('#calibrationResults');

const lowThreshold = document.querySelector('#lowThreshold');
const targetThreshold = document.querySelector('#targetThreshold');
const highThreshold = document.querySelector('#highThreshold');
const volumeThreshold = document.querySelector('#volumeThreshold');
const rewardSeconds = document.querySelector('#rewardSeconds');
const graphWindowSeconds = document.querySelector('#graphWindowSeconds');
const lowOutput = document.querySelector('#lowOutput');
const targetOutput = document.querySelector('#targetOutput');
const highOutput = document.querySelector('#highOutput');
const volumeOutput = document.querySelector('#volumeOutput');
const rewardOutput = document.querySelector('#rewardOutput');
const graphWindowOutput = document.querySelector('#graphWindowOutput');
const alertSound = document.querySelector('#alertSound');
const rewardSound = document.querySelector('#rewardSound');
const soundMode = document.querySelector('#soundMode');
const soundModeOutput = document.querySelector('#soundModeOutput');
const filterPreset = document.querySelector('#filterPreset');
const filterPresetOutput = document.querySelector('#filterPresetOutput');
const detectionStrictness = document.querySelector('#detectionStrictness');
const strictnessOutput = document.querySelector('#strictnessOutput');
const praiseAudio = new Audio('assets/goodGirl.mp3');
praiseAudio.preload = 'auto';
praiseAudio.volume = 1;
const alertAudio = new Audio('assets/badGirl.mp3');
alertAudio.preload = 'auto';
alertAudio.volume = 1;

const evePraiseSources = [
  'assets/HelloLove.ogg',
  'assets/OohLala.ogg',
  'assets/StayRightThereLove.ogg',
  'assets/thatsIt.ogg',
  'assets/ThatWasHot.ogg',
  'assets/YesYes.ogg',
];
const eveAlertSources = [
  'assets/Evelynn_Ban.ogg',
  'assets/ThoughtYoudLastLonger.ogg',
  'assets/NaughtyNaughtyLashing.ogg',
];

// Pre-load one Audio object per Eve clip so they're ready instantly
const evePraiseAudios = evePraiseSources.map((src) => {
  const a = new Audio(src);
  a.preload = 'auto';
  return a;
});
const eveAlertAudios = eveAlertSources.map((src) => {
  const a = new Audio(src);
  a.preload = 'auto';
  return a;
});

let lastEvePraiseIndex = -1;
let lastEveAlertIndex = -1;

function pickRandom(audios, lastIndex) {
  if (audios.length === 1) return 0;
  let index;
  do { index = Math.floor(Math.random() * audios.length); } while (index === lastIndex);
  return index;
}

let audioContext;
let analyser;
let source;
let analysisGain;
let highpassFilter;
let lowpassFilter;
let compressor;
let recordingGain;
let recordingDestination;
let timeData;
let lastAlertAt = 0;
let lastRewardAt = 0;
let targetStartedAt = null;
let safeSpeechMs = 0;
let lastSafeSpeechAt = null;
let safeSpeechRewardCount = 0;
let lowPitchStartedAt = null;
let running = false;

// Smoothing: keep a short ring buffer of recent raw pitch readings for median filter
const pitchSmoothWindow = 7;
const pitchHistory = [];

// Rolling average for reward logic: track pitch over the last N ms
const rewardWindowMs = 2500;
const rewardPitchHistory = []; // { time, pitch }

// Sentence-end reward: queue a reward to fire after the next silence gap
let pendingReward = false;
let lastVoicedAt = 0;
let sessionStartedAt = 0;
let samples = [];
let mediaRecorder;
let recordedChunks = [];
let playbackUrl;
let currentLine = null;
let lineStopTimer;
let analysisTimer;
let graphWindow;
let graphWindowCanvas;
let graphWindowContext;
let calibration = null;

const minPitch = 80;
const maxPitch = 320;
const silenceGapMs = 900;
const linePlaybackTailSeconds = 0.65;
const recordingBoost = 1.7;
const analysisIntervalMs = 80;
const lowPitchGraceMs = 280;
const calibrationCaptureSeconds = 4;
const calibrationSteps = [
  {
    key: 'tooSoft',
    title: 'Speak too softly.',
    hint: 'Use the quietest voice that you do not want the app to count as practice.',
    needsPitch: false,
  },
  {
    key: 'goodVolume',
    title: 'Speak at a good practice volume.',
    hint: 'Use the volume you want the app to accept during normal training.',
    needsPitch: false,
  },
  {
    key: 'tooLowPitch',
    title: 'Speak at a pitch that feels too low.',
    hint: 'Use a steady phrase or vowel in the range you want the app to warn about.',
    needsPitch: true,
  },
  {
    key: 'targetPitch',
    title: 'Speak at your target pitch.',
    hint: 'Use the pitch you want the app to treat as successful practice.',
    needsPitch: true,
  },
  {
    key: 'tooHighPitch',
    title: 'Speak at a pitch that feels too high.',
    hint: 'Use the high range you want the graph to mark as overshooting.',
    needsPitch: true,
  },
  {
    key: 'nonPassing',
    title: 'Speak in your non-passing voice.',
    hint: 'Use a natural baseline sample so the app can understand the contrast.',
    needsPitch: true,
  },
  {
    key: 'passing',
    title: 'Speak in your passing voice.',
    hint: 'Use the voice you want to reinforce during training.',
    needsPitch: true,
  },
];
const filterPresets = {
  natural: {
    label: 'Natural',
    highpass: 55,
    lowpass: 5200,
    compressorThreshold: -26,
    compressorRatio: 2.5,
    analysisGain: 1.1,
  },
  focused: {
    label: 'Focused speech',
    highpass: 85,
    lowpass: 3800,
    compressorThreshold: -32,
    compressorRatio: 5,
    analysisGain: 1.35,
  },
  strong: {
    label: 'Strong filtering',
    highpass: 115,
    lowpass: 3000,
    compressorThreshold: -38,
    compressorRatio: 8,
    analysisGain: 1.65,
  },
};
const strictnessPresets = [
  { label: 'Loose', rmsFloor: 0.006, correlation: 0.82 },
  { label: 'Relaxed', rmsFloor: 0.008, correlation: 0.85 },
  { label: 'Balanced', rmsFloor: 0.01, correlation: 0.88 },
  { label: 'Focused', rmsFloor: 0.013, correlation: 0.91 },
  { label: 'Strict', rmsFloor: 0.016, correlation: 0.93 },
];
const graphContext = liveGraph.getContext('2d');

function syncOutputs() {
  lowOutput.value = lowThreshold.value;
  targetOutput.value = targetThreshold.value;
  highOutput.value = highThreshold.value;
  volumeOutput.value = volumeThreshold.value;
  rewardOutput.value = rewardSeconds.value;
  graphWindowOutput.value = graphWindowSeconds.value;
  graphWindowLabel.textContent = `last ${graphWindowSeconds.value} seconds`;
  soundModeOutput.textContent = soundMode.selectedOptions[0].textContent;
  filterPresetOutput.textContent = filterPresets[filterPreset.value].label;
  strictnessOutput.textContent = strictnessPresets[Number(detectionStrictness.value)].label;
  applyFilterPreset();
  drawGraph();
}

[lowThreshold, targetThreshold, highThreshold, volumeThreshold, rewardSeconds, graphWindowSeconds, soundMode, filterPreset, detectionStrictness].forEach((input) => {
  input.addEventListener('input', syncOutputs);
  input.addEventListener('change', syncOutputs);
});
syncOutputs();

startButton.addEventListener('click', async () => {
  if (running) {
    stop();
    return;
  }

  try {
    await start();
  } catch (error) {
    message.textContent = `Microphone unavailable: ${error.message}`;
  }
});

lineReview.addEventListener('click', (event) => {
  const button = event.target.closest('[data-play-line]');
  if (!button || !playback.src) return;

  const start = Number(button.dataset.start);
  const end = Number(button.dataset.end);
  playback.currentTime = start;
  playback.play();
  clearTimeout(lineStopTimer);
  lineStopTimer = setTimeout(() => playback.pause(), Math.max(250, (end - start) * 1000));
});

popoutGraph.addEventListener('click', openGraphWindow);
startCalibration.addEventListener('click', startCalibrationWizard);
captureCalibration.addEventListener('click', captureCalibrationSample);
cancelCalibration.addEventListener('click', cancelCalibrationWizard);

async function start() {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    },
  });

  audioContext = new AudioContext();
  analyser = audioContext.createAnalyser();
  analyser.fftSize = 4096;
  timeData = new Float32Array(analyser.fftSize);
  source = audioContext.createMediaStreamSource(stream);
  analysisGain = audioContext.createGain();
  highpassFilter = audioContext.createBiquadFilter();
  highpassFilter.type = 'highpass';
  highpassFilter.Q.value = 0.7;
  lowpassFilter = audioContext.createBiquadFilter();
  lowpassFilter.type = 'lowpass';
  lowpassFilter.Q.value = 0.7;
  compressor = audioContext.createDynamicsCompressor();
  compressor.knee.value = 24;
  compressor.attack.value = 0.004;
  compressor.release.value = 0.16;
  recordingGain = audioContext.createGain();
  recordingGain.gain.value = recordingBoost;
  recordingDestination = audioContext.createMediaStreamDestination();
  applyFilterPreset();

  source.connect(analysisGain).connect(analyser);
  source
    .connect(highpassFilter)
    .connect(lowpassFilter)
    .connect(compressor)
    .connect(recordingGain);
  recordingGain.connect(recordingDestination);

  mediaRecorder = new MediaRecorder(recordingDestination.stream);
  recordedChunks = [];
  mediaRecorder.addEventListener('dataavailable', (event) => {
    if (event.data.size > 0) recordedChunks.push(event.data);
  });
  mediaRecorder.start();

  running = true;
  sessionStartedAt = performance.now();
  samples = [];
  currentLine = null;
  pitchHistory.length = 0;
  rewardPitchHistory.length = 0;
  pendingReward = false;
  lastVoicedAt = 0;
  resetSafeSpeechProgress();
  lowPitchStartedAt = null;
  clearReview();
  startButton.textContent = 'Stop mic';
  message.textContent = 'Listening. Use a steady vowel or phrase for the most stable pitch reading.';
  drawGraph();
  scheduleTick();
}

function stop() {
  running = false;
  clearTimeout(analysisTimer);
  startButton.textContent = 'Start mic';
  statusValue.textContent = 'Idle';
  message.textContent = 'Stopped.';
  targetStartedAt = null;
  pitchHistory.length = 0;
  rewardPitchHistory.length = 0;
  pendingReward = false;
  resetSafeSpeechProgress();
  lowPitchStartedAt = null;
  cancelCalibrationWizard();
  finishCurrentLine(performance.now());

  if (mediaRecorder?.state === 'recording') {
    mediaRecorder.addEventListener('stop', showReview, { once: true });
    mediaRecorder.stop();
  } else {
    showReview();
  }

  if (source?.mediaStream) {
    source.mediaStream.getTracks().forEach((track) => track.stop());
  }
  audioContext?.close();
}

function scheduleTick() {
  clearTimeout(analysisTimer);
  analysisTimer = setTimeout(tick, analysisIntervalMs);
}

function tick() {
  if (!running) return;
  const now = performance.now();

  analyser.getFloatTimeDomainData(timeData);
  const rms = getRms(timeData);
  const db = 20 * Math.log10(Math.max(rms, 0.00001));
  const rawPitch = autoCorrelate(timeData, audioContext.sampleRate);
  const minDb = Number(volumeThreshold.value);
  const audible = db >= minDb;

  // Median smoothing: push raw reading into history (null counts as silence)
  if (rawPitch !== null) {
    pitchHistory.push(rawPitch);
  } else {
    pitchHistory.push(null);
  }
  if (pitchHistory.length > pitchSmoothWindow) pitchHistory.shift();

  // Compute smoothed pitch from median of voiced readings in the window
  const voicedInWindow = pitchHistory.filter((p) => p !== null);
  const pitch = (audible && voicedInWindow.length >= Math.ceil(pitchSmoothWindow / 2))
    ? median(voicedInWindow)
    : null;

  const validPitch = pitch !== null;

  volumeValue.textContent = `${Math.round(db)} dB`;

  const sample = addSample(now, validPitch ? pitch : null, db);
  addCalibrationSample(sample);
  drawGraph();

  if (!validPitch) {
    pitchValue.textContent = '-- Hz';
    targetStartedAt = null;
    lowPitchStartedAt = null;

    // Fire pending sentence-end reward on silence
    if (pendingReward && now - lastVoicedAt > silenceGapMs) {
      pendingReward = false;
      if (rewardSound.checked && now - lastRewardAt > 900) {
        playReward();
        lastRewardAt = now;
      }
    }

    if (db < minDb) {
      statusValue.textContent = 'Too quiet';
      lastSafeSpeechAt = null;
    } else {
      addSafeSpeechProgress(now);
      statusValue.textContent = `Clear ${Math.floor(safeSpeechMs / 1000)}s`;
    }
  } else {
    lastVoicedAt = now;
    updateFeedback(pitch, db, now);
  }

  scheduleTick();
}

function updateFeedback(pitch, db, now) {
  const roundedPitch = Math.round(pitch);
  const lowHz = Number(lowThreshold.value);
  const targetHz = Number(targetThreshold.value);
  const highHz = Number(highThreshold.value);

  pitchValue.textContent = `${roundedPitch} Hz`;
  pitchMarker.style.left = `${clamp(((pitch - minPitch) / (maxPitch - minPitch)) * 100, 0, 100)}%`;

  // Update rolling pitch history for reward averaging
  rewardPitchHistory.push({ time: now, pitch });
  // Trim entries older than the reward window
  while (rewardPitchHistory.length > 0 && now - rewardPitchHistory[0].time > rewardWindowMs) {
    rewardPitchHistory.shift();
  }

  // Rolling average over the window
  const rollingAvg = rewardPitchHistory.length > 0
    ? rewardPitchHistory.reduce((sum, s) => sum + s.pitch, 0) / rewardPitchHistory.length
    : pitch;

  if (pitch < lowHz) {
    if (lowPitchStartedAt === null) lowPitchStartedAt = now;
    const confirmedLowPitch = now - lowPitchStartedAt >= lowPitchGraceMs;

    statusValue.textContent = confirmedLowPitch ? 'Low range' : 'Checking';
    targetStartedAt = null;
    lastSafeSpeechAt = null;

    if (!confirmedLowPitch) return;

    // Only reset safe speech if the rolling average is also low (genuine drop, not a spike)
    if (rollingAvg < lowHz) {
      resetSafeSpeechProgress();
      pendingReward = false;
    }

    if (alertSound.checked && now - lastAlertAt > 1800) {
      playLowAlert();
      lastAlertAt = now;
    }
    return;
  }

  lowPitchStartedAt = null;
  addSafeSpeechProgress(now, rollingAvg, targetHz);

  if (pitch >= targetHz) {
    if (targetStartedAt === null) targetStartedAt = now;
    const safeSeconds = Math.floor(safeSpeechMs / 1000);
    statusValue.textContent = `Target ${safeSeconds}s`;
    return;
  }

  statusValue.textContent = `Clear ${Math.floor(safeSpeechMs / 1000)}s`;
  targetStartedAt = null;
}

function addSafeSpeechProgress(now, rollingAvg, targetHz) {
  const rewardMs = Number(rewardSeconds.value) * 1000;
  if (lastSafeSpeechAt !== null) {
    safeSpeechMs += Math.min(now - lastSafeSpeechAt, 250);
  }
  lastSafeSpeechAt = now;

  // Queue a reward only when the rolling average has been in target range long enough
  const nextRewardAt = (safeSpeechRewardCount + 1) * rewardMs;
  if (rewardSound.checked && safeSpeechMs >= nextRewardAt && rollingAvg >= targetHz) {
    // Don't play immediately — set a flag and fire it at sentence end (silence gap)
    pendingReward = true;
    safeSpeechRewardCount += 1;
  }
}

function resetSafeSpeechProgress() {
  safeSpeechMs = 0;
  lastSafeSpeechAt = null;
  safeSpeechRewardCount = 0;
  rewardPitchHistory.length = 0;
}

function applyFilterPreset() {
  if (!audioContext || !highpassFilter || !lowpassFilter || !compressor || !analysisGain) return;

  const preset = filterPresets[filterPreset.value];
  const now = audioContext.currentTime;
  highpassFilter.frequency.setTargetAtTime(preset.highpass, now, 0.02);
  lowpassFilter.frequency.setTargetAtTime(preset.lowpass, now, 0.02);
  compressor.threshold.setTargetAtTime(preset.compressorThreshold, now, 0.02);
  compressor.ratio.setTargetAtTime(preset.compressorRatio, now, 0.02);
  analysisGain.gain.setTargetAtTime(preset.analysisGain, now, 0.02);
}

function addSample(now, pitch, db) {
  const lowHz = Number(lowThreshold.value);
  const targetHz = Number(targetThreshold.value);
  const highHz = Number(highThreshold.value);
  const sample = {
    time: now - sessionStartedAt,
    pitch,
    db,
    range:
      pitch === null
        ? 'silent'
        : pitch < lowHz
          ? 'low'
          : pitch > highHz
            ? 'high'
            : pitch >= targetHz
              ? 'target'
              : 'middle',
  };

  samples.push(sample);
  if (samples.length > 9000) samples = samples.slice(-9000);
  updateLineSegments(sample, now);
  return sample;
}

function updateLineSegments(sample, now) {
  if (sample.pitch === null) {
    if (currentLine && now - currentLine.lastVoicedAt > silenceGapMs) {
      finishCurrentLine(now);
    }
    return;
  }

  if (!currentLine) {
    currentLine = {
      start: sample.time,
      end: sample.time,
      lastVoicedAt: now,
      samples: [],
    };
  }

  currentLine.end = sample.time;
  currentLine.lastVoicedAt = now;
  currentLine.samples.push(sample);
}

function finishCurrentLine() {
  if (!currentLine) return;
  currentLine = null;
}

function drawGraph() {
  drawPitchGraph(liveGraph, graphContext);
  drawPopupGraph();
}

function drawPitchGraph(canvas, context) {
  const width = canvas.width;
  const height = canvas.height;
  const lowHz = Number(lowThreshold.value);
  const targetHz = Number(targetThreshold.value);
  const highHz = Number(highThreshold.value);
  const graphSeconds = Number(graphWindowSeconds.value);
  const now = samples.at(-1)?.time ?? 0;
  const windowStart = Math.max(0, now - graphSeconds * 1000);

  context.clearRect(0, 0, width, height);
  context.fillStyle = getCss('--panel');
  context.fillRect(0, 0, width, height);

  drawHorizontalBand(canvas, context, targetHz, highHz, 'rgba(65, 220, 197, 0.13)');
  drawHorizontalBand(canvas, context, highHz, maxPitch, 'rgba(143, 104, 255, 0.13)');
  drawHorizontalLine(canvas, context, lowHz, getCss('--low'));
  drawHorizontalLine(canvas, context, targetHz, getCss('--target'));
  drawHorizontalLine(canvas, context, highHz, getCss('--high'));

  context.strokeStyle = getCss('--line');
  context.lineWidth = 1;
  for (let i = 1; i < 4; i += 1) {
    const y = (height / 4) * i;
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(width, y);
    context.stroke();
  }

  let previousPoint = null;
  context.lineWidth = 3;

  samples
    .filter((sample) => sample.time >= windowStart)
    .forEach((sample) => {
      if (sample.pitch === null) {
        previousPoint = null;
        return;
      }

      const point = {
        x: timeToX(sample.time, windowStart, now, canvas),
        y: pitchToY(sample.pitch, canvas),
        range: sample.range,
      };

      if (previousPoint) {
        context.strokeStyle = graphColorForRange(point.range);
        context.beginPath();
        context.moveTo(previousPoint.x, previousPoint.y);
        context.lineTo(point.x, point.y);
        context.stroke();
      }
      previousPoint = point;
    });

  drawGraphLabel(canvas, context, `${maxPitch} Hz`, 8, 16);
  drawGraphLabel(canvas, context, `${highHz} Hz high`, 8, pitchToY(highHz, canvas) - 6);
  drawGraphLabel(canvas, context, `${targetHz} Hz target`, 8, pitchToY(targetHz, canvas) - 6);
  drawGraphLabel(canvas, context, `${lowHz} Hz low`, 8, pitchToY(lowHz, canvas) - 6);
  drawGraphLabel(canvas, context, `${minPitch} Hz`, 8, height - 8);
}

function drawHorizontalBand(canvas, context, fromPitch, toPitch, color) {
  const yTop = pitchToY(toPitch, canvas);
  const yBottom = pitchToY(fromPitch, canvas);
  context.fillStyle = color;
  context.fillRect(0, yTop, canvas.width, yBottom - yTop);
}

function drawHorizontalLine(canvas, context, pitch, color) {
  const y = pitchToY(pitch, canvas);
  context.strokeStyle = color;
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(0, y);
  context.lineTo(canvas.width, y);
  context.stroke();
}

function drawGraphLabel(canvas, context, text, x, y) {
  context.fillStyle = getCss('--muted');
  context.font = '12px Segoe UI, system-ui, sans-serif';
  context.fillText(text, x, clamp(y, 14, canvas.height - 8));
}

function graphColorForRange(range) {
  if (range === 'low') return getCss('--low');
  if (range === 'target') return getCss('--target');
  if (range === 'high') return getCss('--high');
  return getCss('--accent');
}

function timeToX(time, windowStart, now, canvas = liveGraph) {
  const graphSeconds = Number(graphWindowSeconds.value);
  const windowMs = Math.max(graphSeconds * 1000, now - windowStart);
  return ((time - windowStart) / windowMs) * canvas.width;
}

function pitchToY(pitch, canvas = liveGraph) {
  return canvas.height - clamp((pitch - minPitch) / (maxPitch - minPitch), 0, 1) * canvas.height;
}

function openGraphWindow() {
  graphWindow = window.open('', 'voiceTrainerGraph', 'width=520,height=260,resizable=yes');
  if (!graphWindow) {
    message.textContent = 'The graph window was blocked by the browser.';
    return;
  }

  graphWindow.document.body.innerHTML = `
    <style>
      :root {
        --panel: #170a20;
        --muted: #cdb8d7;
        --line: rgba(230, 195, 255, 0.24);
        --accent: #e64fab;
        --low: #d84b72;
        --target: #41dcc5;
        --high: #8f68ff;
      }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        min-height: 100vh;
        overflow: hidden;
        background: #0e0614;
        color: #fbf4ff;
        font: 13px Segoe UI, system-ui, sans-serif;
      }
      header {
        height: 34px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 10px;
        border-bottom: 1px solid var(--line);
        background: linear-gradient(90deg, #21142d, #35194b);
      }
      canvas {
        display: block;
        width: 100vw;
        height: calc(100vh - 34px);
      }
    </style>
    <header><strong>Voice graph</strong><span id="popupGraphLabel">last ${graphWindowSeconds.value}s</span></header>
    <canvas id="popupGraph" width="520" height="226"></canvas>
  `;
  graphWindow.document.title = 'Voice graph';
  graphWindowCanvas = graphWindow.document.querySelector('#popupGraph');
  graphWindowContext = graphWindowCanvas.getContext('2d');
  graphWindow.addEventListener('resize', sizeGraphWindowCanvas);
  graphWindow.addEventListener('beforeunload', () => {
    graphWindow = null;
    graphWindowCanvas = null;
    graphWindowContext = null;
  });
  sizeGraphWindowCanvas();
  drawPopupGraph();
}

function sizeGraphWindowCanvas() {
  if (!graphWindowCanvas || graphWindow?.closed) return;
  graphWindowCanvas.width = Math.max(320, graphWindow.innerWidth);
  graphWindowCanvas.height = Math.max(160, graphWindow.innerHeight - 34);
}

function drawPopupGraph() {
  if (!graphWindow || graphWindow.closed || !graphWindowCanvas || !graphWindowContext) return;
  const label = graphWindow.document.querySelector('#popupGraphLabel');
  if (label) label.textContent = `last ${graphWindowSeconds.value}s`;
  sizeGraphWindowCanvas();
  drawPitchGraph(graphWindowCanvas, graphWindowContext);
}

async function startCalibrationWizard() {
  if (!running) {
    try {
      await start();
    } catch (error) {
      message.textContent = `Microphone unavailable: ${error.message}`;
      return;
    }
  }

  calibration = {
    stepIndex: 0,
    capturing: false,
    captureStartedAt: 0,
    samples: [],
    timer: null,
    results: {},
  };
  calibrationPanel.hidden = false;
  calibrationResults.innerHTML = '';
  startCalibration.disabled = true;
  showCalibrationStep();
  message.textContent = 'Calibration started. Capture each requested sample when ready.';
}

function showCalibrationStep() {
  if (!calibration) return;
  const step = calibrationSteps[calibration.stepIndex];
  calibrationStep.textContent = `Step ${calibration.stepIndex + 1} of ${calibrationSteps.length}`;
  calibrationPrompt.textContent = step.title;
  calibrationHint.textContent = step.hint;
  calibrationTimer.textContent = `${calibrationCaptureSeconds}s`;
  captureCalibration.disabled = false;
  captureCalibration.textContent = 'Capture sample';
}

function captureCalibrationSample() {
  if (!calibration || calibration.capturing) return;

  calibration.capturing = true;
  calibration.captureStartedAt = performance.now();
  calibration.samples = [];
  captureCalibration.disabled = true;
  captureCalibration.textContent = 'Capturing...';

  calibration.timer = setInterval(() => {
    if (!calibration) return;
    const elapsed = (performance.now() - calibration.captureStartedAt) / 1000;
    const remaining = Math.max(0, Math.ceil(calibrationCaptureSeconds - elapsed));
    calibrationTimer.textContent = `${remaining}s`;

    if (elapsed >= calibrationCaptureSeconds) {
      finishCalibrationCapture();
    }
  }, 100);
}

function addCalibrationSample(sample) {
  if (!calibration?.capturing) return;
  calibration.samples.push(sample);
}

function finishCalibrationCapture() {
  if (!calibration) return;
  clearInterval(calibration.timer);

  const step = calibrationSteps[calibration.stepIndex];
  const voiced = calibration.samples.filter((sample) => sample.pitch !== null);
  const audible = calibration.samples.filter((sample) => Number.isFinite(sample.db));

  if (step.needsPitch && voiced.length < 8) {
    calibration.capturing = false;
    calibrationTimer.textContent = 'retry';
    captureCalibration.disabled = false;
    captureCalibration.textContent = 'Capture again';
    calibrationHint.textContent = 'Not enough stable pitch was detected. Try a steady vowel or short phrase.';
    return;
  }

  if (!audible.length) {
    calibration.capturing = false;
    calibrationTimer.textContent = 'retry';
    captureCalibration.disabled = false;
    captureCalibration.textContent = 'Capture again';
    calibrationHint.textContent = 'No usable audio level was detected. Try again a little closer to the mic.';
    return;
  }

  calibration.results[step.key] = {
    pitch: voiced.length ? median(voiced.map((sample) => sample.pitch)) : null,
    db: median(audible.map((sample) => sample.db)),
  };

  calibration.stepIndex += 1;
  calibration.capturing = false;

  if (calibration.stepIndex >= calibrationSteps.length) {
    finishCalibrationWizard();
  } else {
    showCalibrationStep();
  }
}

function finishCalibrationWizard() {
  const settings = settingsFromCalibration(calibration.results);
  lowThreshold.value = settings.lowHz;
  targetThreshold.value = settings.targetHz;
  highThreshold.value = settings.highHz;
  volumeThreshold.value = settings.minDb;
  detectionStrictness.value = settings.strictness;
  syncOutputs();
  drawGraph();

  calibrationPanel.hidden = true;
  startCalibration.disabled = false;
  calibrationResults.innerHTML = [
    statCard('Low alert', `${settings.lowHz} Hz`),
    statCard('Target', `${settings.targetHz} Hz`),
    statCard('High alert', `${settings.highHz} Hz`),
    statCard('Min volume', `${settings.minDb} dB`),
    statCard('Detection', strictnessPresets[settings.strictness].label),
  ].join('');
  message.textContent = 'Calibration complete. The sliders were updated from your voice samples.';
  calibration = null;
}

function settingsFromCalibration(results) {
  const lowPitch = results.tooLowPitch.pitch ?? results.nonPassing.pitch ?? Number(lowThreshold.value);
  const targetPitch = results.targetPitch.pitch ?? results.passing.pitch ?? Number(targetThreshold.value);
  const highPitch = results.tooHighPitch.pitch ?? Number(highThreshold.value);
  const passingPitch = results.passing.pitch ?? targetPitch;
  const nonPassingPitch = results.nonPassing.pitch ?? lowPitch;
  const goodVolume = results.goodVolume.db ?? Number(volumeThreshold.value) + 10;
  const tooSoftVolume = results.tooSoft.db ?? Number(volumeThreshold.value);
  const pitchGap = Math.max(10, passingPitch - nonPassingPitch);
  const lowHz = Math.round(clamp((lowPitch + targetPitch) / 2, 90, 220));
  const targetHz = Math.round(clamp(Math.max(targetPitch - 5, nonPassingPitch + pitchGap * 0.6), 120, 260));
  const highHz = Math.round(clamp(Math.max((targetPitch + highPitch) / 2, targetHz + 15), 160, 320));

  return {
    lowHz,
    targetHz,
    highHz,
    minDb: Math.round(clamp((tooSoftVolume + goodVolume) / 2, -70, -25)),
    strictness: pitchGap < 18 ? 3 : 2,
  };
}

function cancelCalibrationWizard() {
  if (!calibration) return;
  clearInterval(calibration.timer);
  calibration = null;
  calibrationPanel.hidden = true;
  startCalibration.disabled = false;
  captureCalibration.disabled = false;
  calibrationTimer.textContent = `${calibrationCaptureSeconds}s`;
}

function showReview() {
  const voiced = samples.filter((sample) => sample.pitch !== null);
  const lines = buildLines(samples);
  const durationSeconds = samples.at(-1) ? samples.at(-1).time / 1000 : 0;

  if (playbackUrl) URL.revokeObjectURL(playbackUrl);
  if (recordedChunks.length > 0) {
    playbackUrl = URL.createObjectURL(new Blob(recordedChunks, { type: mediaRecorder?.mimeType || 'audio/webm' }));
    playback.src = playbackUrl;
  }

  reviewStatus.textContent = `${formatSeconds(durationSeconds)} recorded`;
  summary.innerHTML = [
    statCard('Avg pitch', voiced.length ? `${Math.round(average(voiced.map((sample) => sample.pitch)))} Hz` : '--'),
    statCard('Target time', `${percent(samples, 'target')}%`),
    statCard('Low time', `${percent(samples, 'low')}%`),
    statCard('Lines', String(lines.length)),
  ].join('');

  lineReview.innerHTML =
    lines.length > 0
      ? lines.map((line, index) => lineRow(line, index)).join('')
      : '<tr><td colspan="6">No clear spoken lines detected.</td></tr>';
}

function clearReview() {
  reviewStatus.textContent = 'Recording current session';
  summary.innerHTML = '';
  lineReview.innerHTML = '<tr><td colspan="6">Session in progress.</td></tr>';
  playback.removeAttribute('src');
}

function buildLines(sessionSamples) {
  const lines = [];
  let line = null;

  sessionSamples.forEach((sample) => {
    if (sample.pitch === null) {
      if (line && sample.time - line.end > silenceGapMs) {
        lines.push(line);
        line = null;
      }
      return;
    }

    if (!line) line = { start: sample.time, end: sample.time, samples: [] };
    line.end = sample.time;
    line.samples.push(sample);
  });

  if (line) lines.push(line);
  return lines.filter((line) => line.end - line.start > 350);
}

function lineRow(line, index) {
  const avgPitch = Math.round(average(line.samples.map((sample) => sample.pitch)));
  const start = formatSeconds(line.start / 1000);
  const end = formatSeconds((line.end / 1000) + linePlaybackTailSeconds);
  return `<tr>
    <td>${index + 1}</td>
    <td>${start} - ${end}</td>
    <td>${avgPitch} Hz</td>
    <td>${percent(line.samples, 'target')}%</td>
    <td>${percent(line.samples, 'low')}%</td>
    <td><button class="secondary" type="button" data-play-line data-start="${line.start / 1000}" data-end="${(line.end / 1000) + linePlaybackTailSeconds}">Play</button></td>
  </tr>`;
}

function statCard(label, value) {
  return `<div><span>${label}</span><strong>${value}</strong></div>`;
}

function average(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}

function percent(items, range) {
  if (!items.length) return 0;
  return Math.round((items.filter((item) => item.range === range).length / items.length) * 100);
}

function formatSeconds(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remaining = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remaining}`;
}

function getCss(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function getRms(buffer) {
  let sum = 0;
  for (let i = 0; i < buffer.length; i += 1) {
    sum += buffer[i] * buffer[i];
  }
  return Math.sqrt(sum / buffer.length);
}

function autoCorrelate(buffer, sampleRate) {
  const rms = getRms(buffer);
  const strictness = strictnessPresets[Number(detectionStrictness.value)];
  if (rms < strictness.rmsFloor) return null;

  let bestOffset = -1;
  let bestCorrelation = 0;
  const correlations = new Array(buffer.length).fill(0);
  const minOffset = Math.floor(sampleRate / maxPitch);
  const maxOffset = Math.floor(sampleRate / minPitch);

  for (let offset = minOffset; offset <= maxOffset; offset += 1) {
    let correlation = 0;
    for (let i = 0; i < buffer.length - offset; i += 1) {
      correlation += 1 - Math.abs(buffer[i] - buffer[i + offset]);
    }
    correlation /= buffer.length - offset;
    correlations[offset] = correlation;

    if (correlation > bestCorrelation) {
      bestCorrelation = correlation;
      bestOffset = offset;
    }
  }

  if (bestCorrelation < strictness.correlation || bestOffset === -1) return null;

  const previous = correlations[bestOffset - 1] || bestCorrelation;
  const next = correlations[bestOffset + 1] || bestCorrelation;
  const shift = (next - previous) / (2 * (2 * bestCorrelation - next - previous));
  return sampleRate / (bestOffset + shift);
}

function playTone(frequency, duration, type = 'sine', gain = 0.06, delay = 0) {
  if (!audioContext) return;

  const oscillator = audioContext.createOscillator();
  const volume = audioContext.createGain();
  const start = audioContext.currentTime + delay;

  oscillator.type = type;
  oscillator.frequency.value = frequency;
  volume.gain.setValueAtTime(0.0001, start);
  volume.gain.exponentialRampToValueAtTime(gain, start + 0.02);
  volume.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  oscillator.connect(volume);
  volume.connect(audioContext.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.03);
}

function playReward() {
  if (soundMode.value === 'beep') {
    playTone(660, 0.16, 'triangle', 0.18, 0);
    playTone(880, 0.18, 'triangle', 0.18, 0.13);
    playTone(1108, 0.2, 'triangle', 0.16, 0.27);
    return;
  }

  if (soundMode.value === 'eve') {
    const index = pickRandom(evePraiseAudios, lastEvePraiseIndex);
    lastEvePraiseIndex = index;
    const audio = evePraiseAudios[index];
    audio.currentTime = 0;
    audio.play().catch(() => {
      playTone(660, 0.16, 'triangle', 0.18, 0);
      playTone(880, 0.18, 'triangle', 0.18, 0.13);
    });
    return;
  }

  praiseAudio.currentTime = 0;
  praiseAudio.play().catch(() => {
    playTone(660, 0.16, 'triangle', 0.18, 0);
    playTone(880, 0.18, 'triangle', 0.18, 0.13);
    playTone(1108, 0.2, 'triangle', 0.16, 0.27);
  });
}

function playLowAlert() {
  if (soundMode.value === 'beep') {
    playTone(220, 0.14, 'square', 0.11, 0);
    playTone(165, 0.18, 'square', 0.1, 0.18);
    return;
  }

  if (soundMode.value === 'eve') {
    const index = pickRandom(eveAlertAudios, lastEveAlertIndex);
    lastEveAlertIndex = index;
    const audio = eveAlertAudios[index];
    audio.currentTime = 0;
    audio.play().catch(() => {
      playTone(220, 0.14, 'square', 0.11, 0);
      playTone(165, 0.18, 'square', 0.1, 0.18);
    });
    return;
  }

  alertAudio.currentTime = 0;
  alertAudio.play().catch(() => {
    playTone(220, 0.14, 'square', 0.11, 0);
    playTone(165, 0.18, 'square', 0.1, 0.18);
  });
}

function clamp(value, low, high) {
  return Math.min(Math.max(value, low), high);
}
