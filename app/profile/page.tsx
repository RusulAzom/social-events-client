"use client";

import { useState } from "react";
import { useRequireAuth } from "@/lib/use-require-auth";
import AccessDenied from "@/components/access-denied";
import { api, API_URL } from "@/lib/api";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui-button";
import Image from "next/image";

const DEFAULT_AVATAR =
  "https://png.pngtree.com/png-vector/20260121/ourlarge/pngtree-random-user-profile-generator-app-icon-creative-design-white-background-png-image_18583246.webp";

function getSafeImageUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return DEFAULT_AVATAR;
  if (trimmed.startsWith("/")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    // Fall back to default avatar while the user types an incomplete/invalid URL.
  }
  return DEFAULT_AVATAR;
}

export default function ProfilePage() {
  const { session, isPending, authenticated } = useRequireAuth();
  const [nameOverride, setNameOverride] = useState<string | null>(null);
  const [imageOverride, setImageOverride] = useState<string | null>(null);
  const [failedImageSrc, setFailedImageSrc] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const name = nameOverride ?? session?.user?.name ?? "";
  const image = imageOverride ?? session?.user?.image ?? "";
  const candidateImage = getSafeImageUrl(image);
  const displayImage = failedImageSrc === candidateImage ? DEFAULT_AVATAR : candidateImage;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put(`${API_URL}/api/profile`, { name, image });
      if (res.ok) {
        toast({ title: "Profile updated" });
      } else {
        toast({ title: "Failed to update profile", variant: "destructive" });
      }
    } catch {
      toast({ title: "Failed to update profile", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  if (isPending) return (
    <div className="flex flex-col flex-1 items-center justify-center py-20">
      <div className="h-8 w-32 bg-secondary rounded animate-pulse" />
    </div>
  );

  if (!authenticated) {
    return (
      <div className="flex flex-col flex-1">
        <div className="border-b border-border bg-background sticky top-0 z-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <h1 className="text-3xl font-bold tracking-tight text-foreground">Profile</h1>
            <p className="text-muted-foreground text-sm">Manage your account settings</p>
          </div>
        </div>
        <AccessDenied />
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1">
      <div className="border-b border-border bg-background sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Profile</h1>
          <p className="text-muted-foreground text-sm">Manage your account settings</p>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-background rounded-xl border border-border p-8 shadow-sm">
          <div className="flex flex-col md:flex-row gap-8 items-start">
            <div className="flex-shrink-0">
              <Image
                src={displayImage}
                alt="Profile"
                className="h-24 w-24 rounded-full object-cover border border-border"
                width={96}
                height={96}
                unoptimized
                onError={() => setFailedImageSrc(displayImage)}
              />
            </div>
            <div className="flex-1">
              <form onSubmit={handleSave} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">Full Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setNameOverride(e.target.value)}
                    className="w-full px-4 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary transition-colors"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">Profile Image URL</label>
                  <input
                    type="url"
                    placeholder="https://example.com/avatar.jpg"
                    value={image}
                    onChange={(e) => setImageOverride(e.target.value)}
                    className="w-full px-4 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary transition-colors"
                  />
                </div>
                <Button type="submit" className="w-full py-3" disabled={saving}>
                  {saving ? "Saving..." : "Save Changes"}
                </Button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
