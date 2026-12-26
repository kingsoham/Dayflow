import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getFirstName,
  getInitials,
  readProfile,
  saveProfile,
} from "@/lib/storage/profile-store";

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

describe("profile helpers", () => {
  beforeEach(() => {
    installMockWindow();
  });

  it("computes initials cleanly", () => {
    expect(getInitials("Soham Patil")).toBe("SP");
    expect(getInitials("Soham")).toBe("SO");
    expect(getInitials("")).toBe("U");
  });

  it("returns first name or empty string for default placeholder", () => {
    expect(getFirstName("Personal User")).toBe("");
    expect(getFirstName("Soham Patil")).toBe("Soham");
    expect(getFirstName("   ")).toBe("");
  });

  it("persists and reloads user profile updates", () => {
    saveProfile({
      displayName: "Soham Patil",
      username: "soham",
      role: "Developer",
      bio: "Building DAYFLOW.",
      dailyTaskGoal: 6,
    });
    const loaded = readProfile();
    expect(loaded.displayName).toBe("Soham Patil");
    expect(loaded.username).toBe("soham");
    expect(loaded.role).toBe("Developer");
    expect(loaded.bio).toBe("Building DAYFLOW.");
    expect(loaded.dailyTaskGoal).toBe(6);
  });
});
