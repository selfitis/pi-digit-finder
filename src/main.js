import {
  OVERVIEW_LINE_LENGTH,
  findFirstOccurrence,
} from "./search.js";

const fileInput = document.querySelector("#fileInput");
const fileName = document.querySelector("#fileName");
const changeFileButton = document.querySelector("#changeFileButton");
const selectedFileName = document.querySelector("#selectedFileName");
const sequenceInput = document.querySelector("#sequenceInput");
const searchForm = document.querySelector("#searchForm");
const stepTrack = document.querySelector("#stepTrack");
const flowSteps = [...document.querySelectorAll(".flow-step")];
const searchButton = document.querySelector("#searchButton");
const cancelButton = document.querySelector("#cancelButton");
const progressArea = document.querySelector("#progressArea");
const progressLabel = document.querySelector("#progressLabel");
const progressPercent = document.querySelector("#progressPercent");
const searchProgress = document.querySelector("#searchProgress");
const digitsScanned = document.querySelector("#digitsScanned");
const formMessage = document.querySelector("#formMessage");
const searchStatus = document.querySelector("#searchStatus");
const searchTitle = document.querySelector("#searchTitle");
const searchDescription = document.querySelector("#searchDescription");
const foundState = document.querySelector("#foundState");
const foundPosition = document.querySelector("#foundPosition");
const noMatchState = document.querySelector("#noMatchState");
const noMatchText = document.querySelector("#noMatchText");
const openResultButton = document.querySelector("#openResultButton");
const retrySearchButton = document.querySelector("#retrySearchButton");
const resultScreen = document.querySelector("#resultScreen");
const backButton = document.querySelector("#backButton");
const digitMap = document.querySelector("#digitMap");
const resultSequence = document.querySelector("#resultSequence");
const resultFileName = document.querySelector("#resultFileName");
const resultPosition = document.querySelector("#resultPosition");
const matchOutput = document.querySelector("#matchOutput");
const overviewFrame = document.querySelector("#overviewFrame");
const overviewCount = document.querySelector("#overviewCount");
const overviewDescription = document.querySelector("#overviewDescription");
const resultPhase = document.querySelector("#resultPhase");
const copyFeedback = document.querySelector("#copyFeedback");
const copyPositionButton = document.querySelector("#copyPositionButton");
const copySequenceButton = document.querySelector("#copySequenceButton");
const goldenSpiral = document.querySelector("#goldenSpiral");
const spiralStage = document.querySelector("#spiralStage");
const spiralCubes = document.querySelector("#spiralCubes");

const SPIRAL_STEPS = 2;
const SPIRAL_GUIDES = 4;
const GOLDEN_RATIO = (1 + Math.sqrt(5)) / 2;
const SPIRAL_CENTER = 300;
const FIRST_RADIUS = 38;

let activeController;
let currentResult;
let currentFile;
let currentQuery = "";
let animationTimers = [];
let revealTimer;

function formatNumber(number) {
  return new Intl.NumberFormat("en-US").format(number);
}

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} bytes`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[unitIndex]}`;
}

function showMessage(message, type = "") {
  formMessage.textContent = message;
  formMessage.className = `form-message${type ? ` ${type}` : ""}`;
}

function setFlowStep(step) {
  stepTrack.style.transform = `translateX(-${step * (100 / flowSteps.length)}%)`;

  flowSteps.forEach((panel, index) => {
    const isActive = index === step;
    panel.inert = !isActive;
    panel.setAttribute("aria-hidden", String(!isActive));
  });
}

function setSpiralStep(step) {
  const boundedStep = Math.max(0, Math.min(SPIRAL_STEPS, step));
  spiralStage.dataset.step = String(boundedStep);

  const paths = [...goldenSpiral.querySelectorAll(".spiral-arc")];
  paths.forEach((path, index) => {
    path.classList.toggle("is-visible", index < boundedStep);
    path.classList.toggle("is-current", index === boundedStep - 1);
  });
  [...spiralCubes.children].forEach((cube, index) => {
    cube.classList.toggle("is-visible", index < boundedStep);
    cube.classList.toggle("is-current", index === boundedStep - 1);
  });

  spiralStage.setAttribute(
    "aria-label",
    `Golden spiral search progress. ${boundedStep} of ${SPIRAL_STEPS} quarter-turns complete.`,
  );
}

function spiralPoint(angle) {
  const radius = FIRST_RADIUS * GOLDEN_RATIO ** ((2 * angle) / Math.PI);
  return [
    SPIRAL_CENTER + radius * Math.cos(angle),
    SPIRAL_CENTER + radius * Math.sin(angle),
  ];
}

function buildSpiral(svg) {
  const group = svg.querySelector(".spiral-segments");
  group.replaceChildren();
  spiralCubes.replaceChildren();

  for (let step = 0; step < SPIRAL_GUIDES; step += 1) {
    const startAngle = step * Math.PI / 2;
    const commands = [];

    for (let sample = 0; sample <= 36; sample += 1) {
      const angle = startAngle + (sample / 36) * (Math.PI / 2);
      const [x, y] = spiralPoint(angle);
      commands.push(`${sample === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`);
    }

    const guide = document.createElementNS("http://www.w3.org/2000/svg", "path");
    guide.setAttribute("class", "spiral-guide");
    guide.setAttribute("d", commands.join(" "));
    group.append(guide);

    if (step < SPIRAL_STEPS) {
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("class", "spiral-arc");
      path.setAttribute("data-step", String(step + 1));
      path.setAttribute("d", commands.join(" "));
      path.setAttribute("pathLength", "100");
      group.append(path);
    }

    if (step < SPIRAL_STEPS) {
      const [x, y] = spiralPoint((step + 1) * Math.PI / 2);
      const cube = document.createElementNS("http://www.w3.org/2000/svg", "g");
      cube.setAttribute("class", "spiral-cube");
      cube.setAttribute("transform", `translate(${(x - 16).toFixed(2)} ${(y - 15).toFixed(2)})`);
      const motion = document.createElementNS("http://www.w3.org/2000/svg", "g");
      motion.setAttribute("class", "spiral-cube-motion");

      [
        ["cube-top", "M0 8 16 0 32 8 16 16Z"],
        ["cube-left", "M0 8 16 16 16 30 0 22Z"],
        ["cube-right", "M16 16 32 8 32 22 16 30Z"],
      ].forEach(([faceClass, pathData]) => {
        const face = document.createElementNS("http://www.w3.org/2000/svg", "path");
        face.setAttribute("class", faceClass);
        face.setAttribute("d", pathData);
        motion.append(face);
      });

      cube.append(motion);
      spiralCubes.append(cube);
    }
  }
}

function setBusy(isBusy) {
  fileInput.disabled = isBusy;
  sequenceInput.disabled = isBusy;
  searchButton.disabled = isBusy;
  cancelButton.disabled = false;
  cancelButton.hidden = !isBusy;

  if (!isBusy) {
    progressPercent.textContent = "0%";
  }
}

function appendDigitText(parent, text) {
  if (text) parent.append(document.createTextNode(text));
}

function appendLineContent(element, digits, lineStart, matchStart, matchEnd) {
  const lineEnd = lineStart + digits.length;
  const highlightStart = Math.max(lineStart, matchStart);
  const highlightEnd = Math.min(lineEnd, matchEnd);

  if (highlightStart >= highlightEnd) {
    appendDigitText(element, digits);
    return;
  }

  const startOffset = highlightStart - lineStart;
  const endOffset = highlightEnd - lineStart;
  appendDigitText(element, digits.slice(0, startOffset));

  const highlight = document.createElement("span");
  highlight.className = "match-reveal";
  highlight.dataset.text = digits.slice(startOffset, endOffset);
  highlight.textContent = digits.slice(startOffset, endOffset);
  element.append(highlight);

  appendDigitText(element, digits.slice(endOffset));
}

function buildDigitMap(result) {
  digitMap.replaceChildren();
  digitMap.classList.remove("is-zoomed", "is-revealed");
  digitMap.style.transition = "none";
  digitMap.style.transform = "none";
  const matchOffset = result.position - result.contextStart;
  const matchPosition = result.position - 1;
  const matchEnd = matchPosition + result.query.length;
  const matchLine = Math.floor(matchOffset / OVERVIEW_LINE_LENGTH);
  const characterSize = Math.max(6, Math.min(14, window.innerWidth * 0.009));
  const zoom = 4.4;

  digitMap.style.setProperty("--fit-font-size", `${characterSize}px`);
  digitMap.style.setProperty("--zoom-font-size", `${characterSize}px`);

  for (let offset = 0; offset < result.context.length; offset += OVERVIEW_LINE_LENGTH) {
    const digits = result.context.slice(offset, offset + OVERVIEW_LINE_LENGTH);
    const globalStart = result.contextStart + offset - 1;
    const line = document.createElement("div");
    line.className = "digit-line";

    const label = document.createElement("span");
    label.className = "line-label";
    label.textContent = formatNumber(globalStart + 1);
    line.append(label);
    appendLineContent(line, digits, globalStart, matchPosition, matchEnd);

    if (Math.floor(offset / OVERVIEW_LINE_LENGTH) === matchLine) {
      line.classList.add("match-line");
    }

    digitMap.append(line);
  }

  const mapRect = digitMap.getBoundingClientRect();
  const matchParts = digitMap.querySelectorAll(".match-reveal");
  const firstMatchRect = matchParts[0].getBoundingClientRect();
  const lastMatchRect = matchParts[matchParts.length - 1].getBoundingClientRect();
  const mapCenterX = mapRect.left + mapRect.width / 2;
  const mapCenterY = mapRect.top + mapRect.height / 2;
  const matchCenterX = (firstMatchRect.left + lastMatchRect.right) / 2;
  const matchCenterY = (firstMatchRect.top + lastMatchRect.bottom) / 2;
  const fitScale = Math.min(
    1,
    (overviewFrame.clientWidth * 0.92) / mapRect.width,
    (overviewFrame.clientHeight * 0.88) / mapRect.height,
  );
  const targetFontSize = Math.min(31, Math.max(15.4, window.innerWidth * 0.033));
  const zoomScale = Math.min(fitScale * zoom, targetFontSize / characterSize);
  digitMap.style.setProperty("--fit-font-size", `${characterSize * fitScale}px`);
  digitMap.style.setProperty("--zoom-font-size", `${characterSize * zoomScale}px`);
  digitMap.style.setProperty(
    "--pan-x",
    `${-(matchCenterX - mapCenterX) * zoomScale}px`,
  );
  digitMap.style.setProperty(
    "--pan-y",
    `${-(matchCenterY - mapCenterY) * zoomScale}px`,
  );
  digitMap.style.removeProperty("transform");
  void digitMap.offsetWidth;
  digitMap.style.removeProperty("transition");

  const approximateCount = result.context.length - result.query.length;
  overviewCount.textContent = `~${formatNumber(approximateCount)} DIGITS`;
  overviewDescription.textContent = `CENTERED ON POSITION ${formatNumber(result.position)}`;
}

function clearAnimationTimers() {
  for (const timer of animationTimers) {
    window.clearTimeout(timer);
  }
  animationTimers = [];
}

function openResult() {
  if (!currentResult || !resultScreen.hidden) return;

  window.clearTimeout(revealTimer);
  clearAnimationTimers();
  spiralStage.classList.add("is-leaving");

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const showResult = () => {
    resultSequence.textContent = currentQuery;
    resultFileName.textContent = currentFile.name;
    resultPosition.textContent = formatNumber(currentResult.position);
    matchOutput.textContent = currentQuery;
    copyFeedback.textContent = "";
    resultScreen.classList.remove("is-focused");
    resultScreen.hidden = false;
    document.body.classList.add("result-open");
    buildDigitMap({ ...currentResult, query: currentQuery });
    backButton.focus();
    resultPhase.textContent = "Overview of the surrounding digits";

    digitMap.classList.remove("is-zoomed", "is-revealed");
    animationTimers.push(window.setTimeout(() => {
      digitMap.classList.add("is-zoomed");
      resultScreen.classList.add("is-focused");
      resultPhase.textContent = "Zooming in on the first occurrence";
    }, reducedMotion ? 30 : 500));
    animationTimers.push(window.setTimeout(() => {
      digitMap.classList.add("is-revealed");
      resultPhase.textContent = `Sequence revealed at position ${formatNumber(currentResult.position)}`;
    }, reducedMotion ? 80 : 1_850));
  };

  if (reducedMotion) {
    showResult();
  } else {
    animationTimers.push(window.setTimeout(showResult, 820));
  }
}

function closeResult() {
  clearAnimationTimers();
  window.clearTimeout(revealTimer);
  resultScreen.hidden = true;
  resultScreen.classList.remove("is-focused");
  document.body.classList.remove("result-open");
  spiralStage.classList.remove("is-leaving");
  setFlowStep(1);
  setSpiralStep(1);
  sequenceInput.focus();
}

function returnToSequence() {
  setFlowStep(1);
  setSpiralStep(1);
  searchTitle.textContent = "No signal yet.";
  searchDescription.textContent = "Enter any sequence of digits. We’ll locate its first occurrence.";
  showMessage("No match found. Try a different sequence.");
  window.setTimeout(() => sequenceInput.focus(), 380);
}

async function copyText(text, label) {
  try {
    await navigator.clipboard.writeText(text);
    copyFeedback.textContent = `${label} copied.`;
  } catch {
    copyFeedback.textContent = "Clipboard access is unavailable in this browser.";
  }
}

function beginSearch(file, query, controller) {
  return findFirstOccurrence(file, query, {
    signal: controller.signal,
    onProgress: ({ bytesRead, totalBytes, digitsScanned: count }) => {
      const percent = totalBytes > 0
        ? Math.min(100, Math.floor((bytesRead / totalBytes) * 100))
        : 100;
      searchProgress.value = percent;
      progressPercent.textContent = `${percent}%`;
      progressLabel.textContent = `Scanned ${formatNumber(count)} digits`;
      digitsScanned.textContent = formatNumber(count);
    },
  });
}

fileInput.addEventListener("change", () => {
  currentFile = fileInput.files?.[0];
  fileName.textContent = currentFile
    ? `${currentFile.name} · ${formatFileSize(currentFile.size)}`
    : "Choose a file";
  if (!currentFile) {
    setFlowStep(0);
    setSpiralStep(0);
    showMessage("Your file stays on this device.");
    return;
  }

  selectedFileName.textContent = `Using ${currentFile.name}`;
  setFlowStep(1);
  setSpiralStep(1);
  showMessage("File ready. Enter the sequence you’d like to find.");
  window.setTimeout(() => sequenceInput.focus(), 420);
});

changeFileButton.addEventListener("click", () => {
  fileInput.value = "";
  currentFile = undefined;
  fileName.textContent = "Choose a file";
  selectedFileName.textContent = "";
  setFlowStep(0);
  setSpiralStep(0);
  showMessage("Choose a new source file.");
  window.setTimeout(() => fileInput.focus(), 420);
});

searchForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!currentFile) {
    showMessage("Choose a local text file first.", "error");
    setFlowStep(0);
    return;
  }

  currentQuery = sequenceInput.value.trim();
  if (!/^[0-9]+$/.test(currentQuery)) {
    showMessage("Enter a sequence made up of digits only.", "error");
    sequenceInput.focus();
    return;
  }
  if (typeof currentFile.stream !== "function") {
    showMessage("This browser cannot stream local files. Try an up-to-date browser.", "error");
    return;
  }

  foundState.hidden = true;
  noMatchState.hidden = true;
  progressArea.hidden = false;
  searchTitle.textContent = "Following the digits.";
  searchDescription.textContent = "Reading your file in small chunks.";
  searchProgress.value = 0;
  progressPercent.textContent = "0%";
  progressLabel.textContent = "Preparing your file…";
  digitsScanned.textContent = "0";
  searchStatus.textContent = "Searching on this device";
  activeController = new AbortController();
  setBusy(true);
  setFlowStep(2);
  setSpiralStep(2);
  showMessage("Following the sequence through your file.");

  try {
    await new Promise((resolve) => window.setTimeout(resolve, 420));
    const result = await beginSearch(currentFile, currentQuery, activeController);
    setBusy(false);
    cancelButton.hidden = true;

    if (!result) {
      progressArea.hidden = true;
      noMatchState.hidden = false;
      searchTitle.textContent = "No signal yet.";
      searchDescription.textContent = "This sequence does not appear in the selected file.";
      noMatchText.textContent = `No exact match for ${currentQuery} was found in ${currentFile.name}.`;
      searchStatus.textContent = "Search complete";
      showMessage("No match found in this file.");
      return;
    }

    currentResult = result;
    progressArea.hidden = true;
    foundState.hidden = false;
    foundPosition.textContent = formatNumber(result.position);
    searchTitle.textContent = "The signal is in.";
    searchDescription.textContent = `First occurrence of ${currentQuery} in ${currentFile.name}.`;
    searchStatus.textContent = "First match found";
    showMessage(`Match found at position ${formatNumber(result.position)}.`);
    window.clearTimeout(revealTimer);
    revealTimer = window.setTimeout(() => {
      if (currentResult === result && resultScreen.hidden) openResult();
    }, 850);
  } catch (error) {
    if (error.name === "AbortError") {
      showMessage("Search canceled. Your source file is still ready.");
    } else {
      showMessage(error.message || "The file could not be searched.", "error");
    }

    setFlowStep(1);
    setSpiralStep(1);
    window.setTimeout(() => sequenceInput.focus(), 420);
  } finally {
    setBusy(false);
    cancelButton.hidden = true;
    activeController = undefined;
  }
});

cancelButton.addEventListener("click", () => {
  activeController?.abort();
  searchStatus.textContent = "Canceling search…";
  cancelButton.disabled = true;
});

retrySearchButton.addEventListener("click", returnToSequence);
openResultButton.addEventListener("click", openResult);
backButton.addEventListener("click", closeResult);

copyPositionButton.addEventListener("click", () => {
  if (currentResult) {
    void copyText(String(currentResult.position), "Position");
  }
});

copySequenceButton.addEventListener("click", () => {
  if (currentQuery) {
    void copyText(currentQuery, "Sequence");
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !resultScreen.hidden) {
    closeResult();
  }
});

buildSpiral(goldenSpiral);
setFlowStep(0);
setSpiralStep(0);
