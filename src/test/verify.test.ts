import { describe, expect, it } from "vitest";
import { verifyQuote } from "@/lib/verify";
import type { RetrievedSection } from "@/lib/legal-types";

const sec = (ref: string, text: string): RetrievedSection => ({ ref, sectionId: ref, documentId: "d", documentTitle: "T", regulation: "R", jurisdiction: "J", section: `Section ${ref}`, text, score: 1, isSample: true });
const secs = [sec("S1", "A controller shall erase all personal data within thirty days."), sec("S2", "Records shall be retained for seven years.")];

describe("verifyQuote", () => {
  it("verifies an exact quote in the cited section", () => {
    expect(verifyQuote("S1", "shall erase all personal data within thirty days", secs).status).toBe("VERIFIED");
  });
  it("flags a paraphrased quote as MISMATCH", () => {
    expect(verifyQuote("S1", "shall delete all personal data within thirty days", secs).status).toBe("MISMATCH");
  });
  it("flags a real quote cited to the wrong section", () => {
    expect(verifyQuote("S1", "Records shall be retained for seven years", secs).status).toBe("MISMATCH");
  });
  it("marks a citation to a source that was not retrieved as UNVERIFIED", () => {
    expect(verifyQuote("S9", "shall erase all personal data", secs).status).toBe("UNVERIFIED");
  });
});
