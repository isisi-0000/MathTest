import { INITIAL_FORMULAS } from "./mockData.js";

const STORAGE_KEYS = {
  formulas: "math_drill_formulas_v1",
  attempts: "math_drill_attempts_v1",
};

export class LocalProblemRepository {
  constructor(storage = window.localStorage) {
    this.storage = storage;
    this._seedIfNeeded();
  }

  _seedIfNeeded() {
    if (!this.storage.getItem(STORAGE_KEYS.formulas)) {
      this.storage.setItem(STORAGE_KEYS.formulas, JSON.stringify(INITIAL_FORMULAS));
    }
    if (!this.storage.getItem(STORAGE_KEYS.attempts)) {
      this.storage.setItem(STORAGE_KEYS.attempts, JSON.stringify([]));
    }
  }

  async listFormulas() {
    const raw = this.storage.getItem(STORAGE_KEYS.formulas);
    return raw ? JSON.parse(raw) : [];
  }

  async listAttempts(userId = "guest-local") {
    const raw = this.storage.getItem(STORAGE_KEYS.attempts);
    const list = raw ? JSON.parse(raw) : [];
    return list.filter((item) => item.userId === userId);
  }

  async saveAttempt(record) {
    const raw = this.storage.getItem(STORAGE_KEYS.attempts);
    const list = raw ? JSON.parse(raw) : [];
    list.unshift(record);
    this.storage.setItem(STORAGE_KEYS.attempts, JSON.stringify(list));
  }

  async exportAttemptsJson(userId = "guest-local") {
    const list = await this.listAttempts(userId);
    return JSON.stringify({ exportedAt: new Date().toISOString(), attempts: list }, null, 2);
  }
}
