import bcrypt from 'bcryptjs';

export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(12);
  return bcrypt.hash(password, salt);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateSecureRandomString(length: number = 32): string {
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
}

export function generateApiKey(): { key: string; hash: string; prefix: string } {
  const key = `gs_${generateSecureRandomString(32)}`;
  const prefix = key.substring(0, 8);
  const hash = crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)).then(buffer => {
    return Array.from(new Uint8Array(buffer), b => b.toString(16).padStart(2, '0')).join('');
  });
  
  return {
    key,
    hash: hash.toString(),
    prefix
  };
}