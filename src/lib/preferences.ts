export function readPreference(key: string, fallback: string) {
  try {
    return (
      localStorage.getItem("homora_" + key) ??
      localStorage.getItem("rm_" + key) ??
      fallback
    );
  } catch {
    return fallback;
  }
}
export function writePreference(key: string, value: string) {
  try {
    localStorage.setItem("homora_" + key, value);
  } catch {
    /* Storage can be disabled. */
  }
}
