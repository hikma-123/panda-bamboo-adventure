/* #####################################################################
 *  CONCEPT 4 of 4 - VIRTUAL IDENTITY
 *  ---------------------------------------------------------------
 *  IN SIMPLE WORDS:
 *  Virtual identity = who you are inside a digital system.
 *  - REGISTER: you choose a username and password. The password is NEVER
 *    saved as plain text. We add a random "salt" and scramble it with
 *    SHA-256, a one-way hash that cannot be turned back into the password.
 *  - LOGIN: we scramble what you typed the same way and compare the results.
 *  - SESSION: a token in a cookie remembers you after a refresh. If someone
 *    edits the cookie to pretend to be another player, the token will not
 *    match and the login is refused.
 *  Read more: the README.md in this folder.
 * ##################################################################### */

/* =====================================================================
 * authService.js – Virtual identity (login / register / session)
 * ---------------------------------------------------------------------
 * THEME: Virtual identity.
 * Kept from the original game, with three improvements:
 *  1. Account records (salt + SHA-256 digest) moved from a cookie to
 *     localStorage. Cookies are limited to ~4 KB and are sent with every
 *     HTTP request, so they should only carry the small session values.
 *     Old cookie-based accounts are migrated automatically.
 *  2. A session is only restored if the session-token cookie matches the
 *     token stored for that account (stops someone just editing the
 *     "panda_user" cookie to become another player).
 *  3. Each identity gets its own save game (see ProgressStore).
 *
 * Limitation (discussed in the video): this is client-side only. A real
 * system would verify passwords on a server and use HttpOnly cookies.
 * ===================================================================== */

class AuthIdentityService {
  static ACCOUNTS_KEY = "pba_accounts";

  static generateSalt() {
    if (window.crypto?.getRandomValues) {
      const arr = new Uint8Array(12);
      window.crypto.getRandomValues(arr);
      return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
    }
    return Math.random().toString(16).slice(2, 14);
  }

  static async sha256(text) {
    if (window.crypto?.subtle) {
      const buf = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
      return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
    }
    // Fallback for insecure contexts without SubtleCrypto (FNV-1a, NOT cryptographic).
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
    return "fnv1a_" + (h >>> 0).toString(16);
  }

  static getAccounts() {
    let accounts = LocalStore.get(this.ACCOUNTS_KEY, null);
    if (!accounts) {
      // Migrate accounts created by the original version (stored in a cookie).
      accounts = CookieStorageRepository.getJSON("panda_accounts", {}) || {};
      LocalStore.set(this.ACCOUNTS_KEY, accounts);
      CookieStorageRepository.deleteCookie("panda_accounts");
    }
    return accounts;
  }

  static saveAccounts(accounts) { LocalStore.set(this.ACCOUNTS_KEY, accounts); }

  static validateUsername(username) {
    if (!/^[A-Za-z0-9_\-]{3,18}$/.test(username)) {
      throw new Error("Username must be 3–18 letters, numbers, _ or -.");
    }
  }

  static async ensureDemoAccount() {
    const accounts = this.getAccounts();
    if (!accounts.panda) {
      const salt = this.generateSalt();
      const hash = await this.sha256(`${salt}:1234`);
      accounts.panda = { salt, hash, highScore: 0, createdAt: new Date().toISOString() };
      this.saveAccounts(accounts);
    }
    return accounts;
  }

  static async register(username, password, days = 30) {
    this.validateUsername(username);
    if (password.length < 4) throw new Error("Password must be at least 4 characters.");
    const accounts = await this.ensureDemoAccount();
    if (accounts[username]) throw new Error("Username already exists – switch to Login.");
    const salt = this.generateSalt();
    const hash = await this.sha256(`${salt}:${password}`);
    accounts[username] = { salt, hash, highScore: 0, createdAt: new Date().toISOString() };
    this.saveAccounts(accounts);
    Bus.emit("auth:registered", { username });
    return this.createSession(username, days);
  }

  static async login(username, password, days = 30) {
    const accounts = await this.ensureDemoAccount();
    const record = accounts[username];
    if (!record) throw new Error("Account not found – try 'Create Account'.");
    const candidateHash = await this.sha256(`${record.salt}:${password}`);
    if (candidateHash !== record.hash) {
      Bus.emit("auth:failed", { username });
      throw new Error("Incorrect password.");
    }
    return this.createSession(username, days);
  }

  static createSession(username, days = 30) {
    const sessionToken = this.generateSalt() + this.generateSalt();
    const accounts = this.getAccounts();
    if (accounts[username]) {
      accounts[username].sessionToken = sessionToken;
      accounts[username].lastLogin = new Date().toISOString();
      this.saveAccounts(accounts);
    }
    CookieStorageRepository.setCookie("panda_user", username, days);
    CookieStorageRepository.setCookie("bp_session", sessionToken, days);
    Bus.emit("auth:login", { username, persistent: days > 0 });
    return { username, sessionToken };
  }

  /** Restores the identity from cookies if the session token is valid. */
  static restoreSession() {
    const username = CookieStorageRepository.getCookie("panda_user");
    const token = CookieStorageRepository.getCookie("bp_session");
    if (!username || !token) return null;
    const record = this.getAccounts()[username];
    if (!record || !record.sessionToken || record.sessionToken !== token) {
      CookieStorageRepository.deleteCookie("panda_user");
      CookieStorageRepository.deleteCookie("bp_session");
      Bus.emit("auth:sessionRejected", { username });
      return null;
    }
    Bus.emit("auth:restored", { username });
    return username;
  }

  static logout() {
    const prev = CookieStorageRepository.getCookie("panda_user");
    const accounts = this.getAccounts();
    if (prev && accounts[prev]) { delete accounts[prev].sessionToken; this.saveAccounts(accounts); }
    CookieStorageRepository.deleteCookie("panda_user");
    CookieStorageRepository.deleteCookie("bp_session");
    Bus.emit("auth:logout", { username: prev });
  }

  static getHighScore(username) {
    if (!username) return Number(CookieStorageRepository.getCookie("panda_guest_highscore") || 0);
    return this.getAccounts()[username]?.highScore || 0;
  }

  static saveHighScore(username, score) {
    if (!username) {
      if (score > this.getHighScore(null)) CookieStorageRepository.setCookie("panda_guest_highscore", String(score), 60);
      return;
    }
    const accounts = this.getAccounts();
    if (accounts[username] && score > (accounts[username].highScore || 0)) {
      accounts[username].highScore = score;
      this.saveAccounts(accounts);
    }
  }
}
