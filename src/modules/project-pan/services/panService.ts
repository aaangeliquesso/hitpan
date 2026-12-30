import { supabase } from '../../../lib/supabase';
import { getAuthenticatedUserId } from '../../../lib/supabaseAuth';
import type { PurchaseEntry, VanityItem } from '../../../types';
import { getSignedProgressPhotoUrl } from './progressLogService';

export interface NewPanItemInput {
  name: string;
  brand: string;
  variant?: string;
  category: string;
  price?: number;
  rating?: number;
  acquisition_type: 'bought' | 'gifted';
  acquired_on: string;
  date_year: number;
  date_month?: number | null;
  date_day?: number | null;
  date_precision: 'year' | 'month' | 'day';
  current_progress: number;
  status?: VanityItem['status'];
  purchases?: PurchaseEntry[];
}

export async function getPanItems(): Promise<VanityItem[]> {
  const userId = await getAuthenticatedUserId('Sign in to view your products.');
  const { data, error } = await supabase
    .from('vanity_items')
    .select(
      '*, progress_logs(photo_url, logged_at, progress_percentage, purchase_id)',
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .order('logged_at', {
      ascending: false,
      referencedTable: 'progress_logs',
    })
    .limit(1, { referencedTable: 'progress_logs' })
    .returns<VanityItem[]>();

  if (error) {
    throw error;
  }

  return Promise.all(
    data.map(async (item) => {
      const progressLogs = item.progress_logs
        ? await Promise.all(
            [...item.progress_logs]
              .sort(
                (left, right) =>
                  Date.parse(right.logged_at) - Date.parse(left.logged_at),
              )
              .map(async (log) => ({
                ...log,
                photo_url: log.photo_url
                  ? await getSignedProgressPhotoUrl(log.photo_url)
                  : null,
              })),
          )
        : undefined;

      return {
        ...item,
        progress_logs: progressLogs,
      };
    }),
  );
}

export async function createPanItem(
  input: NewPanItemInput,
): Promise<VanityItem> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    throw userError;
  }
  if (!user) {
    throw new Error('Sign in before adding a product.');
  }

  const purchaseId = input.purchases?.[0]?.id ?? 'purchase-1';
  const purchasePayload =
    input.purchases?.length
      ? input.purchases
      : [{
          id: purchaseId,
          purchaseNumber: 1,
          isGift: input.acquisition_type === 'gifted',
          price: input.acquisition_type === 'bought' ? input.price ?? null : null,
          date: {
            year: input.date_year,
            ...(input.date_month ? { month: input.date_month } : {}),
            ...(input.date_month && input.date_day ? { day: input.date_day } : {}),
          },
          status: 'in_progress' as const,
          progressLogs: [],
        }];

  const createPayload = {
      user_id: user.id,
      name: input.name,
      brand: input.brand,
      variant: input.variant,
      category: input.category,
      price: input.price,
      acquisition_type: input.acquisition_type,
      acquired_on: input.acquired_on,
      date_year: input.date_year,
      date_month: input.date_month ?? null,
      date_day: input.date_day ?? null,
      date_precision: input.date_precision,
      purchases: purchasePayload,
      current_progress: input.current_progress,
      status: input.current_progress === 100 ? 'finished' : 'active',
  };
  console.log('Creating vanity_items payload', createPayload);

  let { data, error } = await supabase
    .from('vanity_items')
    .insert(createPayload)
    .select('*')
    .single<VanityItem>();

  const missingSchemaColumn =
    error?.code === 'PGRST204' ||
    error?.code === '42703' ||
    /column .* does not exist|could not find the .* column/i.test(
      error?.message ?? '',
    );

  if (error && missingSchemaColumn) {
    const legacyPayload = {
      user_id: user.id,
      name: input.name,
      brand: input.brand,
      variant: input.variant,
      category: input.category,
      price: input.price,
      acquisition_type: input.acquisition_type,
      acquired_on: input.acquired_on,
      current_progress: input.current_progress,
      status: input.current_progress === 100 ? 'finished' : 'active',
    };
    console.warn(
      'New product columns unavailable; retrying with legacy vanity_items payload',
      legacyPayload,
    );
    const fallback = await supabase
      .from('vanity_items')
      .insert(legacyPayload)
      .select('*')
      .single<VanityItem>();
    data = fallback.data;
    error = fallback.error;
  }

  if (error) {
    console.error('Supabase createPanItem failed', {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
      payload: createPayload,
    });
    throw error;
  }
  if (!data) {
    throw new Error('The product could not be added.');
  }

  return data;
}

export async function updatePanItem(
  id: string,
  input: NewPanItemInput,
): Promise<VanityItem> {
  const userId = await getAuthenticatedUserId(
    'Sign in before updating a product.',
  );
  const updatePayload = {
    name: input.name,
    brand: input.brand,
    variant: input.variant || null,
    category: input.category,
    price: input.acquisition_type === 'bought' ? input.price ?? null : null,
    ...(typeof input.rating === 'number' &&
    Number.isFinite(input.rating) &&
    input.rating > 0 &&
    input.rating <= 5
      ? { rating: input.rating }
      : {}),
    acquisition_type: input.acquisition_type,
    acquired_on: input.acquired_on,
    date_year: input.date_year,
    date_month: input.date_month ?? null,
    date_day: input.date_day ?? null,
    date_precision: input.date_precision,
    ...(input.purchases?.length ? { purchases: input.purchases } : {}),
    current_progress: input.current_progress,
    status:
      input.status ??
      (input.current_progress === 100 ? 'finished' : 'active'),
  };
  console.log('Updating vanity_items payload', updatePayload);

  let { data, error } = await supabase
    .from('vanity_items')
    .update(updatePayload)
    .eq('id', id)
    .eq('user_id', userId)
    .select('*')
    .maybeSingle<VanityItem>();

  const missingSchemaColumn =
    error?.code === 'PGRST204' ||
    error?.code === '42703' ||
    /column .* does not exist|could not find the .* column/i.test(
      error?.message ?? '',
    );

  if (error && missingSchemaColumn) {
    const legacyPayload = {
      name: input.name,
      brand: input.brand,
      variant: input.variant || null,
      category: input.category,
      price: input.acquisition_type === 'bought' ? input.price ?? null : null,
      ...(typeof input.rating === 'number' &&
      Number.isFinite(input.rating) &&
      input.rating > 0 &&
      input.rating <= 5
        ? { rating: input.rating }
        : {}),
      acquisition_type: input.acquisition_type,
      acquired_on: input.acquired_on,
      current_progress: input.current_progress,
      status:
        input.status ??
        (input.current_progress === 100 ? 'finished' : 'active'),
    };
    console.warn(
      'New product columns unavailable; retrying update with legacy payload',
      legacyPayload,
    );
    const fallback = await supabase
      .from('vanity_items')
      .update(legacyPayload)
      .eq('id', id)
      .eq('user_id', userId)
      .select('*')
      .maybeSingle<VanityItem>();
    data = fallback.data;
    error = fallback.error;
  }

  if (error) {
    console.error('Supabase updatePanItem failed', {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
      payload: updatePayload,
    });
    throw error;
  }
  if (!data) {
    throw new Error('This product could not be found or updated.');
  }

  return data;
}

export async function updatePanItemPurchases(
  id: string,
  purchases: PurchaseEntry[],
): Promise<VanityItem> {
  const userId = await getAuthenticatedUserId(
    'Sign in before updating a product.',
  );
  const activePurchase =
    purchases
      .filter((purchase) => purchase.status !== 'finished')
      .sort((left, right) => right.purchaseNumber - left.purchaseNumber)[0] ??
    [...purchases].sort(
      (left, right) => right.purchaseNumber - left.purchaseNumber,
    )[0];
  const activeProgress =
    typeof activePurchase?.progress === 'number'
      ? activePurchase.progress
      : activePurchase?.status === 'finished'
        ? 100
        : 0;
  const { data, error } = await supabase
    .from('vanity_items')
    .update({
      purchases,
      status: activePurchase?.finishReason
        ? 'decluttered'
        : activePurchase?.status === 'finished'
          ? 'finished'
          : 'active',
      current_progress: activeProgress,
    })
    .eq('id', id)
    .eq('user_id', userId)
    .select('*')
    .maybeSingle<VanityItem>();

  if (error) throw error;
  if (!data) throw new Error('This product could not be found or updated.');
  return data;
}

export async function getPanItemById(id: string): Promise<VanityItem> {
  const userId = await getAuthenticatedUserId('Sign in to view this product.');
  const { data, error } = await supabase
    .from('vanity_items')
    .select('*')
    .eq('id', id)
    .eq('user_id', userId)
    .maybeSingle<VanityItem>();

  if (error) {
    throw error;
  }
  if (!data) {
    throw new Error('This product could not be found.');
  }

  return data;
}

export async function deletePanItem(id: string): Promise<void> {
  const userId = await getAuthenticatedUserId(
    'Sign in before deleting a product.',
  );
  const { data, error } = await supabase
    .from('vanity_items')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)
    .select('id')
    .maybeSingle<{ id: string }>();

  if (error) {
    throw error;
  }
  if (!data) {
    throw new Error('This product could not be found or deleted.');
  }
}

export async function deletePanItems(ids: string[]): Promise<void> {
  if (ids.length === 0) {
    throw new Error('Select at least one product to delete.');
  }

  const userId = await getAuthenticatedUserId(
    'Sign in before deleting products.',
  );
  const { data, error } = await supabase
    .from('vanity_items')
    .delete()
    .in('id', ids)
    .eq('user_id', userId)
    .select('id');

  if (error) {
    throw error;
  }
  if (data.length !== ids.length) {
    throw new Error('Some selected products could not be found or deleted.');
  }
}

export async function updatePanItemRating(
  id: string,
  rating: number,
): Promise<void> {
  const userId = await getAuthenticatedUserId(
    'Sign in before updating a product rating.',
  );
  const { error } = await supabase
    .from('vanity_items')
    .update({ rating })
    .eq('id', id)
    .eq('user_id', userId);

  if (error) {
    throw error;
  }
}
