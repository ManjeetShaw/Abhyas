import { describe, test, expect, beforeEach, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useDraftAutoSave, loadDraft, clearDraft } from "../hooks/useDraftAutoSave";

describe("draft auto-save (crash recovery)", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });

  test("loadDraft returns null when nothing has been saved", () => {
    expect(loadDraft("interview-123")).toBeNull();
  });

  test("useDraftAutoSave writes to localStorage after the debounce delay", () => {
    const { rerender } = renderHook(({ value }) => useDraftAutoSave("interview-123", value, { debounceMs: 500 }), {
      initialProps: { value: "my in-progress answer" },
    });

    // Not written immediately — debounced
    expect(loadDraft("interview-123")).toBeNull();

    act(() => {
      vi.advanceTimersByTime(500);
    });

    expect(loadDraft("interview-123")).toBe("my in-progress answer");
    rerender({ value: "my in-progress answer" });
  });

  test("an empty value clears any existing draft instead of saving an empty one", () => {
    localStorage.setItem("abhyas:draft:interview-123", JSON.stringify({ value: "old draft", savedAt: Date.now() }));

    renderHook(() => useDraftAutoSave("interview-123", "", { debounceMs: 100 }));
    act(() => {
      vi.advanceTimersByTime(100);
    });

    expect(loadDraft("interview-123")).toBeNull();
  });

  test("clearDraft removes a saved draft", () => {
    localStorage.setItem("abhyas:draft:interview-123", JSON.stringify({ value: "x", savedAt: Date.now() }));
    clearDraft("interview-123");
    expect(loadDraft("interview-123")).toBeNull();
  });

  test("survives a corrupted localStorage entry without throwing", () => {
    localStorage.setItem("abhyas:draft:interview-123", "not valid json{{{");
    expect(() => loadDraft("interview-123")).not.toThrow();
    expect(loadDraft("interview-123")).toBeNull();
  });
});
