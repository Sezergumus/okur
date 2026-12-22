// SPDX-License-Identifier: AGPL-3.0-only
import { visitorAvatarDataUri } from "@/lib/visitor";

export function VisitorAvatar({ hash, size = 36 }: { hash: string; size?: number }) {
  const src = visitorAvatarDataUri(hash);
  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      decoding="async"
      className="okur-avatar"
    />
  );
}
