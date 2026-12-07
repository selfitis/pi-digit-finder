import {
  OVERVIEW_LINE_LENGTH,
  findFirstOccurrence,
} from "./search.js";

const fileInput = document.querySelector("#fileInput");
const fileName = document.querySelector("#fileName");
const searchInput = document.querySelector("#sequenceInput");
const searchForm = document.querySelector("#searchForm");
const searchButton = document.querySelector("#searchButton");
const cancelButton = document.querySelector("#cancelButton");
const progressArea = document.querySelector("#progressArea");
const progressLabel = document.querySelector("#progressLabel");
const progressPercent = document.querySelector("#progressPercent");
const searchProgress = document.querySelector("#searchProgress");
const formMessage = document.querySelector("#formMessage");
const resultScreen = document.querySelector("#resultScreen");
const backButton = document.querySelector("#backButton");
const digitMap = document.querySelector("#digitMap");
const resultSequence = document.querySelector("#resultSequence");
const resultFileName = document.querySelector("#resultFileName");
const resultPosition = document.querySelector("#resultPosition");
const matchOutput = document.querySelector("#matchOutput");
const overviewCount = document.querySelector("#overviewCount");
const overviewDescription = document.querySelector("#overviewDescription");
const resultPhase = document.querySelector("#resultPhase");
const copyFeedback = document.querySelector("#copyFeedback");
const copyPositionButton = document.querySelector("#copyPositionButton");
const copySequenceButton = document.querySelector("#copySequenceButton");

let activeController;
let currentResult;
let animationTimers = [];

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

function setBusy(isBusy) {
  fileInput.disabled = isBusy;
  searchInput.disabled = isBusy;
  searchButton.disabled = isBusy;
  cancelButton.hidden = !isBusy;
  progressArea.hidden = !isBusy;

  if (!isBusy) {
    searchProgress.value = 0;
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
  const lineCount = Math.ceil(result.context.length / OVERVIEW_LINE_LENGTH);
  const matchLine = Math.floor(matchOffset / OVERVIEW_LINE_LENGTH);
  const characterSize = Math.max(5, Math.min(11, window.innerWidth * 0.0072));
  const lineHeight = characterSize * 1.2;
  const rowLabelWidth = characterSize * 8;
  const zoom = 2.8;

  digitMap.style.setProperty("--font-size", `${characterSize}px`);
  digitMap.style.setProperty("--line-height", `${lineHeight}px`);
  digitMap.style.setProperty("--label-width", `${rowLabelWidth}px`);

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

  const mapWidth = digitMap.scrollWidth;
  digitMap.style.width = `${mapWidth}px`;
  const frame = document.querySelector("#overviewFrame");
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
    (frame.clientWidth * 0.92) / mapRect.width,
    (frame.clientHeight * 0.88) / mapRect.height,
  );
  const zoomScale = fitScale * zoom;
  digitMap.style.setProperty("--fit-scale", fitScale);
  digitMap.style.setProperty(
    "--pan-x",
    `${-(matchCenterX - mapCenterX) * zoomScale}px`,
  );
  digitMap.style.setProperty(
    "--pan-y",
    `${-(matchCenterY - mapCenterY) * zoomScale}px`,
  );
  digitMap.style.setProperty("--zoom-scale", zoomScale);
  digitMap.style.removeProperty("transform");
  void digitMap.offsetWidth;
  digitMap.style.removeProperty("transition");

  const approximateCount = result.context.length - result.query.length;
  overviewCount.textContent = `~${formatNumber(approximateCount)} surrounding digits`;
  overviewDescription.textContent = `Centered on position ${formatNumber(result.position)}`;
}

function clearAnimationTimers() {
  for (const timer of animationTimers) {
    window.clearTimeout(timer);
  }
  animationTimers = [];
}

function openResult(result, file) {
  currentResult = { ...result, query: searchInput.value.trim() };
  resultSequence.textContent = currentResult.query;
  resultFileName.textContent = file.name;
  resultPosition.textContent = formatNumber(result.position);
  matchOutput.textContent = currentResult.query;
  copyFeedback.textContent = "";
  resultScreen.hidden = false;
  document.body.classList.add("result-open");
  buildDigitMap(currentResult);
  backButton.focus();

  clearAnimationTimers();
  resultPhase.textContent = "Overview of the surrounding digits";
  digitMap.classList.remove("is-zoomed", "is-revealed");

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  animationTimers.push(window.setTimeout(() => {
    digitMap.classList.add("is-zoomed");
    resultPhase.textContent = "Zooming in on the first occurrence";
  }, reducedMotion ? 30 : 650));
  animationTimers.push(window.setTimeout(() => {
    digitMap.classList.add("is-revealed");
    resultPhase.textContent = `Sequence revealed at position ${formatNumber(result.position)}`;
  }, reducedMotion ? 80 : 2_000));
}

function closeResult() {
  clearAnimationTimers();
  resultScreen.hidden = true;
  document.body.classList.remove("result-open");
  searchInput.focus();
}

async function copyText(text, label) {
  try {
    await navigator.clipboard.writeText(text);
    copyFeedback.textContent = `${label} copied.`;
  } catch {
    copyFeedback.textContent = "Clipboard access is unavailable in this browser.";
  }
}

fileInput.addEventListener("change", () => {
  const file = fileInput.files?.[0];
  fileName.textContent = file
    ? `${file.name} · ${formatFileSize(file.size)}`
    : "No file selected";
  showMessage("");
});

searchForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  showMessage("");
  const file = fileInput.files?.[0];
  const query = searchInput.value.trim();

  if (!file) {
    showMessage("Choose a pi digits file to search.", "error");
    fileInput.focus();
    return;
  }
  if (!/^[0-9]+$/.test(query)) {
    showMessage("Enter a sequence made up of digits only.", "error");
    searchInput.focus();
    return;
  }
  if (typeof file.stream !== "function") {
    showMessage("This browser cannot stream local files. Try an up-to-date browser.", "error");
    return;
  }

  activeController = new AbortController();
  setBusy(true);
  progressLabel.textContent = "Reading your file…";
  progressPercent.textContent = "0%";

  try {
    const result = await findFirstOccurrence(file, query, {
      signal: activeController.signal,
      onProgress: ({ bytesRead, totalBytes, digitsScanned }) => {
        const percent = totalBytes > 0
          ? Math.min(100, Math.floor((bytesRead / totalBytes) * 100))
          : 100;
        searchProgress.value = percent;
        progressPercent.textContent = `${percent}%`;
        progressLabel.textContent = `Scanned ${formatNumber(digitsScanned)} digits`;
      },
    });

    if (!result) {
      showMessage(`No exact match for ${query} was found in ${file.name}.`, "info");
      return;
    }

    openResult(result, file);
  } catch (error) {
    if (error.name === "AbortError") {
      showMessage("Search canceled.", "info");
    } else {
      showMessage(error.message || "The file could not be searched.", "error");
    }
  } finally {
    setBusy(false);
    activeController = undefined;
  }
});

cancelButton.addEventListener("click", () => {
  activeController?.abort();
  progressLabel.textContent = "Canceling search…";
});

backButton.addEventListener("click", closeResult);

copyPositionButton.addEventListener("click", () => {
  if (currentResult) {
    void copyText(String(currentResult.position), "Position");
  }
});

copySequenceButton.addEventListener("click", () => {
  if (currentResult) {
    void copyText(currentResult.query, "Sequence");
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !resultScreen.hidden) {
    closeResult();
  }
});
