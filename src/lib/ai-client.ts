"use client";

import type { Extraction, ExtractKind } from "./extraction";
import { sb } from "./supabase";

/** Riduce la foto (lato lungo max 2000 px, JPEG) per restare sotto il limite di upload e ridurre i costi. */
export async function shrinkImage(file: File, maxSide = 2000): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Foto non leggibile"))), "image/jpeg", 0.85),
  );
}

export async function extractWithAI(kind: ExtractKind, file: Blob, filename: string): Promise<Extraction> {
  const { data } = await sb().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Login scaduto: esci e rientra.");
  const form = new FormData();
  form.append("kind", kind);
  form.append("file", file, filename);
  const res = await fetch("/api/estrai", { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form });
  const body = await res.json().catch(() => ({ error: `Errore ${res.status}` }));
  if (!res.ok) throw new Error(body.error ?? `Errore ${res.status}`);
  return body as Extraction;
}
