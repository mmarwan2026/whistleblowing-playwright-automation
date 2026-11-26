import 'dotenv/config';

export interface EnvironmentConfig {
  name: string;
  publicUrl: string;
  staffUrl: string;
}

function normalizeUrl(url: string): string {
  return url.replace(/\/+$/, '');
}

export function getEnvironment(): EnvironmentConfig {
  const name = process.env.TEST_ENV?.trim().toLowerCase() || 'qa';
  const prefix = name.toUpperCase();

  const publicUrl = process.env[`${prefix}_BASE_URL`]?.trim() || process.env.BASE_URL?.trim();
  const staffUrl = process.env[`${prefix}_STAFF_URL`]?.trim() || process.env.STAFF_URL?.trim();

  if (!publicUrl) {
    throw new Error(`${prefix}_BASE_URL or BASE_URL is required in .env`);
  }

  if (!staffUrl) {
    throw new Error(`${prefix}_STAFF_URL or STAFF_URL is required in .env`);
  }


  return {
    name,
    publicUrl: normalizeUrl(publicUrl),
    staffUrl: normalizeUrl(staffUrl)
  };
}
