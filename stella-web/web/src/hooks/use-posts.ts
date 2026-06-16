import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { PostListParams } from "@/lib/types";

export function usePosts(params: PostListParams) {
  return useQuery({
    queryKey: ["posts", params],
    queryFn: () => api.getPosts(params),
    placeholderData: (prev) => prev,
  });
}
