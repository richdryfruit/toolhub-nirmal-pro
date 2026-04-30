import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Catalogue, Category } from "@/data/catalogues";

interface DbRow {
  id: string;
  brand: string;
  title: string;
  description: string;
  category: string;
  year: string | null;
  pdf_path: string;
  sort_order: number;
}

function publicUrl(path: string) {
  return supabase.storage.from("catalogues").getPublicUrl(path).data.publicUrl;
}

function toCatalogue(row: DbRow): Catalogue {
  return {
    id: row.id,
    brand: row.brand,
    title: row.title,
    description: row.description,
    category: row.category as Category,
    year: row.year,
    pdfPath: row.pdf_path,
    pdf: publicUrl(row.pdf_path),
  };
}

export function useCatalogues() {
  const [catalogues, setCatalogues] = useState<Catalogue[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("catalogues")
      .select("id, brand, title, description, category, year, pdf_path, sort_order")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });

    if (error) setError(error.message);
    else setCatalogues((data as DbRow[]).map(toCatalogue));
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { catalogues, loading, error, refresh };
}
