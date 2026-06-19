# ============================================================================
# ES: Stack canónico GCP — Cloud Function 2nd gen + Firestore + Secret.
#     EJEMPLAR POR DISEÑO: secreto por referencia (nunca literal), service account
#     dedicada (least-privilege), cifrado en reposo por default, límite de instancias.
# EN: GCP canonical stack — Cloud Function 2nd gen + Firestore + Secret.
#     EXEMPLARY BY DESIGN: referenced secret (never literal), dedicated service
#     account (least-privilege), encryption at rest by default, instance cap.
# ============================================================================

# ES: Secreto referenciado — sin valor en el código. EN: Referenced secret — no value in code.
resource "google_secret_manager_secret" "app" {
  secret_id = "app-secret" # S1
  replication { auto {} }
}

# ES: Firestore nativo — cifrado en reposo por default. EN: Native Firestore — encrypted at rest by default.
resource "google_firestore_database" "db" {
  name        = "(default)"
  location_id = var.region
  type        = "FIRESTORE_NATIVE" # S3
}

# ES: Service account dedicada para la función (least-privilege). EN: Dedicated SA for the function.
resource "google_service_account" "fn_sa" {
  account_id   = "api-fn-sa" # S2
  display_name = "API function service account"
}

# ES: Acceso mínimo al secreto para la SA. EN: Minimal secret access for the SA.
resource "google_secret_manager_secret_iam_member" "fn_secret_access" {
  secret_id = google_secret_manager_secret.app.secret_id
  role      = "roles/secretmanager.secretAccessor" # S2 — ES: rol mínimo / EN: minimal role
  member    = "serviceAccount:${google_service_account.fn_sa.email}"
}

# ES: Función HTTP 2nd gen. EN: 2nd gen HTTP function.
resource "google_cloudfunctions2_function" "api" {
  name     = "api"
  location = var.region

  build_config {
    runtime     = "nodejs20"
    entry_point = "health"
  }

  service_config {
    max_instance_count    = 10 # S4 — ES: límite anti-runaway / EN: anti-runaway cap
    available_memory      = "256M"
    timeout_seconds       = 60
    service_account_email = google_service_account.fn_sa.email

    # ES: Secreto inyectado por referencia — nunca un literal. EN: Secret injected by reference — never a literal.
    secret_environment_variables { # S1
      key        = "APP_SECRET"
      project_id = var.project
      secret     = google_secret_manager_secret.app.secret_id
      version    = "latest"
    }
  }
}
