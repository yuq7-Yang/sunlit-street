// Thin TapTap H5 Platform Services Bridge
// Covers Cloud Save (2.0.0+), Leaderboard (1.8.0+), and Achievements (1.5.0+)
// Auto-degrades safely to localStorage / no-op in regular browsers.

export const TAPTAP_LEADERBOARD_ID = "o9wr6dmdn6eyet75n2";

export const TAPTAP_ACHIEVEMENTS = {
  ms_shops_5: "ms_shops_5",
  ms_staff_hire: "ms_staff_hire",
  ms_day_2: "ms_day_2",
  ms_expand_1: "ms_expand_1",
  ms_expand_2: "ms_expand_2",
  ms_profit_2500: "ms_profit_2500",
} as const;

export type TapAchievementKey = keyof typeof TAPTAP_ACHIEVEMENTS;

const LOCAL_SAVE_KEY = "sunlit_street_h5_save_v1";
const LOCAL_ACH_KEY = "sunlit_street_h5_ach_v1";
const CLOUD_THROTTLE_MS = 62_000;

/* eslint-disable @typescript-eslint/no-explicit-any */
function getTap(): any {
  return (globalThis as any).tap ?? null;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export interface TapCapabilities {
  cloudSave: boolean;
  leaderboard: boolean;
  achievement: boolean;
}

export function detectTapCapabilities(): TapCapabilities {
  const tap = getTap();
  const cloudSave =
    typeof tap?.getCloudSaveManager === "function" &&
    typeof tap?.getFileSystemManager === "function" &&
    Boolean(tap?.env?.USER_DATA_PATH);
  const leaderboard = typeof tap?.getLeaderboardManager === "function";
  const achievement = typeof tap?.createAchievementManager === "function";
  return { cloudSave, leaderboard, achievement };
}

class TapTapBridge {
  private cloudInFlight = false;
  private lastCloudUploadAt = 0;
  private cloudArchiveUUID: string | null = null;
  private pendingCloudPayload: { data: unknown; summary: string; playtime: number } | null = null;
  private throttleTimer: ReturnType<typeof setTimeout> | null = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private achManager: any = null;
  private unlockedCache = new Set<string>();
  private initialized = false;

  init() {
    if (this.initialized) return;
    this.initialized = true;

    try {
      const raw = localStorage.getItem(LOCAL_ACH_KEY);
      if (raw) {
        for (const id of JSON.parse(raw) as string[]) this.unlockedCache.add(id);
      }
    } catch {
      // ignore storage errors
    }

    const caps = detectTapCapabilities();
    if (caps.achievement) {
      try {
        const tap = getTap();
        this.achManager = tap.createAchievementManager({ toastEnable: true });
        this.achManager?.registerListener?.({
          onAchievementSuccess: () => {},
          onAchievementFailure: () => {},
        });
      } catch {
        this.achManager = null;
      }
    }
  }

  loadLocal<T>(): T | null {
    try {
      const raw = localStorage.getItem(LOCAL_SAVE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  saveLocal(data: unknown) {
    try {
      localStorage.setItem(LOCAL_SAVE_KEY, JSON.stringify(data));
    } catch {
      // ignore quota errors
    }
  }

  // Safely pull cloud save on startup; NEVER overwrites valid local progress with empty/corrupt cloud data.
  syncCloudOnStartup<T extends { updatedAt?: number; day?: number }>(
    localData: T | null,
    onRestore: (cloudData: T) => void
  ) {
    const caps = detectTapCapabilities();
    if (!caps.cloudSave || this.cloudInFlight) return;

    const tap = getTap();
    const cloud = tap.getCloudSaveManager();
    const fs = tap.getFileSystemManager();
    const targetPath = `${tap.env.USER_DATA_PATH}/sunlit_save.json`;
    this.cloudInFlight = true;

    try {
      cloud.getArchiveList({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        success: (res: any) => {
          const saves = Array.isArray(res?.saves) ? res.saves : [];
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const main = saves.find((s: any) => s?.name === "sunlit_main_save") || saves[0];
          if (!main?.uuid || !main?.fileId) {
            this.cloudInFlight = false;
            return;
          }
          this.cloudArchiveUUID = String(main.uuid);
          cloud.getArchiveData({
            archiveUUID: main.uuid,
            archiveFileId: main.fileId,
            targetFilePath: targetPath,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            success: (dl: any) => {
              fs.readFile({
                filePath: dl?.filePath || targetPath,
                encoding: "utf8",
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                success: (fileRes: any) => {
                  this.cloudInFlight = false;
                  try {
                    const parsed = JSON.parse(String(fileRes?.data || "")) as T;
                    if (!parsed || typeof parsed !== "object") return;
                    const localTime = localData?.updatedAt ?? 0;
                    const cloudTime = parsed.updatedAt ?? 0;
                    const localDay = localData?.day ?? 0;
                    const cloudDay = parsed.day ?? 0;
                    if (!localData || cloudDay > localDay || (cloudDay === localDay && cloudTime > localTime)) {
                      this.saveLocal(parsed);
                      onRestore(parsed);
                    }
                  } catch {
                    // keep local data intact on parse failure
                  }
                },
                fail: () => {
                  this.cloudInFlight = false;
                },
              });
            },
            fail: () => {
              this.cloudInFlight = false;
            },
          });
        },
        fail: () => {
          this.cloudInFlight = false;
        },
      });
    } catch {
      this.cloudInFlight = false;
    }
  }

  // Always saves locally immediately; throttles cloud uploads to >= 60s with single-flight lock.
  saveProgress(data: unknown, summary: string, playtimeSeconds: number) {
    this.saveLocal(data);
    const caps = detectTapCapabilities();
    if (!caps.cloudSave) return;

    this.pendingCloudPayload = {
      data,
      summary: (summary || "晴空商店街存档").slice(0, 120),
      playtime: Math.max(0, Math.floor(playtimeSeconds)),
    };
    this.flushCloudUpload();
  }

  private flushCloudUpload() {
    if (!this.pendingCloudPayload || this.cloudInFlight) return;
    const now = Date.now();
    const wait = CLOUD_THROTTLE_MS - (now - this.lastCloudUploadAt);
    if (wait > 0) {
      if (!this.throttleTimer) {
        this.throttleTimer = setTimeout(() => {
          this.throttleTimer = null;
          this.flushCloudUpload();
        }, wait + 250);
      }
      return;
    }

    const payload = this.pendingCloudPayload;
    this.pendingCloudPayload = null;
    this.cloudInFlight = true;
    this.lastCloudUploadAt = now;

    try {
      const tap = getTap();
      const cloud = tap.getCloudSaveManager();
      const fs = tap.getFileSystemManager();
      const filePath = `${tap.env.USER_DATA_PATH}/sunlit_save.json`;

      fs.writeFile({
        filePath,
        data: JSON.stringify(payload.data),
        encoding: "utf8",
        success: () => {
          const opts = {
            archiveMetaData: {
              name: "sunlit_main_save",
              summary: payload.summary,
              playtime: payload.playtime,
            },
            archiveFilePath: filePath,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            success: (res: any) => {
              if (res?.uuid) this.cloudArchiveUUID = String(res.uuid);
              this.cloudInFlight = false;
              if (this.pendingCloudPayload) this.flushCloudUpload();
            },
            fail: () => {
              this.cloudInFlight = false;
            },
          };
          if (this.cloudArchiveUUID) {
            cloud.updateArchive({ archiveUUID: this.cloudArchiveUUID, ...opts });
          } else {
            cloud.createArchive(opts);
          }
        },
        fail: () => {
          this.cloudInFlight = false;
        },
      });
    } catch {
      this.cloudInFlight = false;
    }
  }

  submitScore(netWorth: number) {
    const caps = detectTapCapabilities();
    if (!caps.leaderboard) return;
    try {
      const lb = getTap().getLeaderboardManager();
      lb?.submitScores?.({
        scores: [
          {
            leaderboardId: TAPTAP_LEADERBOARD_ID,
            score: Math.max(0, Math.trunc(netWorth)),
          },
        ],
        callback: { onSuccess: () => {}, onFailure: () => {} },
      });
    } catch {
      // ignore
    }
  }

  openLeaderboard(): boolean {
    const caps = detectTapCapabilities();
    if (!caps.leaderboard) return false;
    try {
      const lb = getTap().getLeaderboardManager();
      lb?.openLeaderboard?.({
        leaderboardId: TAPTAP_LEADERBOARD_ID,
        collection: "public",
        callback: { onSuccess: () => {}, onFailure: () => {} },
      });
      return true;
    } catch {
      return false;
    }
  }

  unlockAchievement(id: TapAchievementKey) {
    this.init();
    if (this.unlockedCache.has(id)) return;
    this.unlockedCache.add(id);
    try {
      localStorage.setItem(
        LOCAL_ACH_KEY,
        JSON.stringify(Array.from(this.unlockedCache))
      );
    } catch {
      // ignore
    }
    try {
      this.achManager?.unlockAchievement?.({ achievementId: id });
    } catch {
      // ignore
    }
  }

  showAchievements(): boolean {
    this.init();
    if (!this.achManager) return false;
    try {
      this.achManager.showAchievements?.();
      return true;
    } catch {
      return false;
    }
  }
}

export const taptapBridge = new TapTapBridge();
