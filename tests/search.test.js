import assert from "node:assert/strict";
import test from "node:test";
import { findFirstOccurrence } from "../src/search.js";

class MemoryFile {
  constructor(text, chunkSize = 7) {
    this.bytes = new TextEncoder().encode(text);
    this.size = this.bytes.byteLength;
    this.name = "memory.txt";
    this.chunkSize = chunkSize;
  }

  stream() {
    let offset = 0;
    return new ReadableStream({
      pull: (controller) => {
        if (offset >= this.bytes.length) {
          controller.close();
          return;
        }

        const end = Math.min(offset + this.chunkSize, this.bytes.length);
        controller.enqueue(this.bytes.slice(offset, end));
        offset = end;
      },
    });
  }
}

test("strips an opening 3. and reports a one-based decimal position", async () => {
  const result = await findFirstOccurrence(
    new MemoryFile("\uFEFF 3.141592653589793238462643383279"),
    "926",
  );

  assert.equal(result.position, 5);
  assert.equal(result.context.slice(result.position - result.contextStart, result.position - result.contextStart + 3), "926");
});

test("finds a sequence that crosses a streamed chunk boundary", async () => {
  const result = await findFirstOccurrence(new MemoryFile("3.123456789", 5), "678");

  assert.equal(result.position, 6);
});

test("does not strip the first digit when the file has no 3. prefix", async () => {
  const result = await findFirstOccurrence(new MemoryFile("1415926535"), "415");

  assert.equal(result.position, 2);
});

test("returns aligned surrounding digits and the first repeated occurrence", async () => {
  const digits = "1234567890".repeat(3_000);
  const result = await findFirstOccurrence(new MemoryFile(`3.${digits}`, 1_003), "89012");
  const matchOffset = result.position - result.contextStart;

  assert.equal(result.position, 8);
  assert.equal(result.contextStart, 1);
  assert.equal(result.context.slice(matchOffset, matchOffset + 5), "89012");
  assert.ok(result.context.length > 10_000);
});

test("rejects unexpected characters instead of silently treating them as digits", async () => {
  await assert.rejects(
    findFirstOccurrence(new MemoryFile("3.1415x926"), "1"),
    /unexpected character "x"/,
  );
});

test("stops when the caller cancels a search", async () => {
  const controller = new AbortController();
  controller.abort();

  await assert.rejects(
    findFirstOccurrence(new MemoryFile("3.1415926535"), "92", {
      signal: controller.signal,
    }),
    { name: "AbortError" },
  );
});
