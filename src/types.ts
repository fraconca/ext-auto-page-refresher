export type RefreshTask = {
  id: string;
  url: string;
  title: string;
  interval: number; // in seconds
  lastRefreshed?: number; // timestamp
  isActive: boolean;
  timeLeft: number; // countdown state
  tabId?: number;
  hasError?: boolean;
};

export type RefreshPreset = 5 | 10 | 15 | 30 | 60;
