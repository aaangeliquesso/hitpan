import { decode } from 'base64-arraybuffer';
import * as FileSystem from 'expo-file-system/legacy';
import { supabase } from '../../../lib/supabase';
import { getAuthenticatedUserId } from '../../../lib/supabaseAuth';
import type { ProgressLog } from '../../../types';

const PROGRESS_PHOTOS_BUCKET = 'progress-photos';
const SIGNED_URL_EXPIRATION_SECONDS = 60 * 60;
const SIGNED_URL_CACHE_MS = 50 * 60 * 1000;

const signedUrlCache = new Map<
  string,
  { url: string; expiresAt: number }
>();
const signedUrlRequests = new Map<string, Promise<string | null>>();

export async function getSignedProgressPhotoUrl(
  objectPath: string,
): Promise<string | null> {
  let normalizedPath = objectPath;

  if (/^https?:\/\//i.test(objectPath)) {
    const url = new URL(objectPath);
    const objectMatch = url.pathname.match(
      /\/storage\/v1\/object\/(?:public|sign|authenticated)\/progress-photos\/(.+)$/,
    );
    const renderMatch = url.pathname.match(
      /\/storage\/v1\/render\/image\/(?:public|sign|authenticated)\/progress-photos\/(.+)$/,
    );
    const match = objectMatch ?? renderMatch;
    if (!match) {
      console.warn(
        'Progress photo URL could not be mapped to an object path; using it directly.',
        objectPath,
      );
      return objectPath;
    }
    normalizedPath = decodeURIComponent(match[1]);
  }
  normalizedPath = normalizedPath
    .replace(/^\/+/, '')
    .replace(/^progress-photos\//, '');

  const now = Date.now();
  const cached = signedUrlCache.get(normalizedPath);
  if (cached && cached.expiresAt > now) {
    return cached.url;
  }
  if (cached) {
    signedUrlCache.delete(normalizedPath);
  }

  const inFlight = signedUrlRequests.get(normalizedPath);
  if (inFlight) {
    return inFlight;
  }

  const request = supabase.storage
    .from(PROGRESS_PHOTOS_BUCKET)
    .createSignedUrl(normalizedPath, SIGNED_URL_EXPIRATION_SECONDS)
    .then(({ data, error }) => {
      if (error) {
        console.error('Unable to create signed progress photo URL', {
          normalizedPath,
          code: error.statusCode,
          message: error.message,
        });
        if (
          error.statusCode === '404' ||
          /object not found|bucket not found/i.test(error.message)
        ) {
          console.warn('A progress photo is unavailable; continuing without it.');
          return null;
        }
        throw error;
      }
      if (!data.signedUrl) {
        console.error('Signed progress photo URL was empty', { normalizedPath });
        return null;
      }

      signedUrlCache.set(normalizedPath, {
        url: data.signedUrl,
        expiresAt: Date.now() + SIGNED_URL_CACHE_MS,
      });
      return data.signedUrl;
    })
    .finally(() => {
      signedUrlRequests.delete(normalizedPath);
    });

  signedUrlRequests.set(normalizedPath, request);
  return request;
}

export interface CreateProgressLogInput {
  vanityItemId: string;
  progressPercentage: number;
  notes?: string;
  imageUri?: string;
  purchaseId?: string;
}

export async function uploadProgressPhoto(
  imageUri: string,
  userId: string,
  vanityItemId: string,
): Promise<{ path: string }> {
  try {
    const base64 = await FileSystem.readAsStringAsync(imageUri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const imageData = decode(base64);
    if (imageData.byteLength === 0) {
      throw new Error('The captured photo is empty.');
    }

    const filename = `${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2)}.jpg`;
    const path = `${userId}/${vanityItemId}/${filename}`;
    const { error } = await supabase.storage
      .from(PROGRESS_PHOTOS_BUCKET)
      .upload(path, imageData, {
        contentType: 'image/jpeg',
        upsert: false,
      });

    if (error) {
      throw error;
    }

    return { path };
  } catch (error) {
    console.error(
      'Unable to read or upload progress photo:',
      error instanceof Error ? error.message : error,
    );
    throw error;
  }
}

export async function createProgressLog(
  input: CreateProgressLogInput,
): Promise<ProgressLog> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    throw userError;
  }
  if (!user) {
    throw new Error('Sign in before logging progress.');
  }

  const uploadedPhoto = input.imageUri
    ? await uploadProgressPhoto(input.imageUri, user.id, input.vanityItemId)
    : null;

  const { data, error } = await supabase
    .from('progress_logs')
    .insert({
      vanity_item_id: input.vanityItemId,
      user_id: user.id,
      photo_url: uploadedPhoto?.path ?? null,
      progress_percentage: input.progressPercentage,
      notes: input.notes?.trim() || null,
      logged_at: new Date().toISOString(),
      purchase_id: input.purchaseId ?? null,
    })
    .select('*')
    .single<ProgressLog>();

  if (error || !data) {
    if (uploadedPhoto) {
      const { error: cleanupError } = await supabase.storage
        .from(PROGRESS_PHOTOS_BUCKET)
        .remove([uploadedPhoto.path]);

      if (cleanupError) {
        throw new Error(
          `The progress entry could not be saved: ${error?.message ?? 'No entry was returned.'} The uploaded photo could not be removed: ${cleanupError.message}`,
        );
      }
    }
    if (error) {
      throw error;
    }
    throw new Error('The progress entry could not be saved.');
  }

  return data;
}

export async function getProgressLogs(
  vanityItemId?: string,
): Promise<ProgressLog[]> {
  const userId = await getAuthenticatedUserId(
    'Sign in to view progress logs.',
  );
  let query = supabase
    .from('progress_logs')
    .select('*')
    .eq('user_id', userId)
    .order('logged_at', { ascending: false });

  if (vanityItemId) {
    query = query.eq('vanity_item_id', vanityItemId);
  }

  const { data, error } = await query.returns<ProgressLog[]>();

  if (error) {
    throw error;
  }

  return Promise.all(
    data.map(async (log) => ({
      ...log,
      photo_url: log.photo_url
        ? await getSignedProgressPhotoUrl(log.photo_url)
        : null,
    })),
  );
}

export async function updateProgressLogPercentage(
  progressLogId: string,
  vanityItemId: string,
  progressPercentage: number,
): Promise<void> {
  if (
    !Number.isInteger(progressPercentage) ||
    progressPercentage < 0 ||
    progressPercentage > 100
  ) {
    throw new Error('Progress must be a whole number between 0 and 100.');
  }

  const userId = await getAuthenticatedUserId(
    'Sign in before updating a progress log.',
  );
  const { data, error } = await supabase
    .from('progress_logs')
    .update({ progress_percentage: progressPercentage })
    .eq('id', progressLogId)
    .eq('vanity_item_id', vanityItemId)
    .eq('user_id', userId)
    .select('id')
    .maybeSingle<{ id: string }>();

  if (error) {
    throw error;
  }
  if (!data) {
    throw new Error('This progress entry could not be found or updated.');
  }
}

export async function deleteProgressLog(
  progressLogId: string,
  vanityItemId: string,
): Promise<void> {
  const userId = await getAuthenticatedUserId(
    'Sign in before deleting a progress log.',
  );
  const { data: log, error: logError } = await supabase
    .from('progress_logs')
    .select('id, logged_at, photo_url')
    .eq('id', progressLogId)
    .eq('vanity_item_id', vanityItemId)
    .eq('user_id', userId)
    .maybeSingle<{
      id: string;
      logged_at: string;
      photo_url: string | null;
    }>();

  if (logError) {
    throw logError;
  }
  if (!log) {
    throw new Error('This progress entry could not be found.');
  }

  const elapsedMs = Date.now() - Date.parse(log.logged_at);
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0 || elapsedMs > 15 * 60 * 1000) {
    throw new Error('Progress entries can only be deleted within 15 minutes.');
  }

  const { error: deleteError } = await supabase
    .from('progress_logs')
    .delete()
    .eq('id', progressLogId)
    .eq('vanity_item_id', vanityItemId)
    .eq('user_id', userId);

  if (deleteError) {
    throw deleteError;
  }

  if (!log.photo_url) return;

  let objectPath = log.photo_url;
  if (/^https?:\/\//i.test(objectPath)) {
    const url = new URL(objectPath);
    const match = url.pathname.match(
      /\/storage\/v1\/object\/(?:public|sign)\/progress-photos\/(.+)$/,
    );
    if (match) {
      objectPath = decodeURIComponent(match[1]);
    }
  }

  const { error: storageError } = await supabase.storage
    .from(PROGRESS_PHOTOS_BUCKET)
    .remove([objectPath]);

  if (storageError) {
    throw new Error(
      `The progress entry was deleted, but its photo could not be removed: ${storageError.message}`,
    );
  }
}
