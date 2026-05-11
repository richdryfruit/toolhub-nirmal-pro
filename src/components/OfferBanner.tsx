import { useEffect, useRef, useState } from "react";
import { Pencil, Loader2 } from "lucide-react";
import { toast as sonnerToast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useStaffMode } from "@/lib/staffMode";

const SETTING_KEY = "offer_banner_url";
const FILE_NAME = "offer_banner_current";

export function OfferBanner() {
  const staff = useStaffMode();
  const [url, setUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    supabase
      .from("site_settings")
      .select("value")
      .eq("key", SETTING_KEY)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.value) setUrl(data.value);
      });
  }, []);

  const handleFile = async (file: File) => {
    if (!file) return;
    setUploading(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${FILE_NAME}.${ext}`;
      // Remove any previous file extensions to ensure single source
      await supabase.storage.from("banners").remove([
        `${FILE_NAME}.jpg`,
        `${FILE_NAME}.jpeg`,
        `${FILE_NAME}.png`,
        `${FILE_NAME}.webp`,
      ]);
      const { error: upErr } = await supabase.storage
        .from("banners")
        .upload(path, file, { upsert: true, contentType: file.type });
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage.from("banners").getPublicUrl(path);
      const publicUrl = `${pub.publicUrl}?v=${Date.now()}`;
      const { error: setErr } = await supabase
        .from("site_settings")
        .upsert({ key: SETTING_KEY, value: publicUrl, updated_at: new Date().toISOString() });
      if (setErr) throw setErr;
      setUrl(publicUrl);
      sonnerToast.success("Banner updated");
    } catch (e) {
      console.error(e);
      sonnerToast.error("Upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="relative w-[300px] h-[400px] border hairline-strong bg-surface/40 overflow-hidden shrink-0">
      {url ? (
        <img src={url} alt="Current schemes and offers" className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center text-center p-6 border-2 border-dashed border-amber-400/40">
          <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-amber-400 mb-2">
            Live Now
          </div>
          <div className="font-display text-xl font-bold uppercase tracking-wide text-amber-400">
            Current Schemes &amp; Offers
          </div>
          <div className="mt-3 text-xs text-muted-foreground">
            Check back soon for our latest promotions.
          </div>
        </div>
      )}

      {staff && (
        <>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
              if (inputRef.current) inputRef.current.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="absolute top-2 right-2 inline-flex items-center gap-1.5 bg-black/70 hover:bg-black text-white px-2.5 py-1.5 text-[10px] font-mono uppercase tracking-[0.2em] disabled:opacity-50"
          >
            {uploading ? <Loader2 size={12} className="animate-spin" /> : <Pencil size={12} />}
            {uploading ? "Uploading…" : "Update Banner"}
          </button>
        </>
      )}
    </div>
  );
}
