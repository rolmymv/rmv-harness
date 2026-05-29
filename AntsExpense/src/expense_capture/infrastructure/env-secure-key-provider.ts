// ES: Implementación del puerto SecureKeyProvider que lee el secreto de RMV_DB_KEY
//     y deriva una clave de 32 bytes usando scryptSync (PBKDF resistente a fuerza bruta).
//     NUNCA hardcodea la clave. Lanza si la variable de entorno no está definida.
// EN: Implementation of SecureKeyProvider that reads the secret from RMV_DB_KEY
//     and derives a 32-byte key using scryptSync (brute-force-resistant PBKDF).
//     NEVER hardcodes the key. Throws if the environment variable is not defined.

import { scryptSync } from 'node:crypto';
import type { SecureKeyProvider } from './ports/secure-key-provider.ts';

// ES: Salt fijo por aplicación — no es un secreto; su propósito es separar dominios de clave.
//     En producción idealmente vendría de configuración, pero es aceptable como constante
//     ya que el secreto real (RMV_DB_KEY) provee la entropía.
// EN: Application-fixed salt — not a secret; its purpose is to separate key domains.
//     In production would ideally come from config, but acceptable as a constant
//     since the real secret (RMV_DB_KEY) provides entropy.
const APP_SALT = 'rmv-ants-expense-v1';

// ES: Longitud de la clave derivada en bytes (AES-256 requiere 32 bytes).
// EN: Derived key length in bytes (AES-256 requires 32 bytes).
const KEY_LEN = 32;

export class EnvSecureKeyProvider implements SecureKeyProvider {
  // ES: Clave derivada — se computa una sola vez en la construcción (lazy no necesario).
  // EN: Derived key — computed once at construction (lazy not needed).
  private readonly _key: Buffer;

  constructor() {
    // ES: Leer el secreto del entorno. Falla rápido si no está configurado.
    // EN: Read the secret from the environment. Fail fast if not configured.
    const secret = process.env['RMV_DB_KEY'];
    if (!secret || secret.trim() === '') {
      throw new Error(
        'EnvSecureKeyProvider: la variable de entorno RMV_DB_KEY no está definida o está vacía. ' +
        'Configura RMV_DB_KEY antes de iniciar la aplicación.',
      );
    }

    // ES: Derivar clave con scryptSync. N=16384 (2^14), r=8, p=1 son parámetros recomendados
    //     para uso interactivo. Produce exactamente KEY_LEN bytes (32).
    // EN: Derive key with scryptSync. N=16384 (2^14), r=8, p=1 are recommended parameters
    //     for interactive use. Produces exactly KEY_LEN bytes (32).
    this._key = scryptSync(secret, APP_SALT, KEY_LEN, { N: 16384, r: 8, p: 1 }) as Buffer;
  }

  /**
   * ES: Devuelve la clave derivada de 32 bytes. No expone el secreto original.
   * EN: Returns the derived 32-byte key. Does not expose the original secret.
   */
  getKey(): Buffer {
    // ES: Copia defensiva para que el receptor no pueda mutar la clave interna.
    // EN: Defensive copy so the recipient cannot mutate the internal key.
    return Buffer.from(this._key);
  }
}
