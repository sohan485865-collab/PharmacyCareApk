export async function downloadProjectSourceZip(): Promise<{ ok: boolean; msg?: string }> {
  try {
    const res = await fetch('./pharmacare-pro-android-source.zip', { cache: 'no-store' });
    if (!res.ok) {
      return {
        ok: false,
        msg: 'Source ZIP is only available in web preview (not inside the compiled APK).',
      };
    }
    const ctype = res.headers.get('content-type') || '';
    const blob = await res.blob();
    if (!blob.size || (!ctype.includes('zip') && !ctype.includes('octet-stream') && blob.type.includes('html'))) {
      return {
        ok: false,
        msg: 'Source ZIP package could not be downloaded from this environment.',
      };
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pharmacare-pro-android-source.zip';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2500);
    return { ok: true };
  } catch {
    return { ok: false, msg: 'Failed to download source ZIP.' };
  }
}
