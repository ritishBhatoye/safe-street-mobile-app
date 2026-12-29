import { sessionStorage } from "@/lib/sessionStorage";
import type { ReportFilters } from "@/components/reports/ReportsFilterSheet";
import { useEffect, useState, useCallback, useRef } from "react";
import { useScreenRefresh } from "./useScreenRefresh";
import { supabase } from "@/lib/supabase";
import { Incident } from "@/types/incidents";
import { parseIncidentLocation } from "@/utils/incidentLocation";
import { useAuth } from "@/contexts/AuthContext";

interface UseReportsResult {
  reports: Incident[];
  totalReports: number;
  loading: boolean;
  refreshing: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  error: string | null;
  onRefresh: () => Promise<void>;
  loadMore: () => Promise<void>;
}

export const useReports = (
  itemsPerPage: number,
  query: string,
  filters: ReportFilters,
): UseReportsResult => {
  const { user, loading: authLoading } = useAuth();
  const [reports, setReports] = useState<Incident[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalReports, setTotalReports] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [term, setTerm] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setTerm(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);
  const cacheable =
    !term && !filters.status.length && !filters.severity.length && filters.sortBy === "newest";
  const revision = useRef(0);
  const busy = useRef(false);
  const fetchReports = useCallback(
    async (page: number, append: boolean = false) => {
      if (append && busy.current) return;
      busy.current = true;
      const request = ++revision.current;
      try {
        if (page === 1) {
          setLoading(true);
        } else {
          setLoadingMore(true);
        }
        setError(null);

        // Check if user is authenticated
        if (!user) {
          throw new Error("User not authenticated");
        }

        const from = (page - 1) * itemsPerPage;
        const to = from + itemsPerPage - 1;

        const {
          data,
          count,
          error: fetchError,
        } = await supabase
          .rpc(
            "search_reports",
            { term, states: filters.status, levels: filters.severity, ordering: filters.sortBy },
            { count: "exact" },
          )
          .range(from, to);
        if (request !== revision.current) return;
        if (fetchError) throw fetchError;

        // console.log('Raw incidents data:', data);

        const incidents: Incident[] = (data || []).map((item: any) => {
          const location = parseIncidentLocation(item.location);
          return {
            id: item.id,
            type: item.type,
            severity: item.severity,
            title: item.title,
            description: item.description,
            location: location ?? { latitude: NaN, longitude: NaN },
            address: item.address,
            city: item.city,
            state: item.state,
            country: item.country,
            photos: item.photos || [],
            reported_by: item.reported_by,
            status: item.status,
            confirmed_count: item.confirmed_count || 0,
            created_at: item.created_at,
            updated_at: item.updated_at,
          };
        });

        if (append) {
          setReports((prev) =>
            Array.from(new Map([...prev, ...incidents].map((item) => [item.id, item])).values()),
          );
        } else {
          setReports(incidents);
          if (cacheable)
            void sessionStorage
              .setItem("reports-" + user.id, JSON.stringify({ time: Date.now(), incidents }))
              .catch(() => {});
        }

        const total = count || 0;
        const totalPages = Math.ceil(total / itemsPerPage);

        setTotalReports(total);
        setCurrentPage(page);
        setHasMore(page < totalPages);
      } catch (err: any) {
        if (request !== revision.current) return;
        const errorMessage = err?.message || "Failed to load incidents";
        setError(errorMessage);
        if (user && !append && cacheable) {
          try {
            const saved = JSON.parse(
              (await sessionStorage.getItem("reports-" + user.id)) ?? "null",
            );
            if (saved && Date.now() - saved.time < 86400000 && request === revision.current) {
              setReports(saved.incidents);
              setHasMore(false);
              setTotalReports(saved.incidents.length);
            }
          } catch {
            /* Keep the original network error visible. */
          }
        }
      } finally {
        if (request === revision.current) {
          busy.current = false;
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [itemsPerPage, user, filters, term, cacheable],
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);

    await fetchReports(1, false);
    setRefreshing(false);
  }, [fetchReports]);

  const loadMore = useCallback(async () => {
    if (!loadingMore && !loading && hasMore) {
      await fetchReports(currentPage + 1, true);
    }
  }, [currentPage, hasMore, loading, loadingMore, fetchReports]);

  useScreenRefresh(
    useCallback(() => {
      if (!authLoading && user) void fetchReports(1);
      else if (!authLoading) {
        revision.current++;
        busy.current = false;
        setReports([]);
        setTotalReports(0);
        setLoading(false);
      }
    }, [authLoading, user, fetchReports]),
  );

  return {
    reports,
    totalReports,
    loading,
    refreshing,
    loadingMore,
    hasMore,
    error,
    onRefresh,
    loadMore,
  };
};
