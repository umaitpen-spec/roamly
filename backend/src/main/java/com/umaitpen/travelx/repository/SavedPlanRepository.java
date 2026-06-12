package com.umaitpen.travelx.repository;

import com.umaitpen.travelx.model.SavedPlan;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SavedPlanRepository extends JpaRepository<SavedPlan, Long> {
    List<SavedPlan> findByTripIdOrderByCreatedAtAsc(Long tripId);
    Optional<SavedPlan> findByTripIdAndPlanName(Long tripId, String planName);
    long countByTripId(Long tripId);
}