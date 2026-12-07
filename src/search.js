export const CONTEXT_RADIUS = 10_000;
export const OVERVIEW_LINE_LENGTH = 200;

const HISTORY_LENGTH = CONTEXT_RADIUS + OVERVIEW_LINE_LENGTH - 1;

function isWhitespace(character) {
  return /\s/.test(character);
}

function createDigitNormalizer() {
  let prefixResolved = false;
  let pendingThree = false;

  return function normalize(text, final = false) {
    let digits = "";

    for (const character of text) {
      if (character === "\uFEFF" || isWhitespace(character)) {
        continue;
      }

      if (!prefixResolved) {
        if (pendingThree && (character === "." || character === ",")) {
          pendingThree = false;
          prefixResolved = true;
          continue;
        }

        if (pendingThree) {
          digits += "3";
          pendingThree = false;
          prefixResolved = true;
        } else if (character === "3") {
          pendingThree = true;
          continue;
        } else {
          prefixResolved = true;
        }
      }

      if (character >= "0" && character <= "9") {
        digits += character;
      } else {
        throw new Error(
          `The pi file contains an unexpected character "${character}". Use digits and whitespace, with an optional leading "3.".`,
        );
      }
    }

    if (final && pendingThree) {
      digits += "3";
      pendingThree = false;
      prefixResolved = true;
    }

    return digits;
  };
}

function reportProgress(onProgress, bytesRead, totalBytes, digitsScanned) {
  onProgress({ bytesRead, totalBytes, digitsScanned });
}

export async function findFirstOccurrence(file, query, options = {}) {
  if (!file || typeof file.stream !== "function") {
    throw new TypeError("Choose a readable text file before searching.");
  }
  if (!/^[0-9]+$/.test(query)) {
    throw new TypeError("The search sequence must contain digits only.");
  }

  const onProgress = options.onProgress ?? (() => {});
  const signal = options.signal;
  const reader = file.stream().getReader();
  const decoder = new TextDecoder();
  const normalize = createDigitNormalizer();
  const historyLimit = Math.max(HISTORY_LENGTH, query.length - 1);
  let carry = "";
  let history = "";
  let digitsScanned = 0;
  let bytesRead = 0;

  const throwIfAborted = () => {
    if (signal?.aborted) {
      throw new DOMException("Search canceled.", "AbortError");
    }
  };

  const readContextTail = async (tail) => {
    let after = tail.slice(0, CONTEXT_RADIUS);

    while (after.length < CONTEXT_RADIUS) {
      throwIfAborted();
      const { done, value } = await reader.read();
      throwIfAborted();

      if (done) {
        const finalDigits = normalize(decoder.decode(), true);
        after += finalDigits.slice(0, CONTEXT_RADIUS - after.length);
        digitsScanned += finalDigits.length;
        reportProgress(onProgress, bytesRead, file.size, digitsScanned);
        break;
      }

      bytesRead += value.byteLength;
      const digits = normalize(decoder.decode(value, { stream: true }));
      after += digits.slice(0, CONTEXT_RADIUS - after.length);
      digitsScanned += digits.length;
      reportProgress(onProgress, bytesRead, file.size, digitsScanned);
    }

    return after;
  };

  const cancelOnAbort = () => {
    void reader.cancel();
  };
  signal?.addEventListener("abort", cancelOnAbort, { once: true });

  try {
    while (true) {
      throwIfAborted();
      const { done, value } = await reader.read();
      throwIfAborted();

      if (done) {
        const finalDigits = normalize(decoder.decode(), true);
        const combined = carry + finalDigits;
        const matchIndex = combined.indexOf(query);

        if (matchIndex !== -1) {
          const matchPosition = digitsScanned - carry.length + matchIndex;
          const fullHistory = history + finalDigits;
          const historyStart = digitsScanned - history.length;
          const localMatch = matchPosition - historyStart;
          const contextStart = Math.floor(
            Math.max(0, matchPosition - CONTEXT_RADIUS) / OVERVIEW_LINE_LENGTH,
          ) * OVERVIEW_LINE_LENGTH;
          const beforeLength = matchPosition - contextStart;
          const before = fullHistory.slice(localMatch - beforeLength, localMatch);
          digitsScanned += finalDigits.length;
          reportProgress(onProgress, bytesRead, file.size, digitsScanned);
          const after = await readContextTail(
            fullHistory.slice(localMatch + query.length),
          );
          await reader.cancel();
          return {
            position: matchPosition + 1,
            context: before + query + after,
            contextStart: contextStart + 1,
          };
        }

        digitsScanned += finalDigits.length;
        reportProgress(onProgress, bytesRead, file.size, digitsScanned);
        return null;
      }

      bytesRead += value.byteLength;
      const digits = normalize(decoder.decode(value, { stream: true }));
      const combined = carry + digits;
      const matchIndex = combined.indexOf(query);

      if (matchIndex !== -1) {
        const matchPosition = digitsScanned - carry.length + matchIndex;
        const fullHistory = history + digits;
        const historyStart = digitsScanned - history.length;
        const localMatch = matchPosition - historyStart;
        const contextStart = Math.floor(
          Math.max(0, matchPosition - CONTEXT_RADIUS) / OVERVIEW_LINE_LENGTH,
        ) * OVERVIEW_LINE_LENGTH;
        const beforeLength = matchPosition - contextStart;
        const before = fullHistory.slice(localMatch - beforeLength, localMatch);
        digitsScanned += digits.length;
        reportProgress(onProgress, bytesRead, file.size, digitsScanned);
        const after = await readContextTail(
          fullHistory.slice(localMatch + query.length),
        );
        await reader.cancel();
        return {
          position: matchPosition + 1,
          context: before + query + after,
          contextStart: contextStart + 1,
        };
      }

      digitsScanned += digits.length;
      carry = query.length > 1
        ? combined.slice(-(query.length - 1))
        : "";
      history = (history + digits).slice(-historyLimit);
      reportProgress(onProgress, bytesRead, file.size, digitsScanned);
    }
  } finally {
    signal?.removeEventListener("abort", cancelOnAbort);
    reader.releaseLock();
  }
}
