import { supabase } from './supabase';

export async function getAuthenticatedUserId(
  signInMessage = 'Sign in to continue.',
): Promise<string> {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) {
    throw error;
  }
  if (!user) {
    throw new Error(signInMessage);
  }

  return user.id;
}
