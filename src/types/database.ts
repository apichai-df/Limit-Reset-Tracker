export type UserRole = "admin" | "user";
export type UserStatus = "active" | "disabled";
export type NotificationType = "reminder" | "reset_complete";
export type NotificationJobStatus =
  | "pending"
  | "processing"
  | "sent"
  | "failed"
  | "cancelled";
export type NotificationHistoryStatus = "sent" | "failed";

export interface ProfileRow {
  id: string;
  username: string;
  display_name: string;
  role: UserRole;
  status: UserStatus;
  must_change_password: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TrackedAccountRow {
  id: string;
  user_id: string;
  email: string;
  label: string | null;
  notes: string | null;
  reset_duration_seconds: number;
  reset_at: string;
  reset_cycle_id: string;
  created_at: string;
  updated_at: string;
}

export interface TelegramConnectionRow {
  id: string;
  user_id: string;
  telegram_chat_id: string | null;
  telegram_user_id: string | null;
  telegram_username: string | null;
  verified: boolean;
  enabled: boolean;
  connected_at: string | null;
  updated_at: string;
}

export interface TelegramLinkTokenRow {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: string;
  used_at: string | null;
  created_at: string;
}

export interface NotificationPreferenceRow {
  id: string;
  user_id: string;
  account_id: string;
  notify_at_reset: boolean;
  enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface ReminderIntervalRow {
  id: string;
  account_id: string;
  offset_seconds: number;
  enabled: boolean;
  created_at: string;
}

export interface NotificationJobRow {
  id: string;
  user_id: string;
  account_id: string;
  reset_cycle_id: string;
  notification_type: NotificationType;
  offset_seconds: number;
  scheduled_at: string;
  status: NotificationJobStatus;
  attempt_count: number;
  next_attempt_at: string | null;
  processing_started_at: string | null;
  sent_at: string | null;
  last_error: string | null;
  created_at: string;
}

export interface NotificationHistoryRow {
  id: string;
  user_id: string;
  account_id: string | null;
  account_email: string;
  reset_cycle_id: string;
  notification_type: NotificationType;
  scheduled_at: string | null;
  message: string;
  status: NotificationHistoryStatus;
  error_message: string | null;
  sent_at: string;
  created_at: string;
}

export interface AdminAuditLogRow {
  id: string;
  admin_user_id: string | null;
  action: string;
  target_user_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

export interface DefaultRemindersSetting {
  offsets_seconds: number[];
  notify_at_reset: boolean;
}

export interface SystemSettingRow {
  id: string;
  setting_key: string;
  setting_value: DefaultRemindersSetting | Record<string, unknown>;
  updated_at: string;
}
