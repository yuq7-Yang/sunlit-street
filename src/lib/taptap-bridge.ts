// TapTap H5 Official Platform Services Bridge
// Covers:
//   - Official One-Click Login (tap.login + tap.checkSession + optional server code2Session + optional userInfo)
//   - Strict Per-Account Data Isolation (namespaced local saves & achievements per accountId)
//   - Cloud Save (2.0.0+), Leaderboard (1.8.0+), and Achievements (1.5.0+)
// Auto-degrades safely in standard browsers without throwing errors.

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

export interface AccountProfile {
  accountId: string;
  provider: "taptap" | "guest";
  nickName: string;
  avatarUrl?: string;
  openId?: string;
  loggedInAt: number;
}

export interface TapCapabilities {
  login: boolean;
  userInfo: boolean;
  cloudSave: boolean;
  leaderboard: boolean;
  achievement: boolean;
}

const LEGACY_SAVE_KEY = "sunlit_street_h5_save_v1";
const LEGACY_ACH_KEY = "sunlit_street_h5_ach_v1";
const ACTIVE_ACCOUNT_KEY = "sunlit_street_active_account_v2";
const KNOWN_ACCOUNTS_KEY = "sunlit_street_accounts_v2";
const CLOUD_THROTTLE_MS = 62_000;

function saveKeyFor(accountId: string): string {
  return `sunlit_street_save_v2::${accountId}`;
}

function achKeyFor(accountId: string): string {
  return `sunlit_street_ach_v2::${accountId}`;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function getTap(): any {
  return (globalThis as any).tap ?? null;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export function detectTapCapabilities(): TapCapabilities {
  const tap = getTap();
  return {
    login: typeof tap?.login === "function",
    userInfo: typeof tap?.getUserInfo === "function",
    cloudSave:
      typeof tap?.getCloudSaveManager === "function" &&
      typeof tap?.getFileSystemManager === "function" &&
      Boolean(tap?.env?.USER_DATA_PATH),
    leaderboard: typeof tap?.getLeaderboardManager === "function",
    achievement: typeof tap?.createAchievementManager === "function",
  };
}

function createDefaultGuestProfile(): AccountProfile {
  return {
    accountId: "guest:default",
    provider: "guest",
    nickName: "本地游客",
    loggedInAt: Date.now(),
  };
}

class TapTapBridge {
  private activeAccount: AccountProfile = createDefaultGuestProfile();
  private cloudInFlight = false;
  private lastCloudUploadAt = 0;
  private cloudArchiveUUID: string | null = null;
  private pendingCloudPayload: {
    accountId: string;
    data: unknown;
    summary: string;
    playtime: number;
  } | null = null;
  private throttleTimer: ReturnType<typeof setTimeout> | null = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private achManager: any = null;
  private unlockedCache = new Set<string>();
  private initialized = false;

  init(): AccountProfile {
    if (this.initialized) return this.activeAccount;
    this.initialized = true;

    // 1. Restore active account profile & migrate legacy single-slot save once into guest:default
    try {
      const storedActive = localStorage.getItem(ACTIVE_ACCOUNT_KEY);
      if (storedActive) {
        const parsed = JSON.parse(storedActive) as AccountProfile;
        if (parsed?.accountId) {
          this.activeAccount = parsed;
        }
      } else {
        const guest = createDefaultGuestProfile();
        this.activeAccount = guest;
        localStorage.setItem(ACTIVE_ACCOUNT_KEY, JSON.stringify(guest));
        this.registerKnownAccount(guest);

        // One-time safe migration from legacy key into isolated guest:default slot
        const legacySave = localStorage.getItem(LEGACY_SAVE_KEY);
        if (legacySave && !localStorage.getItem(saveKeyFor(guest.accountId))) {
          localStorage.setItem(saveKeyFor(guest.accountId), legacySave);
        }
        const legacyAch = localStorage.getItem(LEGACY_ACH_KEY);
        if (legacyAch && !localStorage.getItem(achKeyFor(guest.accountId))) {
          localStorage.setItem(achKeyFor(guest.accountId), legacyAch);
        }
      }
    } catch {
      this.activeAccount = createDefaultGuestProfile();
    }

    this.reloadAchievementsForActiveAccount();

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

    return this.activeAccount;
  }

  getActiveAccount(): AccountProfile {
    this.init();
    return this.activeAccount;
  }

  listKnownAccounts(): AccountProfile[] {
    this.init();
    try {
      const raw = localStorage.getItem(KNOWN_ACCOUNTS_KEY);
      const list = raw ? (JSON.parse(raw) as AccountProfile[]) : [];
      if (!list.some((a) => a.accountId === this.activeAccount.accountId)) {
        list.unshift(this.activeAccount);
      }
      return list;
    } catch {
      return [this.activeAccount];
    }
  }

  private registerKnownAccount(profile: AccountProfile) {
    try {
      const raw = localStorage.getItem(KNOWN_ACCOUNTS_KEY);
      const list = raw ? (JSON.parse(raw) as AccountProfile[]) : [];
      const next = [
        profile,
        ...list.filter((a) => a.accountId !== profile.accountId),
      ].slice(0, 8);
      localStorage.setItem(KNOWN_ACCOUNTS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  private reloadAchievementsForActiveAccount() {
    this.unlockedCache.clear();
    try {
      const raw = localStorage.getItem(achKeyFor(this.activeAccount.accountId));
      if (raw) {
        for (const id of JSON.parse(raw) as string[]) {
          this.unlockedCache.add(id);
        }
      }
    } catch {
      // ignore
    }
  }

  // Switch active account cleanly with full isolation (resets in-memory cloud UUID & achievement cache)
  switchAccount(profile: AccountProfile): AccountProfile {
    this.init();
    this.activeAccount = { ...profile, loggedInAt: Date.now() };
    this.cloudArchiveUUID = null;
    this.pendingCloudPayload = null;
    if (this.throttleTimer) {
      clearTimeout(this.throttleTimer);
      this.throttleTimer = null;
    }
    try {
      localStorage.setItem(
        ACTIVE_ACCOUNT_KEY,
        JSON.stringify(this.activeAccount)
      );
      this.registerKnownAccount(this.activeAccount);
    } catch {
      // ignore
    }
    this.reloadAchievementsForActiveAccount();
    return this.activeAccount;
  }

  createLocalAccount(nickName: string): AccountProfile {
    const clean = nickName.trim().slice(0, 16) || "新店主";
    const id = `guest:${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const profile: AccountProfile = {
      accountId: id,
      provider: "guest",
      nickName: clean,
      loggedInAt: Date.now(),
    };
    return this.switchAccount(profile);
  }

  logoutToGuest(): AccountProfile {
    const existing = this.listKnownAccounts().find(
      (a) => a.accountId === "guest:default"
    );
    return this.switchAccount(existing || createDefaultGuestProfile());
  }

  // Official TapTap session verification on startup
  checkSessionOnStartup(onSessionValid?: (profile: AccountProfile) => void) {
    this.init();
    const tap = getTap();
    if (typeof tap?.checkSession !== "function") return;
    try {
      tap.checkSession({
        success: () => {
          if (this.activeAccount.provider === "taptap") {
            onSessionValid?.(this.activeAccount);
          }
        },
        fail: () => {
          // Session expired; player can re-authenticate via one-click TapTap login
        },
      });
    } catch {
      // ignore
    }
  }

  // Official TapTap One-Click Login:
  // 1. Calls tap.login() to obtain official temporary login credential `code`
  // 2. Optionally exchanges `code` via configured backend `/api/auth/taptap` (auth.code2Session) to get persistent `openid`
  // 3. Optionally reads authorized TapTap nickname/avatar via tap.getSetting + tap.getUserInfo
  // 4. Switches into that TapTap account's isolated save namespace
  async loginWithTapTap(authEndpoint?: string): Promise<{
    ok: boolean;
    profile?: AccountProfile;
    error?: string;
  }> {
    this.init();
    const tap = getTap();
    if (typeof tap?.login !== "function") {
      return {
        ok: false,
        error: "请在 TapTap 客户端内打开以使用官方一键登录",
      };
    }

    const codeResult = await new Promise<{ code?: string; error?: string }>(
      (resolve) => {
        try {
          tap.login({
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            success: (res: any) => {
              if (res?.code) resolve({ code: String(res.code) });
              else resolve({ error: res?.errMsg || "未获取到 TapTap 登录凭证" });
            },
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            fail: (err: any) => {
              resolve({
                error: err?.errMsg || "TapTap 一键登录已取消或失败",
              });
            },
          });
        } catch {
          resolve({ error: "调用 TapTap 登录接口失败" });
        }
      }
    );

    if (!codeResult.code) {
      return { ok: false, error: codeResult.error || "TapTap 登录失败" };
    }

    // Attempt to read authorized TapTap nickname/avatar (non-blocking, only if already authorized)
    const userInfo = await new Promise<{
      nickName?: string;
      avatarUrl?: string;
    }>((resolve) => {
      if (
        typeof tap?.getSetting !== "function" ||
        typeof tap?.getUserInfo !== "function"
      ) {
        resolve({});
        return;
      }
      try {
        tap.getSetting({
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          success: (st: any) => {
            if (st?.authSetting?.["scope.userInfo"]) {
              tap.getUserInfo({
                withCredentials: false,
                lang: "zh_CN",
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                success: (u: any) =>
                  resolve({
                    nickName: u?.userInfo?.nickName,
                    avatarUrl: u?.userInfo?.avatarUrl,
                  }),
                fail: () => resolve({}),
              });
            } else {
              resolve({});
            }
          },
          fail: () => resolve({}),
        });
      } catch {
        resolve({});
      }
    });

    // If a server auth.code2Session endpoint is configured, exchange `code` for real persistent `openid`
    let resolvedOpenId: string | undefined;
    if (authEndpoint) {
      try {
        const res = await fetch(authEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code: codeResult.code,
            nickName: userInfo.nickName,
          }),
        });
        const data = await res.json();
        if (res.ok && data?.ok && data?.openId) {
          resolvedOpenId = String(data.openId);
        }
      } catch {
        // Gracefully fall back to pure client TapTap session namespace
      }
    }

    const accountId = resolvedOpenId ? `tap:${resolvedOpenId}` : "tap:account";
    const profile: AccountProfile = {
      accountId,
      provider: "taptap",
      nickName: userInfo.nickName || "TapTap 玩家",
      avatarUrl: userInfo.avatarUrl,
      openId: resolvedOpenId,
      loggedInAt: Date.now(),
    };

    const switched = this.switchAccount(profile);
    return { ok: true, profile: switched };
  }

  loadLocal<T>(accountId = this.getActiveAccount().accountId): T | null {
    try {
      const raw = localStorage.getItem(saveKeyFor(accountId));
      if (!raw) return null;
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  saveLocal(data: unknown, accountId = this.getActiveAccount().accountId) {
    try {
      localStorage.setItem(saveKeyFor(accountId), JSON.stringify(data));
    } catch {
      // ignore quota errors
    }
  }

  // Safely pull cloud save on startup or after TapTap login; NEVER overwrites valid local progress with empty cloud data.
  syncCloudOnStartup<T extends { updatedAt?: number; day?: number }>(
    localData: T | null,
    onRestore: (cloudData: T) => void
  ) {
    const caps = detectTapCapabilities();
    if (!caps.cloudSave || this.cloudInFlight) return;

    const targetAccountId = this.activeAccount.accountId;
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
                  // Guard against account switch mid-flight
                  if (this.activeAccount.accountId !== targetAccountId) return;
                  try {
                    const parsed = JSON.parse(String(fileRes?.data || "")) as T;
                    if (!parsed || typeof parsed !== "object") return;
                    const localTime = localData?.updatedAt ?? 0;
                    const cloudTime = parsed.updatedAt ?? 0;
                    const localDay = localData?.day ?? 0;
                    const cloudDay = parsed.day ?? 0;
                    if (
                      !localData ||
                      cloudDay > localDay ||
                      (cloudDay === localDay && cloudTime > localTime)
                    ) {
                      this.saveLocal(parsed, targetAccountId);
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

  // Always saves into active account's isolated local key; throttles TapTap Cloud Save uploads >= 60s.
  saveProgress(data: unknown, summary: string, playtimeSeconds: number) {
    const accountId = this.getActiveAccount().accountId;
    this.saveLocal(data, accountId);

    const caps = detectTapCapabilities();
    if (!caps.cloudSave) return;
    // Only sync cloud archive for TapTap-authenticated or default runtime profile (never overwrite with secondary local guest slots)
    if (this.activeAccount.provider === "guest" && accountId !== "guest:default") {
      return;
    }

    this.pendingCloudPayload = {
      accountId,
      data,
      summary: (summary || "晴空商店街存档").slice(0, 120),
      playtime: Math.max(0, Math.floor(playtimeSeconds)),
    };
    this.flushCloudUpload();
  }

  private flushCloudUpload() {
    if (!this.pendingCloudPayload || this.cloudInFlight) return;
    if (this.pendingCloudPayload.accountId !== this.activeAccount.accountId) {
      this.pendingCloudPayload = null;
      return;
    }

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
        achKeyFor(this.activeAccount.accountId),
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
