// ============================================================================
// ES: Superficie de firma del Tech Lead — review del Pull Request de GitHub (F3).
//     Lee el estado del review vía un runner inyectable (`gh`/API) y lo mapea a
//     un estado de firma. Fail-closed: cualquier error → pending con error.
// EN: Tech Lead signing surface — GitHub Pull Request review (F3). Reads the
//     review state via an injectable runner (`gh`/API) and maps it to a
//     signature state. Fail-closed: any error → pending with error.
// ============================================================================
import { sanitize } from "../security.mjs";

// ES: Mapa estado-review-GitHub → estado-firma. EN: GitHub-review → signature state.
const REVIEW_MAP = {
  APPROVED: "approved",
  CHANGES_REQUESTED: "changes-requested",
};

// ----------------------------------------------------------------------------
// ES: `ghRunner.latestReview(pr)` debe devolver { state, author, commitVersion }
//     o lanzar. Inyectable para testear sin `gh` real. Un estado de review no
//     mapeado (COMMENTED, DISMISSED, etc.) → pending (fail-closed).
// EN: `ghRunner.latestReview(pr)` must return { state, author, commitVersion }
//     or throw. Injectable to test without real `gh`. An unmapped review state
//     (COMMENTED, DISMISSED, etc.) → pending (fail-closed).
// ----------------------------------------------------------------------------
export async function readTechLeadSignature({ pr, ghRunner }) {
  try {
    const review = await ghRunner.latestReview(pr);
    return {
      state: REVIEW_MAP[review?.state] ?? "pending",
      actor: review?.author ?? null,
      version: review?.commitVersion ?? null,
      error: null,
    };
  } catch (err) {
    // ES: error de lectura → NO aprobado, con mensaje saneado / EN: read error → NOT approved, sanitized
    return { state: "pending", actor: null, version: null, error: sanitize(err?.message) || "READ_ERROR" };
  }
}
