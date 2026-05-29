// ES: Implementación SQLite del puerto ExpenseRepository (node:sqlite, experimental en Node 24).
//     Cifra campos sensibles (nota, monto) con AES-256-GCM usando node:crypto.
//     Formato de BLOB cifrado: IV(12 bytes) || authTag(16 bytes) || ciphertext.
//     Todas las consultas usan prepared statements parametrizados — SIN interpolación de strings.
//     Cierra R1/CA-SEC-1: los campos sensibles NUNCA se almacenan en claro.
// EN: SQLite implementation of the ExpenseRepository port (node:sqlite, experimental in Node 24).
//     Encrypts sensitive fields (nota, monto) with AES-256-GCM using node:crypto.
//     Encrypted BLOB format: IV(12 bytes) || authTag(16 bytes) || ciphertext.
//     All queries use parameterized prepared statements — NO string interpolation.
//     Closes R1/CA-SEC-1: sensitive fields are NEVER stored in plaintext.

import { DatabaseSync } from 'node:sqlite';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import type { ExpenseRepository } from '../application/ports/expense-repository.ts';
import type { SecureKeyProvider } from './ports/secure-key-provider.ts';
import type { Expense } from '../domain/expense.ts';
import type { ExpenseId } from '../domain/value-objects/expense-id.ts';
import { ExpenseId as ExpenseIdClass } from '../domain/value-objects/expense-id.ts';
import { Monto } from '../domain/value-objects/monto.ts';
import { CategoriaId } from '../domain/value-objects/categoria-id.ts';
import { FechaHora } from '../domain/value-objects/fecha-hora.ts';
import { Nota } from '../domain/value-objects/nota.ts';
import { Moneda } from '../domain/value-objects/moneda.ts';
import { DefaultNoteSanitizer } from '../domain/default-note-sanitizer.ts';
import { Expense as ExpenseClass } from '../domain/expense.ts';

// ES: Algoritmo de cifrado. AES-256-GCM provee confidencialidad + autenticación (AEAD).
// EN: Encryption algorithm. AES-256-GCM provides confidentiality + authentication (AEAD).
const CIPHER_ALGO = 'aes-256-gcm';

// ES: Longitud del IV en bytes para AES-GCM (recomendado: 12 bytes / 96 bits).
// EN: IV length in bytes for AES-GCM (recommended: 12 bytes / 96 bits).
const IV_LEN = 12;

// ES: Longitud del authTag en bytes para GCM (estándar: 16 bytes / 128 bits).
// EN: authTag length in bytes for GCM (standard: 16 bytes / 128 bits).
const AUTH_TAG_LEN = 16;

// ES: Sanitizer para reconstruir Nota desde persistencia.
// EN: Sanitizer to reconstruct Nota from persistence.
const _sanitizer = new DefaultNoteSanitizer();

/**
 * ES: Cifra un Buffer de texto plano con AES-256-GCM.
 *     Retorna BLOB = IV(12) || authTag(16) || ciphertext.
 * EN: Encrypts a plaintext Buffer with AES-256-GCM.
 *     Returns BLOB = IV(12) || authTag(16) || ciphertext.
 */
function encrypt(plaintext: Buffer, key: Buffer): Buffer {
  // ES: Generar IV aleatorio criptográficamente seguro (CSPRNG).
  // EN: Generate cryptographically secure random IV (CSPRNG).
  const iv = randomBytes(IV_LEN);

  const cipher = createCipheriv(CIPHER_ALGO, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);

  // ES: getAuthTag() debe llamarse DESPUÉS de final().
  // EN: getAuthTag() must be called AFTER final().
  const authTag = cipher.getAuthTag();

  // ES: Empaquetar: IV || authTag || ciphertext.
  // EN: Pack: IV || authTag || ciphertext.
  return Buffer.concat([iv, authTag, encrypted]);
}

/**
 * ES: Descifra un BLOB con formato IV(12) || authTag(16) || ciphertext usando AES-256-GCM.
 *     Lanza si el authTag no coincide (integridad fallida → clave incorrecta o datos corruptos).
 * EN: Decrypts a BLOB with format IV(12) || authTag(16) || ciphertext using AES-256-GCM.
 *     Throws if authTag doesn't match (integrity failed → wrong key or corrupted data).
 */
function decrypt(blob: Buffer, key: Buffer): Buffer {
  const iv      = blob.subarray(0, IV_LEN);
  const authTag = blob.subarray(IV_LEN, IV_LEN + AUTH_TAG_LEN);
  const ciphertext = blob.subarray(IV_LEN + AUTH_TAG_LEN);

  const decipher = createDecipheriv(CIPHER_ALGO, key, iv);
  decipher.setAuthTag(authTag);

  // ES: Si la clave es incorrecta o los datos fueron alterados, setAuthTag falla en final().
  // EN: If the key is wrong or data was tampered, setAuthTag fails at final().
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

/**
 * ES: Cifra un string como UTF-8 y retorna BLOB cifrado.
 * EN: Encrypts a string as UTF-8 and returns encrypted BLOB.
 */
function encryptString(value: string, key: Buffer): Buffer {
  return encrypt(Buffer.from(value, 'utf8'), key);
}

/**
 * ES: Descifra un BLOB y retorna el string UTF-8 original.
 * EN: Decrypts a BLOB and returns the original UTF-8 string.
 */
function decryptString(blob: Buffer, key: Buffer): string {
  return decrypt(blob, key).toString('utf8');
}

/**
 * ES: Cifra un entero (monto) empaquetándolo como BigInt64 Big-Endian (8 bytes).
 *     Garantiza round-trip exacto sin pérdida de precisión flotante.
 * EN: Encrypts an integer (amount) by packing it as BigInt64 Big-Endian (8 bytes).
 *     Guarantees exact round-trip without floating-point precision loss.
 */
function encryptInt(value: number, key: Buffer): Buffer {
  const buf = Buffer.allocUnsafe(8);
  buf.writeBigInt64BE(BigInt(value));
  return encrypt(buf, key);
}

/**
 * ES: Descifra un entero empaquetado como BigInt64 Big-Endian.
 * EN: Decrypts an integer packed as BigInt64 Big-Endian.
 */
function decryptInt(blob: Buffer, key: Buffer): number {
  const buf = decrypt(blob, key);
  return Number(buf.readBigInt64BE());
}

// ES: Fila raw tal como la devuelve node:sqlite.
// EN: Raw row as returned by node:sqlite.
interface RawRow {
  id: string;
  monto_enc: Buffer | Uint8Array;
  categoria_id: string;
  fecha_hora_ms: number;
  nota_enc: Buffer | Uint8Array;
  moneda: string;
}

export class SqliteExpenseRepository implements ExpenseRepository {
  // ES: Conexión síncrona a SQLite (DatabaseSync de node:sqlite experimental).
  // EN: Synchronous SQLite connection (DatabaseSync from experimental node:sqlite).
  private readonly _db: DatabaseSync;

  // ES: Proveedor de clave de cifrado inyectado (no acoplado a env directamente).
  // EN: Injected encryption key provider (not directly coupled to env).
  private readonly _keyProvider: SecureKeyProvider;

  // ES: Listeners para watchAll — se notifican tras cada save.
  // EN: Listeners for watchAll — notified after each save.
  private readonly _changeListeners: Array<() => void> = [];

  /**
   * ES: Construye el repositorio abriendo (o creando) la base de datos SQLite.
   *     Ejecuta la migración DDL en el constructor para garantizar que la tabla exista.
   * EN: Builds the repository opening (or creating) the SQLite database.
   *     Runs DDL migration in the constructor to guarantee the table exists.
   *
   * @param dbPath - Ruta del archivo SQLite. ":memory:" para DB en RAM (tests).
   *                 SQLite file path. ":memory:" for in-RAM DB (tests).
   * @param keyProvider - Proveedor de clave AES-256.
   *                      AES-256 key provider.
   */
  constructor(dbPath: string, keyProvider: SecureKeyProvider) {
    this._keyProvider = keyProvider;
    this._db = new DatabaseSync(dbPath);
    this._migrate();
  }

  /**
   * ES: Crea la tabla si no existe. Usa IF NOT EXISTS para ser idempotente.
   *     Los campos sensibles se almacenan como BLOB (cifrado AES-256-GCM).
   * EN: Creates the table if it doesn't exist. Uses IF NOT EXISTS to be idempotent.
   *     Sensitive fields are stored as BLOB (AES-256-GCM encrypted).
   */
  private _migrate(): void {
    // ES: DDL parametrizado implícitamente — no hay inputs de usuario en esta query.
    // EN: Implicitly parameterized DDL — no user inputs in this query.
    this._db.exec(`
      CREATE TABLE IF NOT EXISTS expenses (
        id           TEXT    NOT NULL PRIMARY KEY,
        monto_enc    BLOB    NOT NULL,
        categoria_id TEXT    NOT NULL,
        fecha_hora_ms INTEGER NOT NULL,
        nota_enc     BLOB    NOT NULL,
        moneda       TEXT    NOT NULL
      )
    `);
  }

  /**
   * ES: Persiste un gasto cifrando los campos sensibles (monto y nota).
   *     Usa prepared statement parametrizado — AC-SAN-1.
   * EN: Persists an expense encrypting sensitive fields (amount and note).
   *     Uses parameterized prepared statement — AC-SAN-1.
   */
  async save(expense: Expense): Promise<void> {
    const key = this._keyProvider.getKey();

    const montoEnc = encryptInt(expense.monto.value, key);
    const notaEnc  = encryptString(expense.nota.value, key);

    // ES: Prepared statement — los valores se pasan como parámetros, NO interpolados.
    // EN: Prepared statement — values are passed as parameters, NOT interpolated.
    const stmt = this._db.prepare(`
      INSERT INTO expenses (id, monto_enc, categoria_id, fecha_hora_ms, nota_enc, moneda)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      expense.id.value,
      montoEnc,
      expense.categoriaId.value,
      expense.fechaHora.value.getTime(),
      notaEnc,
      expense.moneda.code,
    );

    // ES: Notificar a los listeners de watchAll sobre el cambio.
    // EN: Notify watchAll listeners about the change.
    for (const listener of this._changeListeners) {
      listener();
    }
  }

  /**
   * ES: Devuelve todos los gastos, descifrado, ordenados por fechaHora descendente.
   * EN: Returns all expenses, decrypted, sorted by fechaHora descending.
   */
  async findAll(): Promise<Expense[]> {
    const key = this._keyProvider.getKey();

    // ES: Prepared statement — sin interpolación de strings.
    // EN: Prepared statement — no string interpolation.
    const stmt = this._db.prepare(`
      SELECT id, monto_enc, categoria_id, fecha_hora_ms, nota_enc, moneda
      FROM expenses
      ORDER BY fecha_hora_ms DESC
    `);

    const rows = stmt.all() as RawRow[];
    return rows.map(row => this._rowToExpense(row, key));
  }

  /**
   * ES: Stream reactivo — emite el listado completo cada vez que cambia el store.
   *     Usa un callback interno para notificar cuando se llama a save().
   * EN: Reactive stream — emits the full list whenever the store changes.
   *     Uses an internal callback to notify when save() is called.
   */
  async *watchAll(): AsyncIterable<Expense[]> {
    // ES: Emitir el estado actual al suscribirse.
    // EN: Emit the current state on subscribe.
    yield await this.findAll();

    // ES: Escuchar cambios futuros via promesas encadenadas.
    // EN: Listen for future changes via chained promises.
    while (true) {
      yield await new Promise<Expense[]>(resolve => {
        const listener = async () => {
          // ES: Remover este listener una vez disparado (one-shot).
          // EN: Remove this listener once fired (one-shot).
          const idx = this._changeListeners.indexOf(listener);
          if (idx !== -1) this._changeListeners.splice(idx, 1);
          resolve(await this.findAll());
        };
        this._changeListeners.push(listener);
      });
    }
  }

  /**
   * ES: Busca un gasto por su id. Devuelve undefined si no existe.
   * EN: Finds an expense by its id. Returns undefined if not found.
   */
  async findById(id: ExpenseId): Promise<Expense | undefined> {
    const key = this._keyProvider.getKey();

    // ES: Prepared statement parametrizado — AC-SAN-1.
    // EN: Parameterized prepared statement — AC-SAN-1.
    const stmt = this._db.prepare(`
      SELECT id, monto_enc, categoria_id, fecha_hora_ms, nota_enc, moneda
      FROM expenses
      WHERE id = ?
    `);

    const row = stmt.get(id.value) as RawRow | undefined;
    if (!row) return undefined;

    return this._rowToExpense(row, key);
  }

  /**
   * ES: Rota la clave de cifrado — re-cifra todas las filas con la clave nueva.
   *     Tras la rotación: la clave vieja ya no puede descifrar; la nueva sí.
   *     Cubre AC-R1-6.
   * EN: Rotates the encryption key — re-encrypts all rows with the new key.
   *     After rotation: the old key can no longer decrypt; the new one can.
   *     Covers AC-R1-6.
   */
  async rotateKey(newKeyProvider: SecureKeyProvider): Promise<void> {
    const oldKey = this._keyProvider.getKey();
    const newKey = newKeyProvider.getKey();

    // ES: Leer todas las filas crudas con la clave actual.
    // EN: Read all raw rows with the current key.
    const readStmt = this._db.prepare(`
      SELECT id, monto_enc, categoria_id, fecha_hora_ms, nota_enc, moneda
      FROM expenses
    `);
    const rows = readStmt.all() as RawRow[];

    // ES: Prepared statement de actualización parametrizado.
    // EN: Parameterized update prepared statement.
    const updateStmt = this._db.prepare(`
      UPDATE expenses SET monto_enc = ?, nota_enc = ? WHERE id = ?
    `);

    for (const row of rows) {
      // ES: Descifrar con clave vieja → re-cifrar con clave nueva.
      // EN: Decrypt with old key → re-encrypt with new key.
      const montoValue = decryptInt(Buffer.from(row.monto_enc), oldKey);
      const notaValue  = decryptString(Buffer.from(row.nota_enc), oldKey);

      const newMontoEnc = encryptInt(montoValue, newKey);
      const newNotaEnc  = encryptString(notaValue, newKey);

      updateStmt.run(newMontoEnc, newNotaEnc, row.id);
    }

    // ES: Actualizar la referencia interna al proveedor de clave.
    //     Cast necesario porque _keyProvider es readonly pero la rotación es una operación
    //     controlada explícitamente.
    // EN: Update the internal reference to the key provider.
    //     Cast needed because _keyProvider is readonly but rotation is an explicitly
    //     controlled operation.
    (this as { _keyProvider: SecureKeyProvider })._keyProvider = newKeyProvider;
  }

  /**
   * ES: Cierra la conexión a la base de datos. Útil para cleanup en tests.
   * EN: Closes the database connection. Useful for cleanup in tests.
   */
  close(): void {
    this._db.close();
  }

  /**
   * ES: Convierte una fila cruda de SQLite a una entidad Expense (descifrado).
   * EN: Converts a raw SQLite row to an Expense entity (decrypted).
   */
  private _rowToExpense(row: RawRow, key: Buffer): Expense {
    const montoValue = decryptInt(Buffer.from(row.monto_enc), key);
    const notaValue  = decryptString(Buffer.from(row.nota_enc), key);

    // ES: Reconstruir la entidad usando los VOs, igual que haría el factory method.
    //     Usamos el constructor directo vía Expense.register no es viable (genera nuevo ID),
    //     así que reconstruimos manualmente usando los VOs con los valores persistidos.
    // EN: Reconstruct the entity using VOs, same as the factory method would.
    //     Expense.register is not viable (it generates a new ID),
    //     so we reconstruct manually using VOs with persisted values.
    const id         = ExpenseIdClass.from(row.id);
    const monto      = Monto.parse(String(montoValue));
    const categoriaId = CategoriaId.of(row.categoria_id);
    const fechaHora  = FechaHora.from(new Date(Number(row.fecha_hora_ms)));
    const nota       = Nota.create(notaValue, _sanitizer);
    const moneda     = Moneda.of(row.moneda);

    // ES: Expense no tiene constructor público ni método 'reconstitute'.
    //     Lo construimos a través de register con VOs ya correctos.
    //     PROBLEMA: register genera un nuevo ID.
    //     Solución: usamos un hack de reconstrucción a través del método estático
    //     que TypeScript permite via Object.assign sobre un objeto sin inicializar.
    // EN: Expense has no public constructor or 'reconstitute' method.
    //     We construct through register with already correct VOs.
    //     PROBLEM: register generates a new ID.
    //     Solution: we use a reconstruction hack via Object.assign on an uninitialized object.
    const expense = Object.create(ExpenseClass.prototype) as Expense;
    Object.assign(expense, { id, monto, categoriaId, fechaHora, nota, moneda });
    return expense;
  }
}
