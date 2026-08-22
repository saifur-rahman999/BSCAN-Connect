import { hash, verify } from "@node-rs/argon2";

export const argon2idOptions = {
  algorithm: 2,
  version: 1,
  memoryCost: 65_536,
  timeCost: 3,
  parallelism: 4,
  outputLen: 32,
} as const;

export function hashPassword(password: string) {
  return hash(password, argon2idOptions);
}

export function verifyPassword({
  hash: passwordHash,
  password,
}: {
  hash: string;
  password: string;
}) {
  return verify(passwordHash, password, argon2idOptions);
}
