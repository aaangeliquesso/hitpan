export interface VanityItem {
  id: string;
  user_id: string;
  name: string;
  brand: string;
  variant?: string;
  category: string;
  price?: number;
  rating?: number;
  acquisition_type: 'bought' | 'gifted';
  acquired_on: string;
  date_year?: number | null;
  date_month?: number | null;
  date_day?: number | null;
  date_precision?: 'year' | 'month' | 'day' | null;
  purchases?: PurchaseEntry[];
  status: 'active' | 'finished' | 'decluttered';
  current_progress: number;
  progress_percentage?: number | null;
  image_url?: string | null;
  progress_logs?: Pick<
    ProgressLog,
    'photo_url' | 'logged_at' | 'progress_percentage' | 'purchase_id'
  >[];
  created_at: string;
  updated_at: string;
}

export interface PurchaseEntry {
  id: string;
  purchaseNumber: number;
  isGift: boolean;
  price: number | null;
  date: {
    year: number;
    month?: number;
    day?: number;
  };
  status: 'in_progress' | 'finished';
  progress?: number;
  finishReason?: 'giveaway' | 'trash' | null;
  finishNote?: string | null;
  finishedAt?: string | null;
  progressLogs: ProgressLog[];
}

export interface ProgressLog {
  id: string;
  vanity_item_id: string;
  user_id: string;
  photo_url: string | null;
  progress_percentage: number;
  notes?: string;
  logged_at: string;
  purchase_id?: string | null;
}

export interface WishlistItem {
  id: string;
  user_id: string;
  item_name: string;
  year: number;
  month_name: string;
  day: number;
  row_number?: number;
  is_bought: boolean;
  is_need: boolean;
  created_at: string;
}
