'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  collection, query, limit,
  onSnapshot, QueryConstraint,
  getCountFromServer,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';

interface UseClinicCollectionOptions {
  /** Clinic ID (required) */
  clinicId: string | null;
  /** Subcollection name (e.g., 'patients', 'appointments') */
  collectionName: string;
  /** Additional Firestore query constraints (where, orderBy, etc.) */
  constraints?: QueryConstraint[];
  /** Number of documents per page (default: 25) */
  pageSize?: number;
  /** Whether to use real-time listener (default: true) */
  realtime?: boolean;
  /** Whether to enable the query (default: true) - useful for conditional loading */
  enabled?: boolean;
}

interface UseClinicCollectionResult<T> {
  /** Current page of data */
  data: T[];
  /** Whether the initial load is in progress */
  loading: boolean;
  /** Whether there are more pages to load */
  hasMore: boolean;
  /** Load the next page of results */
  loadMore: () => void;
  /** Reset to the first page */
  reset: () => void;
  /** Total document count (fetched once on mount) */
  totalCount: number | null;
  /** Current error if any */
  error: Error | null;
}

/**
 * Generic hook for paginated, real-time Firestore subcollection queries.
 * 
 * Usage:
 * ```tsx
 * const { data: patients, loading, hasMore, loadMore } = useClinicCollection<Patient>({
 *   clinicId: activeClinicId,
 *   collectionName: 'patients',
 *   constraints: [orderBy('name')],
 *   pageSize: 25,
 * });
 * ```
 */
export function useClinicCollection<T extends { id: string }>(
  options: UseClinicCollectionOptions
): UseClinicCollectionResult<T> {
  const {
    clinicId,
    collectionName,
    constraints = [],
    pageSize = 25,
    realtime = true,
    enabled = true,
  } = options;

  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(true);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [pageCount, setPageCount] = useState(1);

  // Track constraints string for dependency comparison
  const constraintsKey = JSON.stringify(constraints.map(c => String(c)));

  // Reset function
  const reset = useCallback(() => {
    setData([]);
    setLoading(true);
    setHasMore(true);
    setPageCount(1);
  }, []);

  // Reset when clinicId or constraints change
  useEffect(() => {
    setPageCount(1);
    setData([]);
    setHasMore(true);
  }, [clinicId, constraintsKey]);

  // Fetch total count once
  useEffect(() => {
    if (!clinicId || !enabled) return;

    const colRef = collection(db, 'clinics', clinicId, collectionName);
    getCountFromServer(colRef)
      .then(snapshot => setTotalCount(snapshot.data().count))
      .catch(() => setTotalCount(null));
  }, [clinicId, collectionName, enabled]);

  // Main data fetching effect
  useEffect(() => {
    if (!clinicId || !enabled) {
      setData([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const colRef = collection(db, 'clinics', clinicId, collectionName);
    const totalLimit = pageSize * pageCount;

    const queryConstraints: QueryConstraint[] = [
      ...constraints,
      limit(totalLimit),
    ];

    const q = query(colRef, ...queryConstraints);

    const unsub = onSnapshot(q, (snap) => {
      const docs = snap.docs.map(d => ({ ...(d.data() as T), id: d.id }));
      setData(docs);
      setHasMore(snap.docs.length >= totalLimit);
      setLoading(false);
    }, (err) => {
      console.error(`useClinicCollection(${collectionName}):`, err);
      setError(err);
      setLoading(false);
    });

    return () => unsub();
  }, [clinicId, collectionName, pageSize, enabled, constraintsKey, pageCount]);

  // Load more function
  const loadMore = useCallback(() => {
    if (!hasMore || loading) return;
    setPageCount(prev => prev + 1);
  }, [hasMore, loading]);

  return { data, loading, hasMore, loadMore, reset, totalCount, error };
}

/**
 * Hook to get document counts for dashboard stats without loading full documents.
 * Much cheaper than loading all documents just to count them.
 */
export function useCollectionCount(
  clinicId: string | null,
  collectionName: string,
  constraints: QueryConstraint[] = []
): { count: number | null; loading: boolean } {
  const [count, setCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const constraintsKey = JSON.stringify(constraints.map(c => String(c)));

  useEffect(() => {
    if (!clinicId) {
      setCount(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    const colRef = collection(db, 'clinics', clinicId, collectionName);
    const q = constraints.length > 0 ? query(colRef, ...constraints) : colRef;

    getCountFromServer(q)
      .then(snapshot => {
        setCount(snapshot.data().count);
        setLoading(false);
      })
      .catch(err => {
        console.error(`useCollectionCount(${collectionName}):`, err);
        setCount(null);
        setLoading(false);
      });
  }, [clinicId, collectionName, constraintsKey]);

  return { count, loading };
}
