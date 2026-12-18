import type { User } from '../../generated/prisma/client.js';

/** Public user shape: never includes the password or device key hash. */
export interface UserResponseDto {
  id: number;
  /** Empty for device accounts. */
  fullName: string;
  /** Digits only; null until the person enters it in the app. */
  phone: string | null;
  createdAt: string;
}

export function toUserResponse(user: User): UserResponseDto {
  return {
    id: user.id,
    fullName: user.fullName,
    phone: user.phone,
    createdAt: user.createdAt.toISOString(),
  };
}
