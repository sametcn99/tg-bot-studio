/**
 * Domain shape for session row.
 */
export interface SessionEntity {
  id: string;
  ip: string;
  user_agent: string | null;
  browser: string;
  os: string;
  device_type: string;
  created_at: string;
  last_active_at: string;
  is_revoked: number;
  operator_id?: string | null;
  operator_token_fingerprint?: string | null;
}

/**
 * Domain shape for security log row.
 */
export interface SecurityLogEntity {
  id: string;
  event: string;
  ip: string | null;
  user_agent: string | null;
  details: string | null;
  created_at: string;
}
