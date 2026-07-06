import numpy as np

from vigilant_platform.analytics.coding_intensity import z_score


def test_z_score_basic():
    peers = np.array([1.0, 1.1, 0.9, 1.05])
    z = z_score(2.5, peers)
    assert z > 3.0
