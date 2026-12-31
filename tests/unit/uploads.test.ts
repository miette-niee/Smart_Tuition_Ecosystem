import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import * as XLSX from "xlsx";
import { checkPostAttachment, checkQuizImportUpload } from "@/lib/uploads";

async function realXlsxFile(name = "questions.xlsx"): Promise<File> {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([["Q?", ""], ["Ans", "A"]]), "Sheet1");
  const buffer = XLSX.write(workbook, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  return new File([buffer], name, { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

describe("checkQuizImportUpload", () => {
  it("accepts a genuine .xlsx file", async () => {
    const error = await checkQuizImportUpload(await realXlsxFile());
    expect(error).toBeNull();
  });

  it("accepts a plain .csv file regardless of content (no reliable magic bytes)", async () => {
    const file = new File(["Q?,\nAns,A\n"], "questions.csv", { type: "text/csv" });
    const error = await checkQuizImportUpload(file);
    expect(error).toBeNull();
  });

  it("rejects an unsupported extension", async () => {
    const error = await checkQuizImportUpload(new File(["hi"], "notes.txt"));
    expect(error).toContain("Excel");
  });

  it("rejects a file whose real content doesn't match its claimed .xlsx extension", async () => {
    const error = await checkQuizImportUpload(new File(["not actually an xlsx"], "fake.xlsx"));
    expect(error).toContain("contents don't match");
  });
});

describe("checkPostAttachment with voice notes", () => {
  it("accepts a real MediaRecorder recording, which Chrome tags as video/webm", async () => {
    const bytes = readFileSync("tests/fixtures/voice-note.webm");
    const recording = new File([bytes], "voice-note-2026-09-01.webm", { type: "audio/webm" });
    expect(await checkPostAttachment(recording)).toBeNull();
  });

  it("rejects an audio extension whose bytes are not audio", async () => {
    const fake = new File([Buffer.from("not audio at all")], "voice-note.webm", {
      type: "audio/webm",
    });
    expect(await checkPostAttachment(fake)).toBe(
      "That file's contents don't match its name — try re-saving and uploading it again.",
    );
  });

  it("still rejects an extension that is not on the allowlist", async () => {
    const script = new File([Buffer.from("#!/bin/sh")], "payload.sh", { type: "audio/webm" });
    expect(await checkPostAttachment(script)).toBe(
      "Only Word, Excel, PowerPoint, PDF, CSV, image or audio files are accepted.",
    );
  });

  it("accepts a real Ogg Opus recording", async () => {
    const header = Buffer.alloc(64);
    header.write("OggS", 0, "ascii");
    header.writeUInt8(0, 4);
    header.writeUInt8(2, 5);
    header.writeUInt8(1, 26);
    header.writeUInt8(19, 27);
    header.write("OpusHead", 28, "ascii");
    const file = new File([header], "voice-note.ogg", { type: "audio/ogg" });
    expect(await checkPostAttachment(file)).toBeNull();
  });
});
