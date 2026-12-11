import { z } from 'zod';
import type { ForgotPasswordInput, ResetPasswordInput } from '@food-stack/shared';
import { request } from '../api/client';

export const requestPasswordReset = (input: ForgotPasswordInput): Promise<null> =>
  request('POST', '/auth/forgot-password', z.null(), input);

export const resetPassword = (input: ResetPasswordInput): Promise<null> =>
  request('POST', '/auth/reset-password', z.null(), input);
