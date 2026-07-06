from vigilant_platform.services.coding_intensity_service import CodingIntensityService


def test_weighted_average_shift_example():
    svc = CodingIntensityService()
    year1 = [
        {"cpt_code": "99211", "weight": 1, "frequency": 100},
        {"cpt_code": "99212", "weight": 2, "frequency": 100},
        {"cpt_code": "99213", "weight": 3, "frequency": 100},
        {"cpt_code": "99214", "weight": 4, "frequency": 50},
        {"cpt_code": "99215", "weight": 5, "frequency": 100},
    ]
    year2 = [
        {"cpt_code": "99211", "weight": 1, "frequency": 75},
        {"cpt_code": "99212", "weight": 2, "frequency": 100},
        {"cpt_code": "99213", "weight": 3, "frequency": 100},
        {"cpt_code": "99214", "weight": 4, "frequency": 75},
        {"cpt_code": "99215", "weight": 5, "frequency": 100},
    ]

    y1 = svc.calculateNormalizedIntensity(svc.calculateWeightedAverageIntensity(year1))
    y2 = svc.calculateNormalizedIntensity(svc.calculateWeightedAverageIntensity(year2))
    shift = svc.compareYearOverYear(y1, y2)["pct_shift"]

    assert round(y1, 2) == 288.89
    assert round(y2, 2) == 305.56
    assert round(shift, 2) == 5.77
