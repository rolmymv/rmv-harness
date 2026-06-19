# ES: Variables de la plantilla — SIN valores sensibles ni defaults de secretos.
# EN: Template variables — NO sensitive values nor secret defaults.

variable "project" {
  description = "ES: ID del proyecto GCP / EN: GCP project ID"
  type        = string
}

variable "region" {
  description = "ES: región de despliegue / EN: deployment region"
  type        = string
  default     = "us-central1"
}
