// ES: Puerto de provisión de clave de cifrado. Abstrae el origen de la clave (env var, KMS, etc.)
//     para que SqliteExpenseRepository no dependa directamente del entorno.
// EN: Encryption key provision port. Abstracts the key source (env var, KMS, etc.)
//     so SqliteExpenseRepository does not depend directly on the environment.

export interface SecureKeyProvider {
  /**
   * ES: Devuelve una clave de 32 bytes derivada de forma segura (AES-256).
   *     NUNCA devuelve la clave hardcodeada; siempre usa derivación criptográfica.
   * EN: Returns a securely derived 32-byte key (AES-256).
   *     NEVER returns a hardcoded key; always uses cryptographic derivation.
   */
  getKey(): Buffer;
}
