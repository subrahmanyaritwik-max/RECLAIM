import math

CAMPUS_COORDS: dict[str, tuple[float, float]] = {
    "Main Library": (48.0, 36.0),
    "Lecture Theatre A": (34.0, 24.0),
    "Student Union": (64.0, 42.0),
    "Campus Café": (58.0, 58.0),
    "Science Building": (22.0, 46.0),
    "Engineering Hall": (28.0, 70.0),
    "Sports Centre": (80.0, 26.0),
    "Residence Halls": (78.0, 74.0),
}

RELATED_CATEGORIES: dict[str, set[str]] = {
    "Electronics": {"Chargers", "Accessories", "ID & Cards"},
    "Chargers": {"Electronics"},
    "Accessories": {"Electronics", "Bags", "Keys"},
    "Bags": {"Accessories", "Stationery"},
    "Stationery": {"Bags"},
    "ID & Cards": {"Keys", "Accessories"},
    "Keys": {"ID & Cards", "Accessories"},
    "Bottles": set(),
}


def compute_location_score(loc_a: str, detail_a: str, loc_b: str, detail_b: str) -> tuple[float, str]:
    if loc_a == loc_b:
        base = 92.0
        words_a = {w for w in detail_a.lower().split() if len(w) > 2}
        words_b = {w for w in detail_b.lower().split() if len(w) > 2}
        overlap = words_a & words_b
        if overlap:
            base = min(98.0, base + 5.0)
            return base, f"Same building ({loc_a}) with matching area clues ({', '.join(sorted(overlap)[:3])})."
        return base, f"Both reported at {loc_a}."

    coord_a = CAMPUS_COORDS.get(loc_a)
    coord_b = CAMPUS_COORDS.get(loc_b)
    if not coord_a or not coord_b:
        return 45.0, f"Different locations ({loc_a} vs. {loc_b}); distance unknown."

    dist = math.hypot(coord_a[0] - coord_b[0], coord_a[1] - coord_b[1])
    score = round(max(18.0, min(88.0, 94.0 - dist * 0.85)), 1)
    if score >= 75:
        return score, f"Adjacent campus buildings ({loc_a} and {loc_b}) along a common walking route."
    if score >= 55:
        return score, f"Moderate campus distance between {loc_a} and {loc_b}."
    return score, f"Opposite sides of campus ({loc_a} vs. {loc_b})."


def compute_category_score(cat_a: str, cat_b: str) -> tuple[float, str]:
    if cat_a == cat_b:
        return 100.0, f"Exact category match ({cat_a})."
    if cat_b in RELATED_CATEGORIES.get(cat_a, set()):
        return 58.0, f"Related categories ({cat_a} vs. {cat_b})."
    return 12.0, f"Different categories ({cat_a} vs. {cat_b})."
