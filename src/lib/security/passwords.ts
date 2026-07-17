import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const SCRYPT_COST = 32768;
const SCRYPT_BLOCK_SIZE = 8;
const SCRYPT_PARALLELIZATION = 1;
const SCRYPT_KEY_LENGTH = 64;
const SCRYPT_MAX_MEMORY = 64 * 1024 * 1024;
const MINIMUM_PASSWORD_BYTES = 12;
const MAXIMUM_PASSWORD_BYTES = 1024;

function derivePasswordKey(
  password: string,
  salt: Buffer,
  cost: number,
  blockSize: number,
  parallelization: number,
) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(
      password,
      salt,
      SCRYPT_KEY_LENGTH,
      {
        N: cost,
        r: blockSize,
        p: parallelization,
        maxmem: SCRYPT_MAX_MEMORY,
      },
      (error, derivedKey) => {
        if (error) {
          reject(error);
          return;
        }

        resolve(derivedKey);
      },
    );
  });
}

export async function hashPassword(password: string) {
  const passwordBytes = Buffer.byteLength(password, "utf8");
  if (
    passwordBytes < MINIMUM_PASSWORD_BYTES ||
    passwordBytes > MAXIMUM_PASSWORD_BYTES
  ) {
    throw new Error("Password must be between 12 and 1024 UTF-8 bytes");
  }

  const salt = randomBytes(16);
  const derivedKey = await derivePasswordKey(
    password,
    salt,
    SCRYPT_COST,
    SCRYPT_BLOCK_SIZE,
    SCRYPT_PARALLELIZATION,
  );

  return [
    "scrypt",
    SCRYPT_COST,
    SCRYPT_BLOCK_SIZE,
    SCRYPT_PARALLELIZATION,
    salt.toString("base64url"),
    derivedKey.toString("base64url"),
  ].join("$");
}

export async function verifyPassword(password: string, storedHash: string) {
  const [
    algorithm,
    costValue,
    blockSizeValue,
    parallelizationValue,
    salt,
    key,
  ] = storedHash.split("$");
  const cost = Number(costValue);
  const blockSize = Number(blockSizeValue);
  const parallelization = Number(parallelizationValue);

  if (
    algorithm !== "scrypt" ||
    cost !== SCRYPT_COST ||
    blockSize !== SCRYPT_BLOCK_SIZE ||
    parallelization !== SCRYPT_PARALLELIZATION ||
    !salt ||
    !key
  ) {
    return false;
  }

  try {
    const expectedKey = Buffer.from(key, "base64url");
    if (expectedKey.length !== SCRYPT_KEY_LENGTH) {
      return false;
    }

    const derivedKey = await derivePasswordKey(
      password,
      Buffer.from(salt, "base64url"),
      cost,
      blockSize,
      parallelization,
    );
    return timingSafeEqual(derivedKey, expectedKey);
  } catch {
    return false;
  }
}
