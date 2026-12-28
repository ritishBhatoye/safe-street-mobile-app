import { useGetUserStatsQuery } from "@/services/profile.service";
import { useCallback } from "react";
import { useScreenRefresh } from "./useScreenRefresh";
import { useAuth } from "@/contexts/AuthContext";

export const useProfileStats = () => {
  const { user } = useAuth();

  const {
    data: stats,
    isLoading,
    isError,
    error,
    refetch,
  } = useGetUserStatsQuery(user?.id || "", {
    skip: !user?.id,
  });

  useScreenRefresh(
    useCallback(() => {
      if (user?.id) void refetch();
    }, [user?.id, refetch]),
  );
  return {
    stats,
    isLoading,
    isError,
    error,
    refetch,
  };
};
