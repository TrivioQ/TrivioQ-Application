'use client';

import type { ReactNode } from 'react';
import { FriendUser } from '../../hooks/use-friendships';
import { Avatar } from '../ui';

/** One person in a list, with whatever actions apply to them. */
export function FriendCard({ user, children }: { user: FriendUser; children?: ReactNode }) {
  const name = user.displayName || user.username;
  return (
    <li className="flex flex-wrap items-center gap-3 py-3.5">
      <Avatar name={name} src={user.profilePicture} />
      <div className="min-w-[120px] flex-1">
        <p className="truncate font-semibold">{name}</p>
        <p className="truncate text-sm text-mute">@{user.username}</p>
      </div>
      {children && <div className="flex items-center gap-2 text-sm text-mute">{children}</div>}
    </li>
  );
}
