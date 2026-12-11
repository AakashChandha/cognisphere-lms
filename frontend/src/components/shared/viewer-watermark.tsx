"use client";

import * as React from "react";
import { useAuth } from "@/lib/auth/auth-context";

const escapeXml = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** One diagonal tile with the viewer's name and email, repeated by the browser to fill any size. */
function watermarkTile(name: string, email: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="380" height="220"><g transform="rotate(-25 190 110)" font-family="sans-serif" font-size="14" text-anchor="middle" fill="rgb(128,128,128)" fill-opacity="0.25"><text x="190" y="104">${escapeXml(name)}</text><text x="190" y="124">${escapeXml(email)}</text></g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/**
 * Faint, repeated name and email of the signed-in user laid over course
 * material, so a screenshot or recording shows who took it. It never takes
 * clicks; place it inside a `relative` parent.
 */
export function ViewerWatermark() {
  const { user } = useAuth();
  const backgroundImage = React.useMemo(
    () => (user ? watermarkTile(`${user.firstName} ${user.lastName}`, user.email) : undefined),
    [user],
  );

  if (!backgroundImage) return null;
  return <div aria-hidden className="pointer-events-none absolute inset-0 z-20" style={{ backgroundImage }} />;
}
