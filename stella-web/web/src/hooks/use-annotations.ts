import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

export function useAnnotations(postId: number | null) {
  return useQuery({
    queryKey: ["annotations", postId],
    queryFn: () => api.getAnnotations(postId!),
    enabled: postId !== null,
  });
}

export function useAnnotatedPosts() {
  return useQuery({
    queryKey: ["annotated-posts"],
    queryFn: () => api.getAnnotatedPosts(),
  });
}

export function useCreateAnnotation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ postId, data }: {
      postId: number;
      data: { text: string; note?: string; start_offset?: number; end_offset?: number; color: string };
    }) => api.createAnnotation(postId, data),
    onSuccess: (_, { postId }) => {
      qc.invalidateQueries({ queryKey: ["annotations", postId] });
      qc.invalidateQueries({ queryKey: ["annotated-posts"] });
    },
  });
}

export function useUpdateAnnotation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: {
      id: number;
      postId: number;
      data: { note?: string; color?: string };
    }) => api.updateAnnotation(id, data),
    onSuccess: (_, { postId }) => {
      qc.invalidateQueries({ queryKey: ["annotations", postId] });
      qc.invalidateQueries({ queryKey: ["annotated-posts"] });
    },
  });
}

export function useDeleteAnnotation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id }: { id: number; postId: number }) =>
      api.deleteAnnotation(id),
    onSuccess: (_, { postId }) => {
      qc.invalidateQueries({ queryKey: ["annotations", postId] });
      qc.invalidateQueries({ queryKey: ["annotated-posts"] });
    },
  });
}
