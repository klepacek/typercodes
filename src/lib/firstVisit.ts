const VISITED_KEY = "typercodes:visited";
const FIRST_SESSION_KEY = "typercodes:first_visit_session";

export function isFirstVisitSession(): boolean {
  if (typeof window === "undefined") return true;
  try {
    if (window.sessionStorage.getItem(FIRST_SESSION_KEY) === "1") return true;
    if (window.localStorage.getItem(VISITED_KEY) === "1") return false;
    window.localStorage.setItem(VISITED_KEY, "1");
    window.sessionStorage.setItem(FIRST_SESSION_KEY, "1");
    return true;
  } catch {
    return false;
  }
}
