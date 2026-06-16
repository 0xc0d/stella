import { useQuery, useInfiniteQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { PostListParams } from "@/lib/types";

export function usePosts(params: PostListParams) {
  return useQuery({
    queryKey: ["posts", params],
    queryFn: () => api.getPosts(params),
    placeholderData: (prev) => prev,
  });
}

export function useInfinitePosts(params: PostListParams) {
  return useInfiniteQuery({
    queryKey: ["posts", params],
    queryFn: ({ pageParam = 1 }) => api.getPosts({ ...params, page: pageParam as number }),
    getNextPageParam: (lastPage) => {
      if (lastPage.page < lastPage.total_pages) return lastPage.page + 1;
      return undefined;
    },
    initialPageParam: 1,
  });
}
