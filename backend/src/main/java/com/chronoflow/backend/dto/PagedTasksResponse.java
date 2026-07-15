package com.chronoflow.backend.dto;

import java.util.List;

/**
 * A single page of tasks plus the metadata pagination controls need. The
 * aggregates ({@code totalTrackedTimeMs} and {@code memberTotals}) are computed
 * over the whole filtered set, not just the returned page, so summaries stay
 * correct while the client only loads one page at a time.
 */
public record PagedTasksResponse(
        List<TaskResponse> content,
        int page,
        int size,
        long totalElements,
        int totalPages,
        boolean first,
        boolean last,
        long totalTrackedTimeMs,
        List<MemberTimeResponse> memberTotals
) {
}
