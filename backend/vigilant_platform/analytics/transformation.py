"""Clustering, outliers, YOY — sklearn-backed."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any
from uuid import UUID

import numpy as np
from sklearn.cluster import KMeans
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler


@dataclass
class ClusterResult:
    labels: list[int]
    n_clusters: int


def cluster_providers(feature_matrix: np.ndarray, k: int = 4) -> ClusterResult:
    if feature_matrix.shape[0] < k:
        k = max(1, feature_matrix.shape[0])
    scaler = StandardScaler()
    X = scaler.fit_transform(feature_matrix)
    km = KMeans(n_clusters=k, random_state=42, n_init="auto")
    labels = km.fit_predict(X)
    return ClusterResult(labels=[int(x) for x in labels], n_clusters=k)


def outlier_scores(feature_matrix: np.ndarray) -> np.ndarray:
    if feature_matrix.shape[0] < 5:
        return np.zeros(feature_matrix.shape[0])
    scaler = StandardScaler()
    X = scaler.fit_transform(feature_matrix)
    iso = IsolationForest(random_state=42)
    iso.fit(X)
    return -iso.score_samples(X)  # higher = more anomalous


def yoy_delta(current: float, prior: float) -> float:
    if prior == 0:
        return 0.0
    return (current - prior) / prior * 100.0
