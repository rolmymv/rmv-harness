// ES: Proveedor de clave fija para tests de infraestructura.
//     NO deriva desde env — usa un secreto de prueba determinista.
//     NUNCA usar en producción.
// EN: Fixed key provider for infrastructure tests.
//     Does NOT derive from env — uses a deterministic test secret.
//     NEVER use in production.

import { scryptSync } from 'node:crypto';
import type { SecureKeyProvider } from '../ports/secure-key-provider.ts';

const KEY_LEN = 32;

export class FixedKeyProvider implements SecureKeyProvider {
  private readonly _key: Buffer;

  /**
   * ES: Deriva una clave de 32 bytes del secreto dado usando scryptSync.
   *     Permite crear providers con secretos distintos para tests de rotación.
   * EN: Derives a 32-byte key from the given secret using scryptSync.
   *     Allows creating providers with different secrets for rotation tests.
   */
  constructor(secret: string = 'test-secret-for-tests-only') {
    this._key = scryptSync(secret, 'test-salt-v1', KEY_LEN) as Buffer;
  }

  getKey(): Buffer {
    return Buffer.from(this._key);
  }
}
