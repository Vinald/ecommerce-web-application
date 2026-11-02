from rest_framework.pagination import CursorPagination


class ProductCursorPagination(CursorPagination):
    """
    Cursor pages for the shop's infinite scroll (`?paginate=cursor`, then the
    `next` link's `cursor`). Unlike ?page=N, a deep scroll doesn't make Postgres
    walk past every earlier row, and products added mid-scroll don't shift the
    list (no repeats or gaps). `count` is kept for the "N products" label.
    """

    page_size = 24
    ordering = ("-created_at",)

    def get_ordering(self, request, queryset, view):
        ordering = super().get_ordering(request, queryset, view)
        # A unique tiebreak keeps rows with equal prices or ratings in a stable order.
        if not any(field.lstrip("-") in ("pk", "id") for field in ordering):
            ordering = (*ordering, "-pk" if ordering[0].startswith("-") else "pk")
        return ordering

    def paginate_queryset(self, queryset, request, view=None):
        self.count = queryset.count()
        return super().paginate_queryset(queryset, request, view)

    def get_paginated_response(self, data):
        response = super().get_paginated_response(data)
        response.data = {"count": self.count, **response.data}
        return response

    def get_paginated_response_schema(self, schema):
        schema = super().get_paginated_response_schema(schema)
        schema["properties"] = {"count": {"type": "integer"}, **schema["properties"]}
        return schema


def wants_cursor(request):
    """Cursor pages need a fixed sort, so search ranked by relevance (no ?ordering=) stays on page numbers."""
    params = request.query_params
    if "cursor" not in params and params.get("paginate") != "cursor":
        return False
    return not (params.get("search", "").strip() and not params.get("ordering"))
