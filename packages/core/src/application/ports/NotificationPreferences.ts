/** A browser's Web Push subscription (from PushSubscription.toJSON()). */
export interface PushSubscriptionInput {
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent: string | null;
}

/** The signed-in user's notification settings. */
export interface NotificationPreferencesRepository {
  savePushSubscription(input: PushSubscriptionInput): Promise<void>;
  removePushSubscription(endpoint: string): Promise<void>;
  /** Devices with push turned on. */
  countPushDevices(): Promise<number>;
  emailEnabled(): Promise<boolean>;
  setEmailEnabled(enabled: boolean): Promise<void>;
}
