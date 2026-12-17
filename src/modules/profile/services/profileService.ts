import type { User } from '@supabase/supabase-js';
import { supabase } from '../../../lib/supabase';
import type { VanityItem } from '../../../types';
import { isPanItemFinished } from '../../project-pan/progress';

const PROGRESS_PHOTOS_BUCKET = 'progress-photos';
const STORAGE_LIST_PAGE_SIZE = 100;
const STORAGE_REMOVE_BATCH_SIZE = 100;
const PROFILE_QUERY_PAGE_SIZE = 500;

export interface ProfileSummaryData {
  email: string | null;
  displayName: string | null;
  bio: string | null;
  memberSince: string | null;
  productsTracked: number;
  finishedProducts: number;
  wishlistItems: number;
  mostRecentActivity: string | null;
}

export class AccountDeletedSignOutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AccountDeletedSignOutError';
  }
}

function getDisplayName(user: User): string | null {
  const metadata = user.user_metadata;
  const displayName =
    metadata.display_name ?? metadata.full_name ?? metadata.name;

  return typeof displayName === 'string' && displayName.trim()
    ? displayName.trim()
    : null;
}

function getBio(user: User): string | null {
  const bio = user.user_metadata?.bio;
  return typeof bio === 'string' && bio.trim() ? bio.trim() : null;
}

export async function updateProfile({
  displayName,
  bio,
}: {
  displayName: string;
  bio: string | null;
}): Promise<void> {
  const normalizedDisplayName = displayName.trim().slice(0, 30);
  const normalizedBio = bio?.trim().slice(0, 150) || null;

  if (!normalizedDisplayName) {
    throw new Error('Display name is required.');
  }

  const { error } = await supabase.auth.updateUser({
    data: {
      display_name: normalizedDisplayName,
      bio: normalizedBio ?? '',
    },
  });

  if (error) {
    throw error;
  }
}

async function getFinishedPanItemCount(userId: string): Promise<number> {
  let finishedCount = 0;
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from('vanity_items')
      .select('*, progress_logs(photo_url, logged_at, progress_percentage)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .order('logged_at', {
        ascending: false,
        referencedTable: 'progress_logs',
      })
      .limit(1, { referencedTable: 'progress_logs' })
      .range(offset, offset + PROFILE_QUERY_PAGE_SIZE - 1)
      .returns<VanityItem[]>();

    if (error) {
      throw error;
    }

    finishedCount += data.filter(isPanItemFinished).length;
    if (data.length < PROFILE_QUERY_PAGE_SIZE) {
      return finishedCount;
    }

    offset += PROFILE_QUERY_PAGE_SIZE;
  }
}

async function getLatestTimestamp(
  table: 'vanity_items' | 'progress_logs' | 'wishlist_items',
  column: 'updated_at' | 'logged_at' | 'created_at',
  userId: string,
): Promise<string | null> {
  const { data, error } = await supabase
    .from(table)
    .select(column)
    .eq('user_id', userId)
    .order(column, { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw error;
  }

  const timestamp = data ? Object.values(data)[0] : null;
  return typeof timestamp === 'string' ? timestamp : null;
}

export async function getProfileSummary(): Promise<ProfileSummaryData> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    throw userError;
  }
  if (!user) {
    throw new Error('Sign in to view your profile.');
  }

  const [
    productsResult,
    wishlistResult,
    finishedProducts,
    latestPanUpdate,
    latestProgressLog,
    latestWishlistItem,
  ] = await Promise.all([
    supabase
      .from('vanity_items')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id),
    supabase
      .from('wishlist_items')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id),
    getFinishedPanItemCount(user.id),
    getLatestTimestamp('vanity_items', 'updated_at', user.id),
    getLatestTimestamp('progress_logs', 'logged_at', user.id),
    getLatestTimestamp('wishlist_items', 'created_at', user.id),
  ]);

  for (const result of [productsResult, wishlistResult]) {
    if (result.error) {
      throw result.error;
    }
  }
  if (
    productsResult.count === null ||
    wishlistResult.count === null
  ) {
    throw new Error('Unable to retrieve your profile summary counts.');
  }

  const activities = [
    latestPanUpdate,
    latestProgressLog,
    latestWishlistItem,
  ].filter((timestamp): timestamp is string => timestamp !== null);
  const mostRecentActivity =
    activities.sort(
      (left, right) => Date.parse(right) - Date.parse(left),
    )[0] ?? null;

  return {
    email: user.email ?? null,
    displayName: getDisplayName(user),
    bio: getBio(user),
    memberSince: user.created_at ?? null,
    productsTracked: productsResult.count,
    finishedProducts,
    wishlistItems: wishlistResult.count,
    mostRecentActivity,
  };
}

async function listUserPhotoPaths(
  userId: string,
  folderPath: string,
): Promise<string[]> {
  const paths: string[] = [];
  let offset = 0;

  while (true) {
    const { data, error } = await supabase.storage
      .from(PROGRESS_PHOTOS_BUCKET)
      .list(folderPath, { limit: STORAGE_LIST_PAGE_SIZE, offset });

    if (error) {
      throw error;
    }

    for (const entry of data) {
      const entryPath = `${folderPath}/${entry.name}`;

      if (!entryPath.startsWith(`${userId}/`)) {
        continue;
      }

      if (entry.id === null) {
        paths.push(...(await listUserPhotoPaths(userId, entryPath)));
      } else {
        paths.push(entryPath);
      }
    }

    if (data.length < STORAGE_LIST_PAGE_SIZE) {
      break;
    }

    offset += STORAGE_LIST_PAGE_SIZE;
  }

  return paths;
}

export async function deleteUserAccount(): Promise<void> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    throw userError;
  }
  if (!user) {
    throw new Error('Sign in before deleting your account.');
  }

  const photoPaths = await listUserPhotoPaths(user.id, user.id);
  for (
    let index = 0;
    index < photoPaths.length;
    index += STORAGE_REMOVE_BATCH_SIZE
  ) {
    const { error } = await supabase.storage
      .from(PROGRESS_PHOTOS_BUCKET)
      .remove(photoPaths.slice(index, index + STORAGE_REMOVE_BATCH_SIZE));

    if (error) {
      throw error;
    }
  }

  const { error: deletionError } = await supabase.rpc('delete_user_account');
  if (deletionError) {
    throw deletionError;
  }

  const { error: signOutError } = await supabase.auth.signOut();
  if (signOutError) {
    throw new AccountDeletedSignOutError(
      `Your account was deleted, but signing out failed: ${signOutError.message}`,
    );
  }
}
