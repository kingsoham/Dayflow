import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_APP_SETTINGS,
  readAppSettings,
  saveAppSettings,
} from "@/lib/storage/settings-store";

function installMockWindow() {
  const store = new Map<string, string>();
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => {
        store.clear();
      },
    },
    dispatchEvent: vi.fn(),
  });
}

describe("settings-store", () => {
  beforeEach(() => {
    installMockWindow();
  });

  it("returns default app settings when storage is empty", () => {
    expect(readAppSettings()).toEqual(DEFAULT_APP_SETTINGS);
  });

  it("persists partial updates without discarding other preferences", () => {
    saveAppSettings({ weekStartsOn: "monday", defaultTaskView: "kanban" });
    const next = readAppSettings();
    expect(next.weekStartsOn).toBe("monday");
    expect(next.defaultTaskView).toBe("kanban");
    expect(next.timeFormat).toBe("12h");
    expect(next.showOverdueDot).toBe(true);
  });
});
